import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Utensils,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';
import {
  DashboardHeader,
  LoadingCard,
  StatCard,
  StatusBadge,
} from '../components/DashboardUI';

export const RecipientDashboard = () => {
  const { user, refreshUser } = useAuth();
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    try {
      const res = await api.get('/api/recipient/dashboard');
      setDashboardData(res.data);
    } catch {
      setError('Failed to load recipient dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshUser();
    await fetchDashboard();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <LoadingCard label="Loading recipient dashboard..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          {error}
        </div>
      </div>
    );
  }

  const profile = dashboardData?.user || user;
  const isVerified = dashboardData?.isVerified ?? profile?.isVerified ?? false;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <DashboardHeader
        badge="Recipient Portal"
        roleTone="recipient"
        title={`Welcome, ${profile?.name || 'Charity Partner'}`}
        subtitle="Track your charity verification status, browse available surplus food, and manage pickup reservations."
        actions={
          isVerified ? (
            <Link
              to="/recipient/listings"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors"
            >
              <span>Browse Available Food</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : null
        }
      />

      {/* Verification Status Banner (FR-001.2) */}
      {!isVerified ? (
        <section className="rounded-2xl bg-gradient-to-r from-amber-50 via-amber-50/80 to-orange-50/40 border border-amber-300/90 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-amber-950">
                  Awaiting Admin Approval (FR-001.2)
                </h2>
                <p className="text-sm text-amber-900 mt-1 leading-relaxed">
                  Awaiting admin approval. You can&apos;t claim food until your account is approved.
                </p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Our system administrator must verify your charity credentials before surplus food claiming is enabled.
                </p>
              </div>
            </div>

            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-amber-950 bg-amber-200/80 hover:bg-amber-200 border border-amber-300 rounded-xl transition-colors shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Checking...' : 'Check Status'}</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-gradient-to-r from-emerald-50 via-emerald-50/80 to-teal-50/50 border border-emerald-200/90 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-emerald-950">
                Account Approved &amp; Verified
              </h2>
              <p className="text-sm text-emerald-800 mt-0.5 leading-relaxed">
                {dashboardData?.message || 'Your charitable organization is approved to browse and claim active surplus food listings.'}
              </p>
            </div>
          </div>
          <Link
            to="/recipient/listings"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs shrink-0 transition-colors"
          >
            <span>Browse Available Food</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </section>
      )}

      {/* Live Claiming Metrics */}
      <section aria-label="Claiming metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard
          label="Available Listings"
          value={isVerified ? (dashboardData?.availableListingsCount ?? 0) : '—'}
          helper={isVerified ? 'Open right now' : 'Locked until verified'}
          icon={Store}
          tone="emerald"
        />
        <StatCard
          label="Active Claims"
          value={dashboardData?.activeClaimsCount ?? 0}
          helper="Reserved for pickup"
          icon={BookmarkCheck}
          tone="amber"
        />
        <StatCard
          label="Completed Pickups"
          value={dashboardData?.completedClaimsCount ?? 0}
          helper="Rescues completed"
          icon={CheckCircle2}
          tone="teal"
        />
        <StatCard
          label="Servings Received"
          value={dashboardData?.totalServingsReceived ?? 0}
          helper="Total meals rescued"
          icon={Utensils}
          tone="slate"
        />
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <section className="lg:col-span-2 bento-card overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-100/80 text-teal-700 flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Charity Organization Profile</h2>
                <p className="text-xs text-slate-500">Registered charity credentials &amp; claiming eligibility</p>
              </div>
            </div>
            <StatusBadge
              label={isVerified ? 'Approved Charity' : 'Pending Verification'}
              badgeClass={
                isVerified
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                  : 'bg-amber-50 text-amber-800 border-amber-200/80'
              }
              dotClass={isVerified ? 'bg-emerald-500' : 'bg-amber-500'}
            />
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50/80 border border-slate-100 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Organization Name
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-1">{profile?.name}</p>
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-100 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                Official Email
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-1 break-all">{profile?.email}</p>
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-100 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                Contact Number
              </p>
              <p className="text-sm font-mono font-semibold text-slate-900 mt-1">{profile?.contactNumber}</p>
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-100 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Claiming Status
              </p>
              <p
                className={`text-xs font-bold mt-1.5 ${
                  isVerified ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {isVerified ? 'ELIGIBLE TO CLAIM' : 'CLAIMING DISABLED (Awaiting Verification)'}
              </p>
            </div>

            <div className="sm:col-span-2 rounded-xl bg-slate-50/80 border border-slate-100 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Registered Charity Address
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-1">{profile?.address}</p>
            </div>
          </div>
        </section>

        {/* Claiming Actions */}
        <aside className="space-y-5">
          <div className="bento-card p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Claiming Actions</h3>
            <div className="space-y-3">
              {isVerified ? (
                <Link
                  to="/recipient/listings"
                  className="group p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 flex items-center justify-between text-emerald-950 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-xs">
                      <Store className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-semibold">Browse Available Listings</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-emerald-700 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              ) : (
                <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 flex items-center justify-between text-amber-900 cursor-not-allowed">
                  <div className="flex items-center gap-2.5">
                    <Lock className="w-4 h-4 text-amber-600" />
                    <span className="text-sm font-medium">Browse Available Listings</span>
                  </div>
                  <span className="text-[11px] font-semibold bg-amber-200/70 text-amber-950 px-2 py-0.5 rounded-full">
                    Locked
                  </span>
                </div>
              )}

              <Link
                to="/recipient/claims"
                className="group p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 flex items-center justify-between text-slate-800 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700">
                    <BookmarkCheck className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-semibold">My Claimed Food</span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

          <div className="bg-slate-100/70 rounded-2xl border border-slate-200/80 p-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              About Admin Verification
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              In accordance with SRS specification FR-001.2, recipient accounts must undergo administrator validation to ensure food safety compliance and legitimate charitable distribution.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
