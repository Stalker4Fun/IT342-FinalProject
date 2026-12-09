import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';
import {
  extractPageData,
  formatDateTime,
  formatRelativeDeadline,
  getApiError,
  getGoogleMapsDirectionsUrl,
  getPickupMapEmbedUrl,
} from '../utils/formatters';

const PAGE_SIZE = 12;

export const RecipientBrowseListingsPage = () => {
  const { user, refreshUser } = useAuth();
  const [listings, setListings] = useState([]);
  const [page, setPage] = useState(0);
  const [pageMeta, setPageMeta] = useState({ totalPages: 0, totalElements: 0, first: true, last: true });
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [sortBy, setSortBy] = useState('deadline'); // 'deadline' | 'distance' | 'quantity'
  const [loading, setLoading] = useState(true);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [claimingId, setClaimingId] = useState(null);
  const [claimedSuccess, setClaimedSuccess] = useState(null);
  const [error, setError] = useState('');

  const isVerified = Boolean(user?.isVerified);

  const fetchAvailable = async (queryText = submittedSearch, targetPage = page) => {
    if (!isVerified) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(targetPage), size: String(PAGE_SIZE) });
      if (queryText.trim()) {
        params.set('search', queryText.trim());
      }
      const res = await api.get(`/api/listings/available?${params.toString()}`);
      const pageData = extractPageData(res.data);
      setListings(pageData.content);
      setPageMeta({
        totalPages: pageData.totalPages,
        totalElements: pageData.totalElements,
        first: pageData.first,
        last: pageData.last,
      });
    } catch (err) {
      setError(getApiError(err, 'Unable to load available food listings.').message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAvailable(submittedSearch, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVerified, submittedSearch, page]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = search.trim();
    if (page === 0 && trimmed === submittedSearch) {
      fetchAvailable(trimmed, 0);
    } else {
      setPage(0);
      setSubmittedSearch(trimmed);
    }
  };

  const handleRefreshVerification = async () => {
    setRefreshingStatus(true);
    await refreshUser();
    setRefreshingStatus(false);
  };

  const handleClaim = async (listing) => {
    if (!window.confirm(`Claim "${listing.title}" (${listing.quantity} servings) from ${listing.donorName}?`)) {
      return;
    }
    setClaimingId(listing.listingId);
    setError('');
    setClaimedSuccess(null);
    try {
      const res = await api.post(`/api/claims/${listing.listingId}`);
      setClaimedSuccess(res.data);
      await fetchAvailable(search);
    } catch (err) {
      setError(getApiError(err, 'Unable to claim this listing. It may have already been reserved.').message);
      await fetchAvailable(search);
    } finally {
      setClaimingId(null);
    }
  };

  const sortedListings = useMemo(() => {
    const items = [...listings];
    if (sortBy === 'distance') {
      items.sort((a, b) => {
        const da = a.distanceKm ?? Number.POSITIVE_INFINITY;
        const db = b.distanceKm ?? Number.POSITIVE_INFINITY;
        return da - db;
      });
    } else if (sortBy === 'quantity') {
      items.sort((a, b) => (b.quantity || 0) - (a.quantity || 0));
    } else {
      items.sort((a, b) => new Date(a.pickupDeadline) - new Date(b.pickupDeadline));
    }
    return items;
  }, [listings, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            Surplus Food Feed (FR-003.1 &amp; FR-003.2)
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-2">
            Browse Available Food Listings
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time surplus donations available for immediate charity reservation and pickup.
          </p>
        </div>

        <Link
          to="/recipient/claims"
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-sm font-semibold transition-colors self-start sm:self-auto"
        >
          <span>View My Claims</span>
          <span>→</span>
        </Link>
      </div>

      {/* FR-001.2 Verification Gate */}
      {!isVerified ? (
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex items-start space-x-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-900">
                Admin Approval Required Before Browsing or Claiming (FR-001.2)
              </h2>
              <p className="text-sm text-amber-800 mt-1 leading-relaxed">
                Awaiting admin approval. You can&apos;t browse or claim food until your charitable organization is verified by a System Administrator.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRefreshVerification}
              disabled={refreshingStatus}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-200 hover:bg-amber-300 text-amber-950 disabled:opacity-50"
            >
              {refreshingStatus ? 'Checking Status...' : 'Check Approval Status'}
            </button>
            <Link
              to="/recipient/dashboard"
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-amber-300 text-amber-900 hover:bg-amber-100"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <>
          {claimedSuccess && (
            <div
              role="status"
              className="rounded-2xl bg-emerald-50 border border-emerald-300 p-5 sm:p-6 shadow-xs grid grid-cols-1 lg:grid-cols-3 gap-5 items-center"
            >
              <div className="lg:col-span-2 space-y-2.5">
                <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-600 text-white">
                  Claim Confirmed • FR-003.2 &amp; FR-005.1
                </span>
                <h2 className="text-lg font-bold text-emerald-950">
                  Reserved &quot;{claimedSuccess.listingTitle}&quot; ({claimedSuccess.listingQuantity} servings/packs)
                </h2>
                <p className="text-xs text-emerald-900">
                  Pickup from <strong>{claimedSuccess.donorName}</strong> — {claimedSuccess.donorAddress}
                </p>
                <p className="text-xs text-emerald-800">
                  Donor Contact:{' '}
                  <span className="font-mono font-semibold">{claimedSuccess.donorContactNumber}</span>
                  {claimedSuccess.donorLatitude != null && claimedSuccess.donorLongitude != null && (
                    <span className="ml-3 font-mono text-[11px] text-emerald-700">
                      ({claimedSuccess.donorLatitude}, {claimedSuccess.donorLongitude})
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {getGoogleMapsDirectionsUrl(
                    claimedSuccess.donorLatitude,
                    claimedSuccess.donorLongitude,
                    claimedSuccess.donorAddress,
                    user?.latitude,
                    user?.longitude
                  ) && (
                    <a
                      href={getGoogleMapsDirectionsUrl(
                        claimedSuccess.donorLatitude,
                        claimedSuccess.donorLongitude,
                        claimedSuccess.donorAddress,
                        user?.latitude,
                        user?.longitude
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      Get Directions (Google Maps) ↗
                    </a>
                  )}
                  <Link
                    to="/recipient/claims"
                    className="px-4 py-2 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100/60 text-emerald-900 text-xs font-semibold transition-colors"
                  >
                    View in My Claims →
                  </Link>
                </div>
              </div>

              {getPickupMapEmbedUrl(
                claimedSuccess.donorLatitude,
                claimedSuccess.donorLongitude,
                claimedSuccess.donorAddress
              ) ? (
                <div className="rounded-xl overflow-hidden border border-emerald-200 bg-white h-48">
                  <iframe
                    title={`Donor pickup location map for ${claimedSuccess.donorName}`}
                    src={getPickupMapEmbedUrl(
                      claimedSuccess.donorLatitude,
                      claimedSuccess.donorLongitude,
                      claimedSuccess.donorAddress
                    )}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-emerald-300 bg-white/80 p-4 text-center text-xs text-emerald-900">
                  Map preview unavailable. Use the pickup address above or Google Maps Directions for routing.
                </div>
              )}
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

          {/* Search and Sort Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col md:flex-row gap-3 items-stretch md:items-center"
          >
            <div className="flex-1 flex gap-2">
              <label htmlFor="feed-search" className="sr-only">
                Search available food listings
              </label>
              <input
                id="feed-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by food item, restaurant name, or street address..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50 transition-colors"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="feed-sort" className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                Sort by:
              </label>
              <select
                id="feed-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-700 outline-none focus:border-emerald-500"
              >
                <option value="deadline">Expiring Soonest</option>
                <option value="distance">Nearest Donor</option>
                <option value="quantity">Largest Quantity</option>
              </select>
            </div>
          </form>

          {/* Feed Grid */}
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-3 bg-white rounded-2xl border border-slate-200/80">
              <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs text-slate-500">Loading active surplus food listings...</p>
            </div>
          ) : sortedListings.length === 0 ? (
            <div className="py-16 px-6 text-center bg-white rounded-2xl border border-slate-200/80">
              <p className="text-base font-bold text-slate-800">No active surplus food listings right now</p>
              <p className="text-sm text-slate-500 mt-1">
                {search
                  ? 'Try clearing your search filter or check back shortly for newly posted donations.'
                  : 'All current listings have been claimed or expired. Check back soon!'}
              </p>
              {submittedSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(0);
                    setSubmittedSearch('');
                  }}
                  className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sortedListings.map((listing) => (
                <article
                  key={listing.listingId}
                  className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs flex flex-col justify-between space-y-4 hover:border-emerald-300 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {listing.quantity} servings/packs
                      </span>
                      {listing.distanceKm != null && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                          {listing.distanceKm} km away
                        </span>
                      )}
                    </div>

                    <div>
                      <h2 className="text-lg font-bold text-slate-900 leading-snug">{listing.title}</h2>
                      <p className="text-xs font-semibold text-emerald-700 mt-1">{listing.donorName}</p>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed">{listing.description}</p>

                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-1.5 text-xs">
                      <p className="text-slate-700">
                        <span className="font-semibold text-slate-500">Pickup Address:</span> {listing.donorAddress}
                      </p>
                      <p className="text-slate-700">
                        <span className="font-semibold text-slate-500">Pickup Before:</span>{' '}
                        <span className="font-semibold">{formatDateTime(listing.pickupDeadline)}</span>{' '}
                        <span className="text-amber-700 font-semibold">
                          ({formatRelativeDeadline(listing.pickupDeadline)})
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleClaim(listing)}
                    disabled={claimingId === listing.listingId}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs disabled:opacity-50 transition-colors"
                  >
                    {claimingId === listing.listingId ? 'Reserving Listing...' : 'Claim Food Listing'}
                  </button>
                </article>
              ))}
            </div>
            {pageMeta.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-slate-500">
                  Page {page + 1} of {pageMeta.totalPages} ({pageMeta.totalElements} available listings)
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
            </>
          )}
        </>
      )}
    </div>
  );
};
