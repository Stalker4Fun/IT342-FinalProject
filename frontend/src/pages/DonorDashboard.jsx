import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';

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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex justify-center items-center min-h-[50vh]">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-9 h-9 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-slate-500">Loading donor profile...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      </div>
    );
  }

  const profile = dashboardData?.user || user;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 text-white p-6 sm:p-8 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="max-w-3xl">
          <span className="inline-block text-xs font-semibold uppercase tracking-wider bg-white/20 backdrop-blur-xs px-3 py-1 rounded-full mb-3">
            Donor Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {dashboardData?.message || `Welcome, ${profile?.name}!`}
          </h1>
          <p className="mt-2 text-emerald-100 text-sm sm:text-base leading-relaxed">
            Your food establishment is active in the rescue network. Post surplus edible food so verified local charities can immediately reserve and pick it up.
          </p>
        </div>
        <Link
          to="/donor/listings/new"
          className="inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-xl bg-white text-emerald-700 hover:bg-emerald-50 font-semibold text-sm shadow-xs transition-colors shrink-0"
        >
          <span>+ Post Surplus Food</span>
        </Link>
      </div>

      {/* Live Impact Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Available Now</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-emerald-900 mt-1.5">
            {dashboardData?.availableListings ?? 0}
          </p>
          <span className="text-[11px] text-slate-400">Open for charity claims</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-amber-200 bg-amber-50/30 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">Reserved</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-amber-900 mt-1.5">
            {dashboardData?.reservedListings ?? 0}
          </p>
          <span className="text-[11px] text-amber-700/80">Awaiting charity pickup</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-blue-200 bg-blue-50/30 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Completed</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-blue-900 mt-1.5">
            {dashboardData?.completedListings ?? 0}
          </p>
          <span className="text-[11px] text-blue-700/80">Successful handoffs</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Servings Rescued</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5">
            {dashboardData?.totalServingsRescued ?? 0}
          </p>
          <span className="text-[11px] text-slate-400">Total meals/packs saved</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900">Establishment Profile</h2>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Verified Donor
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Business Name
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{profile?.name}</p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Account Email
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{profile?.email}</p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Contact Number
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{profile?.contactNumber}</p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Account Status
              </p>
              <div className="flex items-center space-x-1.5 mt-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span className="text-sm font-semibold text-emerald-700">
                  {dashboardData?.accountStatus || 'ACTIVE'}
                </span>
              </div>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Registered Pickup Address
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{profile?.address}</p>
            </div>

            {(profile?.latitude != null || profile?.longitude != null) && (
              <div className="sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Coordinates
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1">
                  Lat: {profile?.latitude ?? 'N/A'}, Lng: {profile?.longitude ?? 'N/A'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Live Quick Actions */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Quick Actions</h3>
            <div className="space-y-2.5">
              <Link
                to="/donor/listings/new"
                className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 flex items-center justify-between text-emerald-900 transition-colors"
              >
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <span className="text-sm font-semibold">Create Food Listing</span>
                </div>
                <span className="text-xs font-bold text-emerald-700">→</span>
              </Link>

              <Link
                to="/donor/listings"
                className="p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-between text-slate-800 transition-colors"
              >
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </div>
                  <span className="text-sm font-semibold">
                    Manage My Listings ({dashboardData?.totalListings ?? 0})
                  </span>
                </div>
                <span className="text-xs font-bold text-slate-500">→</span>
              </Link>

              <Link
                to="/profile"
                className="p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-between text-slate-800 transition-colors"
              >
                <span className="text-sm font-medium">Update Pickup Address &amp; Coordinates</span>
                <span className="text-xs font-bold text-slate-400">→</span>
              </Link>
            </div>
          </div>

          <div className="bg-emerald-50 rounded-2xl border border-emerald-200/60 p-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900 mb-1">
              Food Rescue Workflow
            </h4>
            <p className="text-xs text-emerald-800 leading-relaxed">
              Post edible surplus items with a clear pickup deadline. Once a verified charity claims a listing, coordinate pickup and click <strong>Mark Completed</strong> to log the rescue.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
