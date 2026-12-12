import type { ComponentType } from 'react';
import { HouseIcon, CompassIcon, UserPlusIcon, BooksIcon, YoutubeLogoIcon, BedIcon, StorefrontIcon, BriefcaseIcon, UsersThreeIcon, CalendarBlankIcon, NewspaperIcon, TrophyIcon, BookmarkSimpleIcon } from '@phosphor-icons/react';

export type NavItem = { to: string; label: string; icon: ComponentType<{ className?: string; weight?: 'regular' | 'fill'; 'aria-hidden'?: boolean }>; soon?: boolean };

export const MODULES: NavItem[] = [
  { to: '/', label: 'Home', icon: HouseIcon },
  { to: '/explore', label: 'Explore', icon: CompassIcon },
  { to: '/people', label: 'Find people', icon: UserPlusIcon },
  { to: '/notes', label: 'Notes & PYQs', icon: BooksIcon },
  { to: '/playlists', label: 'Playlists', icon: YoutubeLogoIcon },
  { to: '/stays', label: 'Find PG', icon: BedIcon },
  { to: '/exchange', label: 'Exchange', icon: StorefrontIcon },
  { to: '/jobs', label: 'Jobs', icon: BriefcaseIcon },
  { to: '/c', label: 'Societies', icon: UsersThreeIcon },
  { to: '/events', label: 'Events', icon: CalendarBlankIcon },
  { to: '/news', label: 'News', icon: NewspaperIcon },
];

export const EXPLORE_TILES: NavItem[] = [
  { to: '/notes', label: 'Notes & PYQs', icon: BooksIcon },
  { to: '/playlists', label: 'Playlists', icon: YoutubeLogoIcon },
  { to: '/stays', label: 'Find PG', icon: BedIcon },
  { to: '/exchange', label: 'Exchange', icon: StorefrontIcon },
  { to: '/jobs', label: 'Jobs', icon: BriefcaseIcon },
  { to: '/c', label: 'Societies', icon: UsersThreeIcon },
  { to: '/events', label: 'Events', icon: CalendarBlankIcon },
  { to: '/events?type=Competition', label: 'Competitions', icon: TrophyIcon },
  { to: '/news', label: 'News', icon: NewspaperIcon },
  { to: '/profile?tab=saved', label: 'Saved', icon: BookmarkSimpleIcon, soon: true },
  { to: '/people', label: 'Find people', icon: UserPlusIcon },
];

export const FOOTER_LINKS = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/contact', label: 'Contact' },
  { to: '/blog', label: 'Blog' },
];

/** Active-state matcher: '/' is exact; others match the path or a sub-path (segment boundary). */
export function isNavActive(to: string, pathname: string): boolean {
  if (to === '/') return pathname === '/';
  return pathname === to || pathname.startsWith(to + '/');
}
