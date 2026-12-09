import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Package } from 'lucide-react';
import api from '../api/axios';
import { extractPageData, formatDateTime, getApiError, getListingStatusMeta } from '../utils/formatters';
import {
  AlertBanner,
  DashboardHeader,
  LoadingCard,
  PaginationBar,
  StatusBadge,
} from '../components/DashboardUI';

const STATUS_FILTERS = ['ALL', 'AVAILABLE', 'RESERVED', 'COMPLETED', 'CANCELED', 'EXPIRED'];
const PAGE_SIZE = 20;

export const AdminListingsPage = () => {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const [pageMeta, setPageMeta] = useState({ totalPages: 0, totalElements: 0, first: true, last: true });
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const fetchListings = async (status, targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(targetPage), size: String(PAGE_SIZE) });
      if (status && status !== 'ALL') {
        params.set('status', status);
      }
      const res = await api.get(`/api/admin/listings?${params.toString()}`);
      const pageData = extractPageData(res.data);
      setListings(pageData.content);
      setPageMeta({
        totalPages: pageData.totalPages,
        totalElements: pageData.totalElements,
        first: pageData.first,
        last: pageData.last,
      });
    } catch (err) {
      setError(getApiError(err, 'Failed to fetch platform food listings.').message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings(statusFilter, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, page]);

  const handleAdminCancel = async (listing) => {
    if (!window.confirm(`Cancel listing "${listing.title}" posted by ${listing.donorName}?`)) {
      return;
    }
    setActionId(listing.listingId);
    try {
      await api.patch(`/api/listings/${listing.listingId}/cancel`);
      setToast(`Listing "${listing.title}" canceled by administrator.`);
      setTimeout(() => setToast(''), 4000);
      await fetchListings(statusFilter, page);
    } catch (err) {
      setError(getApiError(err, 'Failed to cancel listing.').message);
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <AlertBanner variant="success" message={toast} onDismiss={() => setToast('')} />
      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

      <DashboardHeader
        breadcrumbs={[
          { label: 'Admin Dashboard', to: '/admin/dashboard' },
          { label: 'Food Listings Oversight' },
        ]}
        badge="Admin Oversight"
        roleTone="admin"
        title="Platform Food Listings & Claims"
        subtitle="Monitor all donor listings, active charity reservations, and completed food rescues."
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

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => {
              setPage(0);
              setStatusFilter(status);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              statusFilter === status
                ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-700/20'
                : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {status === 'ALL' ? 'All Listings' : status.charAt(0) + status.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingCard label="Loading platform listings..." />
      ) : listings.length === 0 ? (
        <div className="bento-card py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <Package className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-900">No food listings found</p>
          <p className="text-xs text-slate-500 mt-1">
            No listings currently match the &quot;{statusFilter}&quot; filter.
          </p>
        </div>
      ) : (
        <>
          <div className="bento-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
                <thead className="bg-slate-50/80 text-slate-500 font-mono text-[10px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3.5">Food Listing</th>
                    <th className="px-6 py-3.5">Donor</th>
                    <th className="px-6 py-3.5">Qty</th>
                    <th className="px-6 py-3.5">Pickup Deadline</th>
                    <th className="px-6 py-3.5">Claimed By</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {listings.map((item) => {
                    const statusMeta = getListingStatusMeta(item.status);
                    const canCancel = item.status === 'AVAILABLE' || item.status === 'RESERVED';
                    return (
                      <tr key={item.listingId} className="hover:bg-emerald-50/30 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-semibold text-slate-900">{item.title}</p>
                          <p className="text-xs text-slate-500 max-w-xs truncate mt-0.5">{item.description}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs font-semibold text-slate-800">{item.donorName}</p>
                          <p className="text-[11px] font-mono text-slate-500 mt-0.5">{item.donorContactNumber}</p>
                        </td>
                        <td className="px-6 py-4 font-mono text-xs font-bold text-slate-800 tabular-nums whitespace-nowrap">
                          {item.quantity}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTime(item.pickupDeadline)}
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-600">
                          {item.claimedByName ? (
                            <div>
                              <p className="font-semibold text-slate-800">{item.claimedByName}</p>
                              <p className="text-[11px] font-mono text-slate-500 mt-0.5">{item.claimedByContactNumber}</p>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <StatusBadge
                            label={statusMeta.label}
                            badgeClass={statusMeta.badgeClass}
                            dotClass={statusMeta.dotClass}
                          />
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          {canCancel ? (
                            <button
                              type="button"
                              disabled={actionId === item.listingId}
                              onClick={() => handleAdminCancel(item)}
                              className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold disabled:opacity-50 transition-colors"
                            >
                              {actionId === item.listingId ? 'Canceling...' : 'Cancel'}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
            itemLabel="listings"
            onPrevious={() => setPage((p) => Math.max(0, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </>
      )}
    </div>
  );
};
