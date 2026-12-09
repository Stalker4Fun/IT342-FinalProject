import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookmarkCheck,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Package,
  Phone,
  Store,
} from 'lucide-react';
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
import {
  AlertBanner,
  DashboardHeader,
  LoadingCard,
  PaginationBar,
  StatusBadge,
} from '../components/DashboardUI';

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
      await fetchClaims(activeTab, page);
    } catch (err) {
      setError(getApiError(err, 'Unable to cancel this claim.').message);
    } finally {
      setCancelingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <AlertBanner variant="success" message={toast} onDismiss={() => setToast('')} />
      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

      <DashboardHeader
        badge="Pickup Coordination • FR-003.2"
        roleTone="recipient"
        title="My Claimed Food Reservations"
        subtitle="Track your reserved donations, contact food donors, and access pickup location directions."
        actions={
          <Link
            to="/recipient/listings"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors"
          >
            <Store className="w-4 h-4" />
            <span>Browse Available Food</span>
          </Link>
        }
      />

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {CLAIM_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setPage(0);
              setActiveTab(tab);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === tab
                ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-700/20'
                : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {tab === 'ALL' ? 'All Claims' : tab.charAt(0) + tab.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingCard label="Loading your food claims..." />
      ) : claims.length === 0 ? (
        <div className="bento-card py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
            <BookmarkCheck className="w-6 h-6" />
          </div>
          <p className="text-base font-bold text-slate-900">No claimed food records yet</p>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {activeTab === 'ALL'
              ? 'Visit the Available Food feed to reserve surplus donations for your organization.'
              : `No claims currently match the "${activeTab}" status.`}
          </p>
          <Link
            to="/recipient/listings"
            className="inline-flex items-center gap-2 mt-5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors"
          >
            <span>Browse Active Listings</span>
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
                className="bento-card-interactive p-6 grid grid-cols-1 lg:grid-cols-3 gap-6"
              >
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 leading-snug">{claim.listingTitle}</h2>
                      <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                        Claim #{claim.claimId} • Claimed on {formatDateTime(claim.claimedAt)}
                      </p>
                    </div>
                    <StatusBadge
                      label={statusMeta.label}
                      badgeClass={statusMeta.badgeClass}
                      dotClass={statusMeta.dotClass}
                    />
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">{claim.listingDescription}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Package className="w-3.5 h-3.5" />
                        Quantity
                      </p>
                      <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                        {claim.listingQuantity} servings/packs
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Pickup Deadline
                      </p>
                      <p className="font-mono text-xs font-bold text-slate-900 mt-1">
                        {formatDateTime(claim.pickupDeadline)}
                      </p>
                      {claim.claimStatus === 'RESERVED' && (
                        <p className="font-mono text-[11px] font-semibold text-amber-700 mt-0.5">
                          {formatRelativeDeadline(claim.pickupDeadline)}
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Navigation className="w-3.5 h-3.5" />
                        Distance
                      </p>
                      <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                        {claim.distanceKm != null ? `${claim.distanceKm} km` : 'Not set'}
                      </p>
                    </div>
                  </div>

                  {/* Donor pickup contact */}
                  <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-4 space-y-1.5 text-xs">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                      Donor Pickup Details
                    </p>
                    <p className="text-sm font-bold text-slate-900">{claim.donorName}</p>
                    <p className="text-slate-700 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>
                        <span className="font-semibold">Address:</span> {claim.donorAddress}
                      </span>
                    </p>
                    <p className="text-slate-700 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="font-semibold">Contact Number:</span>
                      <span className="font-mono font-semibold text-slate-900">{claim.donorContactNumber}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {directionsUrl && (
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
                      >
                        <span>Open Directions in Google Maps</span>
                        <ExternalLink className="w-3.5 h-3.5" />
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
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Pickup Location Map
                  </p>
                  {mapEmbedUrl ? (
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-56 lg:h-full min-h-[210px] shadow-2xs">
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
                      <MapPin className="w-6 h-6 text-slate-400 mb-2" />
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

          <PaginationBar
            page={page}
            totalPages={pageMeta.totalPages}
            totalElements={pageMeta.totalElements}
            first={pageMeta.first}
            last={pageMeta.last}
            loading={loading}
            itemLabel="claims"
            onPrevious={() => setPage((p) => Math.max(0, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
      )}
    </div>
  );
};
