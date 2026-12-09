import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { extractPageData, formatDateTime, getApiError, getListingStatusMeta } from '../utils/formatters';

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
      await fetchListings(statusFilter);
    } catch (err) {
      setError(getApiError(err, 'Failed to cancel listing.').message);
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {toast && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between"
        >
          <span>{toast}</span>
          <button onClick={() => setToast('')} className="text-emerald-700 font-bold ml-4">
            ×
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-rose-700 font-bold ml-4" aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-purple-700 mb-1">
            <Link to="/admin/dashboard" className="hover:underline">
              Admin Dashboard
            </Link>
            <span>/</span>
            <span>Food Listings Oversight</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Platform Food Listings &amp; Claims
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Monitor all donor listings, active charity reservations, and completed food rescues.
          </p>
        </div>

        <Link
          to="/admin/dashboard"
          className="inline-flex items-center px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 self-start sm:self-auto"
        >
          ← Back to Operations
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => {
              setPage(0);
              setStatusFilter(status);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              statusFilter === status
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {status === 'ALL' ? 'All Listings' : status.charAt(0) + status.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center space-y-3">
            <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-xs text-slate-400">Loading platform listings...</p>
          </div>
        ) : listings.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm font-semibold text-slate-700">No food listings found</p>
            <p className="text-xs text-slate-400 mt-1">
              No listings currently match the &quot;{statusFilter}&quot; filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
              <thead className="bg-slate-50/70 text-slate-500 text-xs font-semibold uppercase tracking-wider">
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
                    <tr key={item.listingId} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500 max-w-xs truncate">{item.description}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-xs font-semibold text-slate-800">{item.donorName}</p>
                        <p className="text-[11px] font-mono text-slate-500">{item.donorContactNumber}</p>
                      </td>
                      <td className="px-6 py-4 text-xs font-semibold text-slate-800">{item.quantity}</td>
                      <td className="px-6 py-4 text-xs text-slate-600">{formatDateTime(item.pickupDeadline)}</td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        {item.claimedByName ? (
                          <div>
                            <p className="font-semibold text-slate-800">{item.claimedByName}</p>
                            <p className="text-[11px] font-mono text-slate-500">{item.claimedByContactNumber}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {canCancel ? (
                          <button
                            type="button"
                            disabled={actionId === item.listingId}
                            onClick={() => handleAdminCancel(item)}
                            className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold disabled:opacity-50"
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
        )}
      </div>
      {pageMeta.totalPages > 1 && (
        <div className="flex items-center justify-between pt-1">
          <p className="text-xs text-slate-500">
            Page {page + 1} of {pageMeta.totalPages} ({pageMeta.totalElements} listings)
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pageMeta.first || loading}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pageMeta.last || loading}
              onClick={() => setPage((p) => p + 1)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
