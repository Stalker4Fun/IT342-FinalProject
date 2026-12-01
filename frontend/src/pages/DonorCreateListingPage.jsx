import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { fromDateTimeLocalValue, getApiError, toDateTimeLocalValue } from '../utils/formatters';

export const DonorCreateListingPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    quantity: '10',
    pickupDeadline: toDateTimeLocalValue(new Date(Date.now() + 4 * 60 * 60 * 1000)),
    description: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: '' }));
    setServerError('');
  };

  const applyQuickWindow = (hoursFromNow) => {
    setForm((current) => ({
      ...current,
      pickupDeadline: toDateTimeLocalValue(new Date(Date.now() + hoursFromNow * 60 * 60 * 1000)),
    }));
    setFieldErrors((current) => ({ ...current, pickupDeadline: '' }));
    setServerError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    setFieldErrors({});

    const nextErrors = {};
    const trimmedTitle = form.title.trim();
    const trimmedDescription = form.description.trim();
    const parsedQuantity = Number(form.quantity);
    const isoDeadline = fromDateTimeLocalValue(form.pickupDeadline);

    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      nextErrors.title = 'Title must be between 3 and 120 characters.';
    }
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1 || parsedQuantity > 10000) {
      nextErrors.quantity = 'Quantity must be a whole number between 1 and 10,000 servings/packs.';
    }
    if (trimmedDescription.length < 5 || trimmedDescription.length > 1000) {
      nextErrors.description = 'Description must be between 5 and 1000 characters.';
    }
    if (!isoDeadline) {
      nextErrors.pickupDeadline = 'Please select a valid pickup deadline.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setServerError('Please correct the highlighted fields before publishing.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/api/listings', {
        title: trimmedTitle,
        description: trimmedDescription,
        quantity: parsedQuantity,
        pickupDeadline: isoDeadline,
      });
      navigate('/donor/listings', {
        state: { toast: `Surplus food listing "${trimmedTitle}" published successfully!` },
      });
    } catch (error) {
      const parsed = getApiError(error, 'Unable to create listing. Please check your inputs and try again.');
      setServerError(parsed.message);
      setFieldErrors(parsed.fieldErrors || {});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-700 mb-1">
            <Link to="/donor/dashboard" className="hover:underline">
              Donor Dashboard
            </Link>
            <span>/</span>
            <Link to="/donor/listings" className="hover:underline">
              My Listings
            </Link>
            <span>/</span>
            <span>Create Listing</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Post Surplus Food Listing
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Share edible surplus items with verified charities before the pickup window closes (FR-002.1).
          </p>
        </div>

        <Link
          to="/donor/listings"
          className="inline-flex items-center px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors self-start sm:self-auto"
        >
          ← Back to My Listings
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-2xs space-y-6"
      >
        {serverError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-start space-x-2.5"
          >
            <svg className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <p className="font-semibold">Unable to publish listing</p>
              <p className="mt-0.5">{serverError}</p>
            </div>
          </div>
        )}

        <div>
          <label htmlFor="listing-title" className="block text-sm font-semibold text-slate-700">
            Food Item Title <span className="text-rose-500">*</span>
          </label>
          <input
            id="listing-title"
            name="title"
            type="text"
            value={form.title}
            onChange={handleChange}
            placeholder="e.g., Freshly Baked Pandesal & Wheat Loaves"
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? 'listing-title-error' : undefined}
            className={`mt-1.5 w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
              fieldErrors.title
                ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
            }`}
          />
          {fieldErrors.title && (
            <p id="listing-title-error" className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="listing-quantity" className="block text-sm font-semibold text-slate-700">
              Quantity (Servings / Packs) <span className="text-rose-500">*</span>
            </label>
            <input
              id="listing-quantity"
              name="quantity"
              type="number"
              min="1"
              max="10000"
              step="1"
              value={form.quantity}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.quantity)}
              aria-describedby={fieldErrors.quantity ? 'listing-quantity-error' : undefined}
              className={`mt-1.5 w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
                fieldErrors.quantity
                  ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
              }`}
            />
            {fieldErrors.quantity && (
              <p id="listing-quantity-error" className="mt-1.5 text-xs font-medium text-rose-600">
                {fieldErrors.quantity}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="listing-deadline" className="block text-sm font-semibold text-slate-700">
              Pickup Deadline / Expiry Time <span className="text-rose-500">*</span>
            </label>
            <input
              id="listing-deadline"
              name="pickupDeadline"
              type="datetime-local"
              value={form.pickupDeadline}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.pickupDeadline)}
              aria-describedby={fieldErrors.pickupDeadline ? 'listing-deadline-error' : 'listing-deadline-help'}
              className={`mt-1.5 w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
                fieldErrors.pickupDeadline
                  ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
              }`}
            />
            {fieldErrors.pickupDeadline ? (
              <p id="listing-deadline-error" className="mt-1.5 text-xs font-medium text-rose-600">
                {fieldErrors.pickupDeadline}
              </p>
            ) : (
              <p id="listing-deadline-help" className="mt-1.5 text-xs text-slate-400">
                Must be at least 5 minutes in the future and within 7 days.
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[2, 4, 8, 24].map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => applyQuickWindow(hrs)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-xs font-medium text-slate-600 transition-colors"
                >
                  +{hrs}h
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="listing-description" className="block text-sm font-semibold text-slate-700">
            Food Details &amp; Pickup Instructions <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="listing-description"
            name="description"
            rows={4}
            value={form.description}
            onChange={handleChange}
            placeholder="Include packaging type, storage notes (hot/chilled), allergens, and back-door or counter pickup instructions."
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={fieldErrors.description ? 'listing-description-error' : undefined}
            className={`mt-1.5 w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
              fieldErrors.description
                ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
            }`}
          />
          {fieldErrors.description && (
            <p id="listing-description-error" className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Link
            to="/donor/listings"
            className="px-4 py-2.5 text-center rounded-xl text-sm font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 shadow-xs transition-colors"
          >
            {submitting ? 'Publishing Listing...' : 'Publish Food Listing'}
          </button>
        </div>
      </form>
    </div>
  );
};
