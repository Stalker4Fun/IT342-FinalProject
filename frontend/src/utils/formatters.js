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

export const extractPageData = (data) => {
  if (Array.isArray(data)) {
    return {
      content: data,
      page: 0,
      totalPages: data.length > 0 ? 1 : 0,
      totalElements: data.length,
      first: true,
      last: true,
    };
  }
  const content = Array.isArray(data?.content) ? data.content : [];
  const meta = data?.page || data || {};
  const page = typeof meta.number === 'number' ? meta.number : 0;
  const totalPages = typeof meta.totalPages === 'number' ? meta.totalPages : (content.length > 0 ? 1 : 0);
  const totalElements = typeof meta.totalElements === 'number' ? meta.totalElements : content.length;
  return {
    content,
    page,
    totalPages,
    totalElements,
    first: typeof data?.first === 'boolean' ? data.first : page <= 0,
    last: typeof data?.last === 'boolean' ? data.last : totalPages === 0 || page >= totalPages - 1,
  };
};

export const getApiError = (error, fallback = 'An unexpected error occurred. Please try again.') => {
  if (error?.code === 'ECONNABORTED') {
    return {
      message: 'The request timed out. Please check your connection and try again.',
      fieldErrors: {},
    };
  }
  if (!error?.response) {
    return {
      message: 'Unable to reach the EcoBite server. Please check your connection and try again.',
      fieldErrors: {},
    };
  }
  const data = error.response.data;
  const fieldErrors = data?.fieldErrors || {};
  const message = data?.message || Object.values(fieldErrors)[0] || fallback;
  return { message, fieldErrors };
};

export const getListingStatusMeta = (status) => {
  switch (status) {
    case 'AVAILABLE':
      return {
        label: 'Available',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        dotClass: 'bg-emerald-500',
      };
    case 'RESERVED':
      return {
        label: 'Reserved',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
        dotClass: 'bg-amber-500',
      };
    case 'COMPLETED':
      return {
        label: 'Completed',
        badgeClass: 'bg-teal-50 text-teal-800 border-teal-200/80',
        dotClass: 'bg-teal-500',
      };
    case 'CANCELED':
      return {
        label: 'Canceled',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
        dotClass: 'bg-rose-500',
      };
    case 'EXPIRED':
      return {
        label: 'Expired',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200/80',
        dotClass: 'bg-slate-400',
      };
    default:
      return {
        label: status || 'Unknown',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200/80',
        dotClass: 'bg-slate-400',
      };
  }
};

export const getClaimStatusMeta = (status) => {
  switch (status) {
    case 'RESERVED':
      return {
        label: 'Reserved for Pickup',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
        dotClass: 'bg-amber-500',
      };
    case 'COMPLETED':
      return {
        label: 'Pickup Completed',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        dotClass: 'bg-emerald-500',
      };
    case 'CANCELED':
      return {
        label: 'Canceled',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
        dotClass: 'bg-rose-500',
      };
    default:
      return {
        label: status || 'Unknown',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200/80',
        dotClass: 'bg-slate-400',
      };
  }
};

export const getGoogleMapsDirectionsUrl = (donorLat, donorLng, donorAddress, recipientLat, recipientLng) => {
  const hasDonorCoords =
    typeof donorLat === 'number' &&
    typeof donorLng === 'number' &&
    Number.isFinite(donorLat) &&
    Number.isFinite(donorLng);
  const trimmedAddress = typeof donorAddress === 'string' ? donorAddress.trim() : '';
  if (!hasDonorCoords && !trimmedAddress) {
    return null;
  }
  const destination = hasDonorCoords
    ? `${donorLat},${donorLng}`
    : encodeURIComponent(trimmedAddress);
  const hasRecipientCoords =
    typeof recipientLat === 'number' &&
    typeof recipientLng === 'number' &&
    Number.isFinite(recipientLat) &&
    Number.isFinite(recipientLng);
  const originParam = hasRecipientCoords ? `&origin=${recipientLat},${recipientLng}` : '';
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}${originParam}&travelmode=driving`;
};

export const getOpenStreetMapEmbedUrl = (lat, lng) => {
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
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
