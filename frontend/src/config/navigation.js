export const ROLE_NAVIGATION = {
  DONOR: [
    { label: 'Dashboard', path: '/donor/dashboard', disabled: false },
    { label: 'My Listings', path: '/donor/listings', disabled: false },
    { label: 'Create Listing', path: '/donor/listings/new', disabled: false },
    { label: 'Profile', path: '/profile', disabled: false },
  ],
  RECIPIENT: [
    { label: 'Dashboard', path: '/recipient/dashboard', disabled: false },
    { label: 'Browse Listings', path: '/recipient/listings', disabled: false },
    { label: 'My Claims', path: '/recipient/claims', disabled: false },
    { label: 'Profile', path: '/profile', disabled: false },
  ],
  ADMIN: [
    { label: 'Dashboard', path: '/admin/dashboard', disabled: false },
    { label: 'Verify Recipients', path: '/admin/recipients', disabled: false },
    { label: 'Food Listings', path: '/admin/listings', disabled: false },
    { label: 'Profile', path: '/profile', disabled: false },
  ],
};

export const getDashboardPathForRole = (role) => {
  switch (role) {
    case 'DONOR':
      return '/donor/dashboard';
    case 'RECIPIENT':
      return '/recipient/dashboard';
    case 'ADMIN':
      return '/admin/dashboard';
    default:
      return '/login';
  }
};
