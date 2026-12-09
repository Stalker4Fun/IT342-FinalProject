import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';
import {
  extractPageData,
  formatDateTime,
  formatRelativeDeadline,
  getApiError,
  getClaimStatusMeta,
  getGoogleMapsDirectionsUrl,
  getPickupMapEmbedUrl,
} from '../utils/formatters';

const CLAIM_TABS = ['ALL', 'RESERVED', 'COMPLETED', 'CANCELED'];
const PAGE_SIZE = 10;

export const RecipientClaimsPage = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('ALL');
  const [page, setPage] = useState(0);
  const [pageMeta, setPageMeta] = useState({ totalPages: 0, totalElements: 0, first: true, last: true });
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelingId, setCancelingId] = useState(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const fetchClaims = async (status, targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(targetPage), size: String(PAGE_SIZE) });
      if (status && status !== 'ALL') {
        params.set('status', status);
      }
      const res = await api.get(`/api/claims/my?${params.toString()}`);
      const pageData = extractPageData(res.data);
      setClaims(pageData.content);
      setPageMeta({
        totalPages: pageData.totalPages,
        totalElements: pageData.totalElements,
        first: pageData.first,
        last: pageData.last,
      });
    } catch (err) {
      setError(getApiError(err, 'Failed to load your claimed food reservations.').message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClaims(activeTab, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, page]);

  const handleCancelClaim = async (claim) => {
    if (
      !window.confirm(
        `Cancel your reservation for "${claim.listingTitle}"? The listing will become available again for other verified charities.`
      )
    ) {
      return;
    }
    setCancelingId(claim.claimId);
    setError('');
    try {
      await api.patch(`/api/claims/${claim.claimId}/cancel`);
      setToast(`Reservation for "${claim.listingTitle}" canceled and returned to the active feed.`);
      setTimeout(() => setToast(''), 5000);
      await fetchClaims(activeTab);
    } catch (err) {
      setError(getApiError(err, 'Unable to cancel this claim.').message);
    } finally {
      setCancelingId(null);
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
          <button onClick={() => setToast('')} className="text-emerald-700 font-bold ml-4" aria-label="Dismiss">
            ×
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between"
        >
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-rose-700 font-bold ml-4" aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            Pickup Coordination (FR-003.2)
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-2">
            My Claimed Food Reservations
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track your reserved donations, contact food donors, and access pickup location directions.
          </p>
        </div>

        <Link
          to="/recipient/listings"
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors self-start sm:self-auto"
        >
          <span>Browse Available Food</span>
        </Link>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {CLAIM_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setPage(0);
              setActiveTab(tab);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === tab
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab === 'ALL' ? 'All Claims' : tab.charAt(0) + tab.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center space-y-3 bg-white rounded-2xl border border-slate-200/80">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-500">Loading your food claims...</p>
        </div>
      ) : claims.length === 0 ? (
        <div className="py-16 px-6 text-center bg-white rounded-2xl border border-slate-200/80">
          <p className="text-base font-bold text-slate-800">No claimed food records yet</p>
          <p className="text-sm text-slate-500 mt-1">
            {activeTab === 'ALL'
              ? 'Visit the Available Food feed to reserve surplus donations for your organization.'
              : `No claims currently match the "${activeTab}" status.`}
          </p>
          <Link
            to="/recipient/listings"
            className="inline-flex mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            Browse Active Listings
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {claims.map((claim) => {
            const statusMeta = getClaimStatusMeta(claim.claimStatus);
            const mapEmbedUrl = getPickupMapEmbedUrl(
              claim.donorLatitude,
              claim.donorLongitude,
              claim.donorAddress
            );
            const directionsUrl = getGoogleMapsDirectionsUrl(
              claim.donorLatitude,
              claim.donorLongitude,
              claim.donorAddress,
              user?.latitude,
              user?.longitude
            );

            return (
              <article
                key={claim.claimId}
                className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs grid grid-cols-1 lg:grid-cols-3 gap-6"
              >
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{claim.listingTitle}</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Claim #{claim.claimId} • Claimed on {formatDateTime(claim.claimedAt)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">{claim.listingDescription}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Quantity</p>
                      <p className="text-sm font-bold text-slate-800 mt-0.5">
                        {claim.listingQuantity} servings/packs
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Pickup Deadline</p>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">
                        {formatDateTime(claim.pickupDeadline)}
                      </p>
                      {claim.claimStatus === 'RESERVED' && (
                        <p className="text-[11px] font-semibold text-amber-700 mt-0.5">
                          {formatRelativeDeadline(claim.pickupDeadline)}
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Distance</p>
                      <p className="text-sm font-bold text-slate-800 mt-0.5">
                        {claim.distanceKm != null ? `${claim.distanceKm} km` : 'Not set'}
                      </p>
                    </div>
                  </div>

                  {/* Donor pickup contact */}
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-1.5 text-xs">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                      Donor Pickup Details
                    </p>
                    <p className="text-sm font-bold text-slate-900">{claim.donorName}</p>
                    <p className="text-slate-700">
                      <span className="font-semibold">Address:</span> {claim.donorAddress}
                    </p>
                    <p className="text-slate-700">
                      <span className="font-semibold">Contact Number:</span>{' '}
                      <span className="font-mono font-semibold">{claim.donorContactNumber}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-1">
                    {directionsUrl && (
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
                      >
                        <span>Open Directions in Google Maps</span>
                        <span>↗</span>
                      </a>
                    )}

                    {claim.claimStatus === 'RESERVED' && (
                      <button
                        type="button"
                        disabled={cancelingId === claim.claimId}
                        onClick={() => handleCancelClaim(claim)}
                        className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold disabled:opacity-50 transition-colors"
                      >
                        {cancelingId === claim.claimId ? 'Canceling...' : 'Cancel Claim'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Pickup Location Map Preview */}
                <div className="flex flex-col space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Pickup Location Map
                  </p>
                  {mapEmbedUrl ? (
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-56 lg:h-full min-h-[200px]">
                      <iframe
                        title={`Pickup location map for ${claim.donorName}`}
                        src={mapEmbedUrl}
                        className="w-full h-full border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 flex flex-col items-center justify-center text-center h-full min-h-[180px]">
                      <p className="text-xs font-semibold text-slate-700">Map preview unavailable</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Use the Google Maps Directions button to route to {claim.donorAddress}.
                      </p>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
          {pageMeta.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-500">
                Page {page + 1} of {pageMeta.totalPages} ({pageMeta.totalElements} claims)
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
      )}
    </div>
  );
};
