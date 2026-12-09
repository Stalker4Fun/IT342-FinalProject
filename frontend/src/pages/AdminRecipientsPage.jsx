import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, HeartHandshake } from 'lucide-react';
import api from '../api/axios';
import { extractPageData, getApiError } from '../utils/formatters';
import {
  AlertBanner,
  DashboardHeader,
  LoadingCard,
  PaginationBar,
  StatusBadge,
} from '../components/DashboardUI';

const PAGE_SIZE = 20;

const RECIPIENT_TABS = [
  { key: 'pending', label: 'Pending Approval' },
  { key: 'approved', label: 'Approved Charities' },
  { key: 'all', label: 'All Recipients' },
];

export const AdminRecipientsPage = () => {
  const [activeTab, setActiveTab] = useState('pending'); // 'pending' | 'approved' | 'all'
  const [page, setPage] = useState(0);
  const [pageMeta, setPageMeta] = useState({ totalPages: 0, totalElements: 0, first: true, last: true });
  const [recipients, setRecipients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionUserId, setActionUserId] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [error, setError] = useState('');

  const fetchRecipients = async (status, targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        status,
        page: String(targetPage),
        size: String(PAGE_SIZE),
      });
      const res = await api.get(`/api/admin/recipients?${params.toString()}`);
      const pageData = extractPageData(res.data);
      setRecipients(pageData.content);
      setPageMeta({
        totalPages: pageData.totalPages,
        totalElements: pageData.totalElements,
        first: pageData.first,
        last: pageData.last,
      });
    } catch (err) {
      setError(getApiError(err, 'Failed to fetch recipients from server.').message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecipients(activeTab, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, page]);

  const handleVerify = async (userId, name) => {
    if (!window.confirm(`Approve charity "${name}" for surplus food claiming?`)) {
      return;
    }
    setActionUserId(userId);
    setActionError('');
    try {
      await api.patch(`/api/admin/recipients/${userId}/verify`);
      setToastMessage(`Charity "${name}" approved successfully.`);
      setTimeout(() => setToastMessage(''), 4000);
      await fetchRecipients(activeTab, page);
    } catch (err) {
      setActionError(getApiError(err, 'Failed to approve charity.').message);
    } finally {
      setActionUserId(null);
    }
  };

  const handleRevoke = async (userId, name) => {
    if (!window.confirm(`Revoke approval for "${name}"? They will no longer be able to claim food.`)) {
      return;
    }
    setActionUserId(userId);
    setActionError('');
    try {
      await api.patch(`/api/admin/recipients/${userId}/revoke`);
      setToastMessage(`Charity "${name}" approval revoked.`);
      setTimeout(() => setToastMessage(''), 4000);
      await fetchRecipients(activeTab, page);
    } catch (err) {
      setActionError(getApiError(err, 'Failed to revoke charity approval.').message);
    } finally {
      setActionUserId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <AlertBanner variant="success" message={toastMessage} onDismiss={() => setToastMessage('')} />
      <AlertBanner variant="error" message={actionError} onDismiss={() => setActionError('')} />

      <DashboardHeader
        breadcrumbs={[
          { label: 'Admin Dashboard', to: '/admin/dashboard' },
          { label: 'Recipient Verification' },
        ]}
        badge="Charity Vetting • FR-001.2"
        roleTone="admin"
        title="Charity Verification Management"
        subtitle="Admin oversight and verification workflow for charitable organizations (FR-001.2)."
        actions={
          <Link
            to="/admin/dashboard"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 shadow-2xs transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Operations</span>
          </Link>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {RECIPIENT_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setPage(0);
              setActiveTab(tab.key);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === tab.key
                ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-700/20'
                : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table Content */}
      {loading ? (
        <LoadingCard label="Loading recipient accounts..." />
      ) : error ? (
        <div role="alert" className="p-8 text-center bg-white rounded-2xl border border-rose-200 text-rose-700 text-sm font-medium shadow-xs">
          {error}
        </div>
      ) : recipients.length === 0 ? (
        <div className="bento-card py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <HeartHandshake className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-900">No organizations found</p>
          <p className="text-xs text-slate-500 mt-1">
            There are currently no recipients matching the &quot;{activeTab}&quot; filter.
          </p>
        </div>
      ) : (
        <>
          <div className="bento-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
                <thead className="bg-slate-50/80 text-slate-500 font-mono text-[10px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3.5">Charity Organization</th>
                    <th className="px-6 py-3.5">Contact Number</th>
                    <th className="px-6 py-3.5">Address</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recipients.map((recip) => (
                    <tr key={recip.userId} className="hover:bg-emerald-50/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {recip.name?.slice(0, 1)?.toUpperCase() || 'C'}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{recip.name}</p>
                            <p className="text-xs text-slate-500">{recip.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {recip.contactNumber}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600 max-w-xs truncate">
                        {recip.address}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {recip.isVerified ? (
                          <StatusBadge
                            label="Approved"
                            badgeClass="bg-emerald-50 text-emerald-700 border-emerald-200/80"
                            dotClass="bg-emerald-500"
                          />
                        ) : (
                          <StatusBadge
                            label="Pending"
                            badgeClass="bg-amber-50 text-amber-800 border-amber-200/80"
                            dotClass="bg-amber-500"
                          />
                        )}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        {!recip.isVerified ? (
                          <button
                            onClick={() => handleVerify(recip.userId, recip.name)}
                            disabled={actionUserId === recip.userId}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors"
                          >
                            {actionUserId === recip.userId ? 'Processing...' : 'Approve'}
                          </button>
                        ) : (
                          <button
                            onClick={() => handleRevoke(recip.userId, recip.name)}
                            disabled={actionUserId === recip.userId}
                            className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold disabled:opacity-50 transition-colors"
                          >
                            {actionUserId === recip.userId ? 'Processing...' : 'Revoke'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <PaginationBar
            page={page}
            totalPages={pageMeta.totalPages}
            totalElements={pageMeta.totalElements}
            first={pageMeta.first}
            last={pageMeta.last}
            loading={loading}
            itemLabel="recipients"
            onPrevious={() => setPage((p) => Math.max(0, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </>
      )}
    </div>
  );
};
