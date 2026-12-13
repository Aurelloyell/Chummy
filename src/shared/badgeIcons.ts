import { ChatBadge, ChatterRoleKey } from './types.js';

type BadgeRole = ChatBadge['role'];

const ROLE_COLORS: Record<BadgeRole, string> = {
  broadcaster: '#f59e0b',
  moderator: '#0ea5e9',
  vip: '#ec4899',
  subscriber: '#10b981',
  member: '#8b5cf6',
  staff: '#64748b',
  other: '#475569'
};

const ROLE_PATHS: Record<BadgeRole, string> = {
  broadcaster: 'M5 8.2l3.4 2.9L12 5.6l3.6 5.5L19 8.2V18H5V8.2z',
  moderator:
    'M12 3.8l7 3v5.1c0 4.2-2.9 7-7 8.3-4.1-1.3-7-4.1-7-8.3V6.8l7-3zm-1 11.2l4.2-4.2-1.4-1.4-2.8 2.8-1.4-1.4L8.2 12l2.8 3z',
  vip: 'M12 3.8l2.5 5.1 5.6.8-4.1 4 .9 5.6-4.9-2.6-4.9 2.6.9-5.6-4.1-4 5.6-.8L12 3.8z',
  subscriber:
    'M12 4l2.3 4.7 5.2.8-3.8 3.7.9 5.2-4.6-2.4-4.6 2.4.9-5.2-3.8-3.7 5.2-.8L12 4z',
  member:
    'M12 20.2S4.8 15.8 4.8 10.5A4.7 4.7 0 0 1 12 6.7a4.7 4.7 0 0 1 7.2 3.8c0 5.3-7.2 9.7-7.2 9.7z',
  staff: 'M13.4 3L5 14.1h4.6L8.6 21 19 9.9h-5L13.4 3z',
  other: 'M12 5.2a6.8 6.8 0 1 1 0 13.6 6.8 6.8 0 0 1 0-13.6zm0 3.4a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z'
};

function svgDataUri(role: BadgeRole): string {
  const fill = ROLE_COLORS[role];
  const path = ROLE_PATHS[role];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">` +
    `<rect width="24" height="24" rx="6" fill="${fill}"/>` +
    `<path d="${path}" fill="#ffffff"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const BADGE_ICON_DATA_URIS: Record<BadgeRole, string> = {
  broadcaster: svgDataUri('broadcaster'),
  moderator: svgDataUri('moderator'),
  vip: svgDataUri('vip'),
  subscriber: svgDataUri('subscriber'),
  member: svgDataUri('member'),
  staff: svgDataUri('staff'),
  other: svgDataUri('other')
};

export function badgeIconForRole(role: BadgeRole): string {
  return BADGE_ICON_DATA_URIS[role] || BADGE_ICON_DATA_URIS.other;
}

export function resolveBadgeIcon(badge: ChatBadge): string {
  return badge.iconUrl || badgeIconForRole(badge.role);
}

export function badgeRoleKey(role: BadgeRole): ChatterRoleKey {
  if (role === 'member') return 'subscriber';
  if (role === 'staff' || role === 'other') return 'viewer';
  return role;
}
