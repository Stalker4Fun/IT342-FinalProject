import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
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
      await fetchListings(activeTab);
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
      await fetchListings(activeTab);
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
      await fetchListings(activeTab);
    } catch (err) {
      setError(getApiError(err, 'Unable to delete listing.').message);
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {toast && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between shadow-xs"
        >
          <span>{toast}</span>
          <button onClick={() => setToast('')} className="text-emerald-700 font-bold ml-4" aria-label="Dismiss message">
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
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
            Donor Inventory (FR-002.1 &amp; FR-002.2)
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-2">
            My Surplus Food Listings
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Create, edit, complete handoffs, or cancel your establishment&apos;s surplus food donations.
          </p>
        </div>

        <Link
          to="/donor/listings/new"
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors self-start sm:self-auto"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Create Listing</span>
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {STATUS_TABS.map((tab) => (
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
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 id="edit-listing-heading" className="text-lg font-bold text-slate-900">
                Edit Food Listing
              </h2>
              <button
                type="button"
                onClick={() => setEditingListing(null)}
                className="text-slate-400 hover:text-slate-600 text-xl leading-none"
                aria-label="Close edit dialog"
              >
                ×
              </button>
            </div>

            {editError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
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
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-500"
                />
                {editFieldErrors.title && <p className="mt-1 text-xs text-rose-600">{editFieldErrors.title}</p>}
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
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-500"
                  />
                  {editFieldErrors.quantity && <p className="mt-1 text-xs text-rose-600">{editFieldErrors.quantity}</p>}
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
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-500"
                  />
                  {editFieldErrors.pickupDeadline && (
                    <p className="mt-1 text-xs text-rose-600">{editFieldErrors.pickupDeadline}</p>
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
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-500"
                />
                {editFieldErrors.description && (
                  <p className="mt-1 text-xs text-rose-600">{editFieldErrors.description}</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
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
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Listings List */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center space-y-3 bg-white rounded-2xl border border-slate-200/80">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-500">Loading your surplus food listings...</p>
        </div>
      ) : listings.length === 0 ? (
        <div className="py-16 px-6 text-center bg-white rounded-2xl border border-slate-200/80">
          <p className="text-base font-bold text-slate-800">No food listings found</p>
          <p className="text-sm text-slate-500 mt-1">
            {activeTab === 'ALL'
              ? 'Post your first surplus food listing so verified local charities can claim it.'
              : `You currently have no listings with status "${activeTab}".`}
          </p>
          <Link
            to="/donor/listings/new"
            className="inline-flex mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            + Post Surplus Food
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
                className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 leading-snug">{listing.title}</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Posted {formatDateTime(listing.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">{listing.description}</p>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Quantity</p>
                      <p className="text-sm font-bold text-slate-800 mt-0.5">{listing.quantity} servings/packs</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Pickup Deadline</p>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">{formatDateTime(listing.pickupDeadline)}</p>
                      {listing.status === 'AVAILABLE' && (
                        <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                          {formatRelativeDeadline(listing.pickupDeadline)}
                        </p>
                      )}
                    </div>
                  </div>

                  {listing.claimedByName && (
                    <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 text-xs space-y-1">
                      <p className="font-bold text-amber-900">
                        {listing.status === 'COMPLETED' ? 'Picked Up By:' : 'Reserved By Charity:'}{' '}
                        {listing.claimedByName}
                      </p>
                      <p className="text-amber-800">
                        Contact: <span className="font-mono font-semibold">{listing.claimedByContactNumber}</span>
                      </p>
                      <p className="text-amber-700">Claimed on {formatDateTime(listing.claimedAt)}</p>
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 justify-end">
                  {listing.status === 'AVAILABLE' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEdit(listing)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleCancel(listing)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      >
                        Cancel Listing
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(listing)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </>
                  )}

                  {listing.status === 'RESERVED' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleCancel(listing)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        Cancel Reservation
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleComplete(listing)}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50"
                      >
                        {busy ? 'Updating...' : 'Mark Completed'}
                      </button>
                    </>
                  )}

                  {(listing.status === 'CANCELED' || listing.status === 'EXPIRED') && !listing.claimedByName && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(listing)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {pageMeta.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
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
        </>
      )}
    </div>
  );
};
