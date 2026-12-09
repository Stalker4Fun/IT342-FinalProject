import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  Mail,
  MapPin,
  PackageOpen,
  Phone,
  Plus,
  Store,
  Utensils,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';
import { LoadingCard, StatCard, StatusBadge } from '../components/DashboardUI';

export const DonorDashboard = () => {
  const { user } = useAuth();
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await api.get('/api/donor/dashboard');
        setDashboardData(res.data);
      } catch {
        setError('Failed to load donor dashboard from server.');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <LoadingCard label="Loading donor dashboard..." />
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Structured Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 text-white p-6 sm:p-8 shadow-md border border-emerald-700/50">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-teal-400/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider bg-white/15 border border-white/20 backdrop-blur-xs px-3 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
              Donor Portal
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
              {dashboardData?.message || `Welcome, ${profile?.name}!`}
            </h1>
            <p className="text-emerald-100/95 text-sm sm:text-base leading-relaxed">
              Your food establishment is active in the rescue network. Post surplus edible food so verified local charities can immediately reserve and pick it up.
            </p>
          </div>
          <Link
            to="/donor/listings/new"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 font-semibold text-sm shadow-sm transition-all shrink-0 self-start lg:self-auto"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>Post Surplus Food</span>
          </Link>
        </div>
      </section>

      {/* Live Impact Metrics */}
      <section aria-label="Food rescue metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard
          label="Available Now"
          value={dashboardData?.availableListings ?? 0}
          helper="Open for charity claims"
          icon={PackageOpen}
          tone="emerald"
        />
        <StatCard
          label="Reserved"
          value={dashboardData?.reservedListings ?? 0}
          helper="Awaiting charity pickup"
          icon={BookmarkCheck}
          tone="amber"
        />
        <StatCard
          label="Completed"
          value={dashboardData?.completedListings ?? 0}
          helper="Successful handoffs"
          icon={CheckCircle2}
          tone="teal"
        />
        <StatCard
          label="Servings Rescued"
          value={dashboardData?.totalServingsRescued ?? 0}
          helper="Total meals/packs saved"
          icon={Utensils}
          tone="slate"
        />
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Establishment Profile Card */}
        <section className="lg:col-span-2 bento-card overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Establishment Profile</h2>
                <p className="text-xs text-slate-500">Pickup contact &amp; registered location details</p>
              </div>
            </div>
            <StatusBadge
              label="Verified Donor"
              badgeClass="bg-emerald-50 text-emerald-700 border-emerald-200/80"
              dotClass="bg-emerald-500"
            />
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50/80 border border-slate-100 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Business Name
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-1">{profile?.name}</p>
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-100 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                Account Email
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
                Account Status
              </p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-sm font-bold text-emerald-700">
                  {dashboardData?.accountStatus || 'ACTIVE'}
                </span>
              </div>
            </div>

            <div className="sm:col-span-2 rounded-xl bg-slate-50/80 border border-slate-100 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Registered Pickup Address
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-1">{profile?.address}</p>
              {(profile?.latitude != null || profile?.longitude != null) && (
                <p className="text-xs font-mono text-slate-500 mt-1.5">
                  Coordinates: Lat {profile?.latitude ?? 'N/A'}, Lng {profile?.longitude ?? 'N/A'}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Quick Actions & Workflow Column */}
        <aside className="space-y-5">
          <div className="bento-card p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <Link
                to="/donor/listings/new"
                className="group p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 flex items-center justify-between text-emerald-950 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-xs">
                    <Plus className="w-4 h-4" strokeWidth={2.5} />
                  </div>
                  <span className="text-sm font-semibold">Create Food Listing</span>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-700 group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/donor/listings"
                className="group p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 flex items-center justify-between text-slate-800 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700">
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-semibold">
                    Manage My Listings ({dashboardData?.totalListings ?? 0})
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/profile"
                className="group p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 flex items-center justify-between text-slate-700 transition-all"
              >
                <span className="text-sm font-medium">Update Pickup Address &amp; Coordinates</span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-50 to-teal-50/60 rounded-2xl border border-emerald-200/70 p-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900 mb-1.5">
              Food Rescue Workflow
            </h4>
            <p className="text-xs text-emerald-800/90 leading-relaxed">
              Post edible surplus items with a clear pickup deadline. Once a verified charity claims a listing, coordinate pickup and click <strong>Mark Completed</strong> to log the rescue.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
