import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  HeartHandshake,
  Package,
  PackageOpen,
  ShieldCheck,
  Store,
  Users,
  Utensils,
} from 'lucide-react';
import api from '../api/axios';
import { extractPageData, getApiError } from '../utils/formatters';
import {
  AlertBanner,
  DashboardHeader,
  LoadingCard,
  StatCard,
} from '../components/DashboardUI';

export const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [pendingRecipients, setPendingRecipients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    setError('');
    try {
      const [statsRes, pendingRes] = await Promise.all([
        api.get('/api/admin/dashboard'),
        api.get('/api/admin/recipients?status=pending&size=20'),
      ]);
      setStats(statsRes.data);
      setPendingRecipients(extractPageData(pendingRes.data).content);
    } catch (err) {
      setError(getApiError(err, 'Failed to fetch administrator statistics.').message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApprove = async (userId, orgName) => {
    if (!window.confirm(`Approve charity "${orgName}" for surplus food claiming?`)) {
      return;
    }
    setActionLoading(userId);
    setActionError('');
    try {
      await api.patch(`/api/admin/recipients/${userId}/verify`);
      setToastMessage(`Successfully approved charity "${orgName}"!`);
      setTimeout(() => setToastMessage(''), 4000);
      await loadData();
    } catch (err) {
      setActionError(getApiError(err, 'Failed to approve charity. Please try again.').message);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <LoadingCard label="Loading admin operations..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-4 shadow-xs">
          <span className="font-medium">{error}</span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              loadData();
            }}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <AlertBanner variant="success" message={toastMessage} onDismiss={() => setToastMessage('')} />
      <AlertBanner variant="error" message={actionError} onDismiss={() => setActionError('')} />

      <DashboardHeader
        badge="System Administration"
        roleTone="admin"
        title="Operations Dashboard"
        subtitle="Real-time platform metrics, food rescue activity, and charity verification queues."
        actions={
          <>
            <Link
              to="/admin/listings"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-sm font-semibold shadow-2xs transition-colors"
            >
              <ClipboardList className="w-4 h-4 text-emerald-600" />
              <span>Food Listings Oversight</span>
            </Link>
            <Link
              to="/admin/recipients"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors"
            >
              <span>Manage All Recipients</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </>
        }
      />

      {/* Platform Accounts Metrics */}
      <section className="space-y-3">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Platform Accounts
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            label="Total Users"
            value={stats?.totalUsers ?? 0}
            helper="All registered"
            icon={Users}
            tone="slate"
          />
          <StatCard
            label="Donors"
            value={stats?.totalDonors ?? 0}
            helper="Active businesses"
            icon={Store}
            tone="teal"
          />
          <StatCard
            label="Recipients"
            value={stats?.totalRecipients ?? 0}
            helper="Charities & shelters"
            icon={HeartHandshake}
            tone="slate"
          />
          <StatCard
            label="Pending"
            value={stats?.pendingRecipients ?? 0}
            helper="Needs review (FR-001.2)"
            icon={Clock}
            tone="amber"
          />
          <StatCard
            label="Approved"
            value={stats?.approvedRecipients ?? 0}
            helper="Eligible to claim"
            icon={ShieldCheck}
            tone="emerald"
            className="sm:col-span-2 lg:col-span-1"
          />
        </div>
      </section>

      {/* Platform Food Rescue Metrics */}
      <section className="space-y-3">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Food Rescue Activity
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            label="Total Listings"
            value={stats?.totalListings ?? 0}
            icon={Package}
            tone="slate"
          />
          <StatCard
            label="Available Now"
            value={stats?.availableListings ?? 0}
            icon={PackageOpen}
            tone="emerald"
          />
          <StatCard
            label="Reserved"
            value={stats?.reservedListings ?? 0}
            icon={BookmarkCheck}
            tone="amber"
          />
          <StatCard
            label="Completed"
            value={stats?.completedListings ?? 0}
            icon={CheckCircle2}
            tone="teal"
          />
          <StatCard
            label="Servings Rescued"
            value={stats?.totalServingsRescued ?? 0}
            icon={Utensils}
            tone="emerald"
            className="sm:col-span-2 lg:col-span-1"
          />
        </div>
      </section>

      {/* Pending Approval Queue */}
      <section className="bento-card overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Charity Verification Queue</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Recipients awaiting administrative approval before food claiming is enabled
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80 tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            {pendingRecipients.length} Pending
          </span>
        </div>

        {pendingRecipients.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-900">Verification queue is clear!</p>
            <p className="text-xs text-slate-500 mt-1">
              All registered charitable organizations have been reviewed.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
              <thead className="bg-slate-50/80 text-slate-500 font-mono text-[10px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Organization</th>
                  <th className="px-6 py-3.5">Contact</th>
                  <th className="px-6 py-3.5">Address</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingRecipients.map((recip) => (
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
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleApprove(recip.userId, recip.name)}
                        disabled={actionLoading === recip.userId}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors"
                      >
                        {actionLoading === recip.userId ? 'Approving...' : 'Approve'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
