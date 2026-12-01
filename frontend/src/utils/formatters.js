export const formatDateTime = (isoString) => {
  if (!isoString) return 'N/A';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
};

export const formatRelativeDeadline = (isoString) => {
  if (!isoString) return '';
  const target = new Date(isoString).getTime();
  const diffMs = target - Date.now();
  if (Number.isNaN(diffMs)) return '';
  if (diffMs <= 0) return 'Expired';

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${Math.max(1, minutes)}m left`;
};

export const toDateTimeLocalValue = (dateOrIso) => {
  const date = dateOrIso ? new Date(dateOrIso) : new Date(Date.now() + 4 * 60 * 60 * 1000);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export const fromDateTimeLocalValue = (localValue) => {
  if (!localValue) return null;
  const parsed = new Date(localValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
};

export const getApiError = (error, fallback = 'An unexpected error occurred. Please try again.') => {
  const data = error?.response?.data;
  const fieldErrors = data?.fieldErrors || {};
  const message = data?.message || Object.values(fieldErrors)[0] || fallback;
  return { message, fieldErrors };
};

export const getListingStatusMeta = (status) => {
  switch (status) {
    case 'AVAILABLE':
      return {
        label: 'Available',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'RESERVED':
      return {
        label: 'Reserved',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'COMPLETED':
      return {
        label: 'Completed',
        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    case 'CANCELED':
      return {
        label: 'Canceled',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'EXPIRED':
      return {
        label: 'Expired',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    default:
      return {
        label: status || 'Unknown',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      };
  }
};

export const getClaimStatusMeta = (status) => {
  switch (status) {
    case 'RESERVED':
      return {
        label: 'Reserved for Pickup',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'COMPLETED':
      return {
        label: 'Pickup Completed',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'CANCELED':
      return {
        label: 'Canceled',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    default:
      return {
        label: status || 'Unknown',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      };
  }
};

export const getGoogleMapsDirectionsUrl = (donorLat, donorLng, donorAddress, recipientLat, recipientLng) => {
  const destination =
    donorLat != null && donorLng != null
      ? `${donorLat},${donorLng}`
      : encodeURIComponent(donorAddress || '');
  const originParam =
    recipientLat != null && recipientLng != null ? `&origin=${recipientLat},${recipientLng}` : '';
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}${originParam}&travelmode=driving`;
};

export const getOpenStreetMapEmbedUrl = (lat, lng) => {
  if (lat == null || lng == null) return null;
  const delta = 0.006;
  const left = (lng - delta).toFixed(5);
  const bottom = (lat - delta).toFixed(5);
  const right = (lng + delta).toFixed(5);
  const top = (lat + delta).toFixed(5);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${lat}%2C${lng}`;
};

export const getPickupMapEmbedUrl = (lat, lng, address) => {
  const osmUrl = getOpenStreetMapEmbedUrl(lat, lng);
  if (osmUrl) return osmUrl;
  if (address && address.trim()) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(address.trim())}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
  }
  return null;
};
