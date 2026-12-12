import React, { useEffect, useRef, useState } from 'react';
import { 
  LayoutDashboard, 
  FileText, 
  Newspaper, 
  MessageSquare, 
  Home, 
  ShieldCheck, 
  Users, 
  ShoppingCart, 
  Youtube,
  Settings,
  MonitorPlay,
  Megaphone,
  Globe,
  BookOpen,
  GraduationCap,
  Flag,
  ScrollText,
  Briefcase,
  CalendarCheck,
  ChevronDown,
  Search,
  Quote,
  BedDouble,
} from '../../components/icons';


export type AdminTab = 'overview' | 'resources' | 'news' | 'forum' | 'pg' | 'stays' | 'exchange' | 'playlists' | 'verification' | 'testimonials' | 'users' | 'carousel' | 'ads' | 'homepage-settings' | 'jobs' | 'events' | 'blogs' | 'societies' | 'reports' | 'moderation-log';

export const MODERATOR_TABS: AdminTab[] = ['societies', 'reports', 'stays', 'jobs', 'events', 'moderation-log'];

interface SidebarProps {
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;
  role?: string;
  pendingCounts?: {
    resources?: number;
    verifications?: number;
    reports?: number;
  };
}

export const AdminSidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, pendingCounts, role }) => {
  // Grouped by the job to be done: review queue first, then content, listings, site setup
  const navGroups = [
    {
      title: 'Home',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard }
      ]
    },
    {
      title: 'Needs review',
      items: [
        { id: 'resources', label: 'Notes & PYQs', icon: FileText, badge: pendingCounts?.resources },
        { id: 'verification', label: 'Verifications', icon: ShieldCheck, badge: pendingCounts?.verifications },
        { id: 'reports', label: 'Reports', icon: Flag, badge: pendingCounts?.reports },
        { id: 'moderation-log', label: 'Moderation log', icon: ScrollText }
      ]
    },
    {
      title: 'Content',
      items: [
        { id: 'forum', label: 'Feed posts', icon: MessageSquare },
        { id: 'news', label: 'News', icon: Newspaper },
        { id: 'blogs', label: 'Blog', icon: BookOpen },
        { id: 'playlists', label: 'Playlists', icon: Youtube },
        { id: 'testimonials', label: 'Testimonials', icon: Quote }
      ]
    },
    {
      title: 'Listings',
      items: [
        { id: 'events', label: 'Events', icon: CalendarCheck },
        { id: 'societies', label: 'Societies', icon: GraduationCap },
        { id: 'jobs', label: 'Jobs', icon: Briefcase },
        { id: 'stays', label: 'Stays', icon: BedDouble },
        { id: 'pg', label: 'PG listings (old)', icon: Home },
        { id: 'exchange', label: 'Campus Exchange', icon: ShoppingCart }
      ]
    },
    {
      title: 'Site & people',
      items: [
        { id: 'users', label: 'Users', icon: Users },
        { id: 'carousel', label: 'Homepage carousel', icon: MonitorPlay },
        { id: 'ads', label: 'Ads & banners', icon: Megaphone },
        { id: 'homepage-settings', label: 'Site settings', icon: Globe }
      ]
    }
  ].map((g) => (role === 'moderator' ? { ...g, items: g.items.filter((i) => MODERATOR_TABS.includes(i.id as AdminTab)) } : g)).filter((g) => g.items.length);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  // "/" jumps to the section search, like most admin consoles
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); setOpen(true); search.current?.focus(); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  const q = query.trim().toLowerCase();
  const groups = navGroups.map((g) => ({ ...g, items: g.items.filter((i) => !q || i.label.toLowerCase().includes(q) || g.title.toLowerCase().includes(q)) })).filter((g) => g.items.length);
  const current = navGroups.flatMap((g) => g.items).find((i) => i.id === activeTab);
  const pick = (id: AdminTab) => { setActiveTab(id); setOpen(false); setQuery(''); };

  return (
    <aside className="w-full flex-shrink-0 border-b border-line bg-surface md:sticky md:top-20 md:h-[calc(100vh-5rem)] md:w-64 md:overflow-y-auto md:border-b-0 md:border-r custom-scrollbar">
      <div className="flex items-center gap-3 px-4 py-3 md:px-5 md:pb-3 md:pt-6">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient text-white"><Settings className="h-5 w-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold leading-tight text-ink">Admin</h2>
          <p className="text-[12px] text-ink-muted">{role === 'moderator' ? 'Moderator tools' : 'Command center'}</p>
        </div>
        {/* mobile: the nav collapses behind the current section */}
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="admin-nav"
          className="flex items-center gap-1.5 rounded-lg bg-canvas px-3 py-2 text-[14px] font-semibold text-ink md:hidden">
          {current && <current.icon className="h-4 w-4" aria-hidden />}{current?.label ?? 'Menu'}<ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </div>

      <nav id="admin-nav" aria-label="Admin sections" className={`${open ? 'block' : 'hidden'} px-3 pb-6 md:block`}>
        <label className="relative mb-4 block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input ref={search} type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Find a section"
            onKeyDown={(e) => { if (e.key === 'Enter' && groups[0]) pick(groups[0].items[0].id as AdminTab); if (e.key === 'Escape') setQuery(''); }}
            placeholder="Find a section" className="h-10 w-full rounded-xl bg-canvas pl-9 pr-8 text-[14px] text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-brand" />
          <kbd className="absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 text-[11px] text-ink-muted md:block">/</kbd>
        </label>
        {!groups.length && <p className="px-3 py-2 text-[13px] text-ink-muted">No section matches "{query}".</p>}
        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.title}>
              <h3 className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{group.title}</h3>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const on = activeTab === item.id;
                  const badge = 'badge' in item ? item.badge : undefined;
                  return (
                    <li key={item.id}>
                      <button type="button" onClick={() => pick(item.id as AdminTab)} aria-current={on ? 'page' : undefined}
                        className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-brand ${on ? 'bg-brand-soft font-semibold text-brand-hover' : 'text-ink hover:bg-canvas'}`}>
                        {on && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-brand" aria-hidden />}
                        <item.icon className={`h-[18px] w-[18px] shrink-0 ${on ? 'text-brand' : 'text-ink-muted'}`} aria-hidden />
                        <span className="flex-1 truncate">{item.label}</span>
                        {!!badge && <span className="min-w-5 rounded-full bg-brand px-1.5 text-center text-[11px] font-bold leading-5 text-white" aria-label={`${badge} pending`}>{badge}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>
    </aside>
  );
};
