import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Package,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  Store,
} from 'lucide-react';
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
import {
  AlertBanner,
  DashboardHeader,
  LoadingCard,
  PaginationBar,
} from '../components/DashboardUI';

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
      await fetchAvailable(submittedSearch, page);
    } catch (err) {
      setError(getApiError(err, 'Unable to claim this listing. It may have already been reserved.').message);
      await fetchAvailable(submittedSearch, page);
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
      <DashboardHeader
        badge="Surplus Food Feed • FR-003.1 & FR-003.2"
        roleTone="recipient"
        title="Browse Available Food Listings"
        subtitle="Real-time surplus donations available for immediate charity reservation and pickup."
        actions={
          <Link
            to="/recipient/claims"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-sm font-semibold transition-colors"
          >
            <span>View My Claims</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        }
      />

      {/* FR-001.2 Verification Gate */}
      {!isVerified ? (
        <section className="rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50/40 border border-amber-300 p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-950">
                Admin Approval Required Before Browsing or Claiming (FR-001.2)
              </h2>
              <p className="text-sm text-amber-900 mt-1 leading-relaxed">
                Awaiting admin approval. You can&apos;t browse or claim food until your charitable organization is verified by a System Administrator.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRefreshVerification}
              disabled={refreshingStatus}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-amber-200/90 hover:bg-amber-200 border border-amber-300 text-amber-950 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingStatus ? 'animate-spin' : ''}`} />
              <span>{refreshingStatus ? 'Checking Status...' : 'Check Approval Status'}</span>
            </button>
            <Link
              to="/recipient/dashboard"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold border border-amber-300 bg-white/70 text-amber-950 hover:bg-amber-100/70 transition-colors"
            >
              Back to Dashboard
            </Link>
          </div>
        </section>
      ) : (
        <>
          {claimedSuccess && (
            <section
              role="status"
              className="rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-teal-50/60 border border-emerald-300 p-5 sm:p-6 shadow-sm grid grid-cols-1 lg:grid-cols-3 gap-6 items-center"
            >
              <div className="lg:col-span-2 space-y-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-600 text-white">
                  Claim Confirmed • FR-003.2 &amp; FR-005.1
                </span>
                <h2 className="text-xl font-bold text-slate-900">
                  Reserved &quot;{claimedSuccess.listingTitle}&quot; ({claimedSuccess.listingQuantity} servings/packs)
                </h2>
                <div className="space-y-1 text-xs text-slate-700">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      Pickup from <strong className="text-slate-900">{claimedSuccess.donorName}</strong> — {claimedSuccess.donorAddress}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5 flex-wrap">
                    <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Donor Contact:</span>
                    <span className="font-mono font-semibold text-slate-900">{claimedSuccess.donorContactNumber}</span>
                    {claimedSuccess.donorLatitude != null && claimedSuccess.donorLongitude != null && (
                      <span className="font-mono text-[11px] text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                        {claimedSuccess.donorLatitude}, {claimedSuccess.donorLongitude}
                      </span>
                    )}
                  </p>
                </div>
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <span>Get Directions (Google Maps)</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <Link
                    to="/recipient/claims"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-900 text-xs font-semibold transition-colors"
                  >
                    <span>View in My Claims</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {getPickupMapEmbedUrl(
                claimedSuccess.donorLatitude,
                claimedSuccess.donorLongitude,
                claimedSuccess.donorAddress
              ) ? (
                <div className="rounded-xl overflow-hidden border border-emerald-200/90 bg-white h-48 shadow-xs">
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
                <div className="rounded-xl border border-dashed border-emerald-300 bg-white/80 p-5 text-center text-xs text-emerald-900">
                  Map preview unavailable. Use the pickup address above or Google Maps Directions for routing.
                </div>
              )}
            </section>
          )}

          <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

          {/* Search and Sort Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="bento-card p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center"
          >
            <div className="flex-1 flex gap-2">
              <label htmlFor="feed-search" className="sr-only">
                Search available food listings
              </label>
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="feed-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by food item, restaurant name, or street address..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs disabled:opacity-50 transition-colors shrink-0"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </div>

            <div className="flex items-center gap-2.5 md:pl-3 md:border-l border-slate-200/80">
              <label htmlFor="feed-sort" className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                Sort by:
              </label>
              <select
                id="feed-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="flex-1 md:flex-none px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="deadline">Expiring Soonest</option>
                <option value="distance">Nearest Donor</option>
                <option value="quantity">Largest Quantity</option>
              </select>
            </div>
          </form>

          {/* Feed Grid */}
          {loading ? (
            <LoadingCard label="Loading active surplus food listings..." />
          ) : sortedListings.length === 0 ? (
            <div className="bento-card py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <Store className="w-6 h-6" />
              </div>
              <p className="text-base font-bold text-slate-900">No active surplus food listings right now</p>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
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
                  className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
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
                    className="bento-card-interactive p-6 flex flex-col justify-between space-y-5"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 tabular-nums">
                          <Package className="w-3.5 h-3.5" />
                          {listing.quantity} servings/packs
                        </span>
                        {listing.distanceKm != null && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200/80 tabular-nums">
                            <Navigation className="w-3 h-3" />
                            {listing.distanceKm} km away
                          </span>
                        )}
                      </div>

                      <div>
                        <h2 className="text-lg font-bold text-slate-900 leading-snug">{listing.title}</h2>
                        <p className="text-xs font-semibold text-emerald-700 mt-1 flex items-center gap-1.5">
                          <Store className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{listing.donorName}</span>
                        </p>
                      </div>

                      <p className="text-sm text-slate-600 leading-relaxed">{listing.description}</p>

                      <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3.5 space-y-2 text-xs">
                        <p className="text-slate-700 flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>
                            <span className="font-semibold text-slate-500">Pickup:</span> {listing.donorAddress}
                          </span>
                        </p>
                        <p className="text-slate-700 flex items-start gap-2">
                          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            <span className="font-semibold text-slate-500">Before:</span>{' '}
                            <span className="font-mono font-semibold text-slate-900">{formatDateTime(listing.pickupDeadline)}</span>{' '}
                            <span className="font-mono text-amber-700 font-semibold">
                              ({formatRelativeDeadline(listing.pickupDeadline)})
                            </span>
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

              <PaginationBar
                page={page}
                totalPages={pageMeta.totalPages}
                totalElements={pageMeta.totalElements}
                first={pageMeta.first}
                last={pageMeta.last}
                loading={loading}
                itemLabel="available listings"
                onPrevious={() => setPage((p) => Math.max(0, p - 1))}
                onNext={() => setPage((p) => p + 1)}
              />
            </>
          )}
        </>
      )}
    </div>
  );
};
