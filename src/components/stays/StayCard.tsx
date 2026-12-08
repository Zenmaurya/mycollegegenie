import { memo } from 'react';
import { Link } from 'react-router-dom';
import { badgeLabel, cheapestRoom, formatRent, GENDER_LABEL, LISTER_LABEL, SHARING_LABEL, stayHeading, type Stay } from '../../lib/stays';
import { BedDouble, Users } from 'lucide-react';
import { Badge } from '../ui/Badge';

const WEEK = 7 * 24 * 60 * 60 * 1000;

export const StayCard = memo(function StayCard({ stay }: { stay: Stay }) {
  const room = cheapestRoom(stay.rooms);
  const label = badgeLabel(stay.badge);
  const isNew = !!stay.createdAt && Date.now() - new Date(stay.createdAt).getTime() < WEEK;
  const near = [stay.collegeName && `Near ${stay.collegeName}`, GENDER_LABEL[stay.genderFor], room && SHARING_LABEL[room.sharing]].filter(Boolean).join(' · ');
  const mate = stay.type === 'roommate';
  const Icon = mate ? Users : BedDouble;
  return (
    <Link to={`/stays/${stay.id}`} className="group block rounded-card focus-visible:outline-2 focus-visible:outline-brand">
      <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
        {stay.photos[0]
          ? <img src={stay.photos[0]} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none" />
          : <span className="flex h-full w-full items-center justify-center text-ink-muted"><Icon className="h-12 w-12" aria-hidden /></span>}
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {isNew && <Badge tone="brand">New</Badge>}
          {label && <Badge tone={stay.badge === 'above' ? 'neutral' : 'success'}>{label}</Badge>}
        </div>
      </div>
      <div className="space-y-0.5 pt-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-1 text-[15px] font-semibold text-ink">{stayHeading(stay)}</h3>
          <Badge>{LISTER_LABEL[stay.listerType]}</Badge>
        </div>
        <p className="line-clamp-1 text-[13px] text-ink-muted">{near}</p>
        <p className="text-[15px] font-bold text-ink">{stay.minRent != null ? <>{formatRent(stay.minRent)} <span className="text-[13px] font-normal text-ink-muted">{mate ? 'your share / month' : '/ month'}</span></> : 'Ask for rent'}</p>
      </div>
    </Link>
  );
});
