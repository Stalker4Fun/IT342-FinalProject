import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Package,
  Pencil,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import api from '../api/axios';
import {
  extractPageData,
  formatDateTime,
  formatRelativeDeadline,
  fromDateTimeLocalValue,
  getApiError,
  getListingStatusMeta,
  toDateTimeLocalValue,
} from '../utils/formatters';
import {
  AlertBanner,
  DashboardHeader,
  LoadingCard,
  PaginationBar,
  StatusBadge,
} from '../components/DashboardUI';

const STATUS_TABS = ['ALL', 'AVAILABLE', 'RESERVED', 'COMPLETED', 'CANCELED', 'EXPIRED'];
const PAGE_SIZE = 12;

export const DonorListingsPage = () => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState('ALL');
  const [page, setPage] = useState(0);
  const [pageMeta, setPageMeta] = useState({ totalPages: 0, totalElements: 0, first: true, last: true });
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [toast, setToast] = useState(location.state?.toast || '');
  const [error, setError] = useState('');

  const [editingListing, setEditingListing] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    quantity: '',
    pickupDeadline: '',
    description: '',
  });
  const [editError, setEditError] = useState('');
  const [editFieldErrors, setEditFieldErrors] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchListings = async (status, targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(targetPage), size: String(PAGE_SIZE) });
      if (status && status !== 'ALL') {
        params.set('status', status);
      }
      const res = await api.get(`/api/listings/my?${params.toString()}`);
      const pageData = extractPageData(res.data);
      setListings(pageData.content);
      setPageMeta({
        totalPages: pageData.totalPages,
        totalElements: pageData.totalElements,
        first: pageData.first,
        last: pageData.last,
      });
    } catch (err) {
      setError(getApiError(err, 'Failed to load your food listings.').message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings(activeTab, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, page]);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const startEdit = (listing) => {
    setEditingListing(listing);
    setEditForm({
      title: listing.title,
      quantity: String(listing.quantity),
      pickupDeadline: toDateTimeLocalValue(listing.pickupDeadline),
      description: listing.description,
    });
    setEditError('');
    setEditFieldErrors({});
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    if (!editingListing) return;
    setEditError('');
    setEditFieldErrors({});

    const nextErrors = {};
    const trimmedTitle = editForm.title.trim();
    const trimmedDescription = editForm.description.trim();
    const parsedQuantity = Number(editForm.quantity);
    const isoDeadline = fromDateTimeLocalValue(editForm.pickupDeadline);

    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      nextErrors.title = 'Title must be between 3 and 120 characters.';
    }
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1 || parsedQuantity > 10000) {
      nextErrors.quantity = 'Quantity must be a whole number between 1 and 10,000.';
    }
    if (trimmedDescription.length < 5 || trimmedDescription.length > 1000) {
      nextErrors.description = 'Description must be between 5 and 1000 characters.';
    }
    if (!isoDeadline) {
      nextErrors.pickupDeadline = 'Please provide a valid pickup deadline.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setEditFieldErrors(nextErrors);
      setEditError('Please correct the highlighted fields before saving.');
      return;
    }

    setSavingEdit(true);
    try {
      await api.put(`/api/listings/${editingListing.listingId}`, {
        title: trimmedTitle,
        description: trimmedDescription,
        quantity: parsedQuantity,
        pickupDeadline: isoDeadline,
      });
      setEditingListing(null);
      setToast('Food listing updated successfully.');
      await fetchListings(activeTab, page);
    } catch (err) {
      const parsed = getApiError(err, 'Failed to update listing.');
      setEditError(parsed.message);
      setEditFieldErrors(parsed.fieldErrors || {});
    } finally {
      setSavingEdit(false);
    }
  };

  const handleComplete = async (listing) => {
    if (!window.confirm(`Mark "${listing.title}" as COMPLETED after handoff to ${listing.claimedByName || 'recipient'}?`)) {
      return;
    }
    setActionId(listing.listingId);
    setError('');
    try {
      await api.patch(`/api/listings/${listing.listingId}/complete`);
      setToast(`Listing "${listing.title}" marked as Completed! Thank you for rescuing surplus food.`);
      await fetchListings(activeTab, page);
    } catch (err) {
      setError(getApiError(err, 'Failed to mark listing as completed.').message);
    } finally {
      setActionId(null);
    }
  };

  const handleCancel = async (listing) => {
    const extra = listing.status === 'RESERVED' ? ' The active charity reservation will also be canceled.' : '';
    if (!window.confirm(`Cancel listing "${listing.title}"?${extra}`)) {
      return;
    }
    setActionId(listing.listingId);
    setError('');
    try {
      await api.patch(`/api/listings/${listing.listingId}/cancel`);
      setToast(`Listing "${listing.title}" has been canceled.`);
      await fetchListings(activeTab, page);
    } catch (err) {
      setError(getApiError(err, 'Failed to cancel listing.').message);
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (listing) => {
    if (!window.confirm(`Permanently delete "${listing.title}"? This action cannot be undone.`)) {
      return;
    }
    setActionId(listing.listingId);
    setError('');
    try {
      await api.delete(`/api/listings/${listing.listingId}`);
      setToast(`Listing "${listing.title}" deleted.`);
      await fetchListings(activeTab, page);
    } catch (err) {
      setError(getApiError(err, 'Unable to delete listing.').message);
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <AlertBanner variant="success" message={toast} onDismiss={() => setToast('')} />
      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

      <DashboardHeader
        badge="Donor Inventory • FR-002.1 & FR-002.2"
        roleTone="donor"
        title="My Surplus Food Listings"
        subtitle="Create, edit, complete handoffs, or cancel your establishment's surplus food donations."
        actions={
          <Link
            to="/donor/listings/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>Create Listing</span>
          </Link>
        }
      />

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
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
            {tab === 'ALL' ? 'All Listings' : tab.charAt(0) + tab.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Edit Modal */}
      {editingListing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-listing-heading"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
              <h2 id="edit-listing-heading" className="text-lg font-bold text-slate-900">
                Edit Food Listing
              </h2>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingListing(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                aria-label="Close edit dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} noValidate className="space-y-4">
              <div>
                <label htmlFor="edit-title" className="block text-xs font-semibold text-slate-700">
                  Title
                </label>
                <input
                  id="edit-title"
                  type="text"
                  required
                  value={editForm.title}
                  onChange={(e) => setEditForm((c) => ({ ...c, title: e.target.value }))}
                  className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
                {editFieldErrors.title && <p className="mt-1 text-xs font-medium text-rose-600">{editFieldErrors.title}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="edit-quantity" className="block text-xs font-semibold text-slate-700">
                    Quantity
                  </label>
                  <input
                    id="edit-quantity"
                    type="number"
                    min="1"
                    max="10000"
                    required
                    value={editForm.quantity}
                    onChange={(e) => setEditForm((c) => ({ ...c, quantity: e.target.value }))}
                    className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                  {editFieldErrors.quantity && <p className="mt-1 text-xs font-medium text-rose-600">{editFieldErrors.quantity}</p>}
                </div>

                <div>
                  <label htmlFor="edit-deadline" className="block text-xs font-semibold text-slate-700">
                    Pickup Deadline
                  </label>
                  <input
                    id="edit-deadline"
                    type="datetime-local"
                    required
                    value={editForm.pickupDeadline}
                    onChange={(e) => setEditForm((c) => ({ ...c, pickupDeadline: e.target.value }))}
                    className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                  {editFieldErrors.pickupDeadline && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{editFieldErrors.pickupDeadline}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="edit-description" className="block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  id="edit-description"
                  rows={3}
                  required
                  value={editForm.description}
                  onChange={(e) => setEditForm((c) => ({ ...c, description: e.target.value }))}
                  className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
                {editFieldErrors.description && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{editFieldErrors.description}</p>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingListing(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Listings Grid */}
      {loading ? (
        <LoadingCard label="Loading your surplus food listings..." />
      ) : listings.length === 0 ? (
        <div className="bento-card py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
            <Package className="w-6 h-6" />
          </div>
          <p className="text-base font-bold text-slate-900">No food listings found</p>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {activeTab === 'ALL'
              ? 'Post your first surplus food listing so verified local charities can claim it.'
              : `You currently have no listings with status "${activeTab}".`}
          </p>
          <Link
            to="/donor/listings/new"
            className="inline-flex items-center gap-1.5 mt-5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Post Surplus Food</span>
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {listings.map((listing) => {
              const statusMeta = getListingStatusMeta(listing.status);
              const busy = actionId === listing.listingId;

              return (
                <article
                  key={listing.listingId}
                  className="bento-card-interactive p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-lg font-bold text-slate-900 leading-snug">{listing.title}</h2>
                        <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                          Posted {formatDateTime(listing.createdAt)}
                        </p>
                      </div>
                      <StatusBadge
                        label={statusMeta.label}
                        badgeClass={statusMeta.badgeClass}
                        dotClass={statusMeta.dotClass}
                      />
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed">{listing.description}</p>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3.5">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                          <Package className="w-3.5 h-3.5" />
                          Quantity
                        </p>
                        <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                          {listing.quantity} servings/packs
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3.5">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Pickup Deadline
                        </p>
                        <p className="font-mono text-xs font-bold text-slate-900 mt-1">
                          {formatDateTime(listing.pickupDeadline)}
                        </p>
                        {listing.status === 'AVAILABLE' && (
                          <p className="font-mono text-[11px] font-semibold text-emerald-700 mt-0.5">
                            {formatRelativeDeadline(listing.pickupDeadline)}
                          </p>
                        )}
                      </div>
                    </div>

                    {listing.claimedByName && (
                      <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3.5 text-xs space-y-1">
                        <p className="font-bold text-amber-950">
                          {listing.status === 'COMPLETED' ? 'Picked Up By:' : 'Reserved By Charity:'}{' '}
                          {listing.claimedByName}
                        </p>
                        <p className="text-amber-900 flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-amber-700" />
                          <span className="font-mono font-semibold">{listing.claimedByContactNumber}</span>
                        </p>
                        <p className="font-mono text-[11px] text-amber-700">Claimed on {formatDateTime(listing.claimedAt)}</p>
                      </div>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2 justify-end">
                    {listing.status === 'AVAILABLE' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startEdit(listing)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCancel(listing)}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                        >
                          Cancel Listing
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(listing)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}

                    {listing.status === 'RESERVED' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCancel(listing)}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                        >
                          Cancel Reservation
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleComplete(listing)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50 transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{busy ? 'Updating...' : 'Mark Completed'}</span>
                        </button>
                      </>
                    )}

                    {(listing.status === 'CANCELED' || listing.status === 'EXPIRED') && !listing.claimedByName && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(listing)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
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
