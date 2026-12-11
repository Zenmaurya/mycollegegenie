import { Link } from 'react-router-dom';
import { BadgeCheck, Clock, ExternalLink, MapPin, Users, Wallet, Zap } from 'lucide-react';
import { timeAgo } from '../../lib/feed';
import { expiryLabel, KIND_LABEL, MODE_LABEL, slotsLeft, type Job } from '../../lib/jobs';
import { Badge } from '../ui/Badge';

export const JOB_GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3';
export const jobCardBase = 'relative flex h-full flex-col gap-3 rounded-card bg-surface p-4 shadow-card transition-shadow hover:shadow-float';
// the pseudo-element makes the whole card clickable
export const jobLinkCover = 'after:absolute after:inset-0 after:rounded-card focus-visible:outline-2 focus-visible:outline-brand';

export function Monogram({ name }: { name: string }) {
  return (
    <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-gradient text-[18px] font-bold uppercase text-white">
      {name.trim().charAt(0) || '?'}
    </span>
  );
}

export type JobCardData = Pick<Job, 'kind' | 'title' | 'company' | 'location' | 'mode' | 'paid' | 'pay' | 'description' | 'applyMode' | 'slots' | 'slotsUsed' | 'verifiedDomain' | 'expiresAt' | 'createdAt'>
  & Partial<Pick<Job, 'id' | 'isHidden' | 'isApproved' | 'isClosed' | 'applicantCount' | 'posterName'>>;

/** Listing card. `mine` shows status + applicants; no `id` renders a non-link preview (post form). */
export function JobCard({ job, now, mine }: { job: JobCardData; now: Date; mine?: boolean }) {
  const referral = job.kind === 'referral';
  const left = slotsLeft(job);
  const ribbon = mine ? null : expiryLabel(job.expiresAt, now);
  const state = !mine ? null : job.isHidden ? 'Hidden' : !job.isApproved ? 'In review' : job.isClosed ? 'Closed' : new Date(job.expiresAt) < now ? 'Expired' : 'Live';
  const pay = referral ? null : job.paid ? job.pay || 'Paid' : 'Unpaid';
  const posted = timeAgo(job.createdAt, now);
  const title = job.title.trim() || 'Role title';

  return (
    <article className={jobCardBase}>
      <div className="flex items-start gap-3">
        <Monogram name={job.company} />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[16px] font-bold leading-snug text-ink">
            {job.id ? <Link to={`/jobs/${job.id}`} className={jobLinkCover}>{title}</Link> : title}
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-[13px] text-ink-muted">
            <span className="truncate">{job.company.trim() || 'Company'}</span>
            {job.verifiedDomain && <BadgeCheck className="h-4 w-4 shrink-0 text-success" role="img" aria-label={`Verified @${job.verifiedDomain}`} />}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
        <div className="flex min-w-0 items-center gap-1.5 text-ink-muted">
          <dt className="sr-only">Location</dt>
          <MapPin className="h-4 w-4 shrink-0" aria-hidden />
          <dd className="truncate">{[job.location.trim(), MODE_LABEL[job.mode]].filter(Boolean).join(' · ')}</dd>
        </div>
        <div className="flex min-w-0 items-center gap-1.5">
          <dt className="sr-only">{referral ? 'Referral slots' : 'Pay'}</dt>
          {referral ? <Users className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden /> : <Wallet className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />}
          <dd className={`truncate ${referral || job.paid ? 'font-semibold text-ink' : 'text-ink-muted'}`}>
            {referral ? `${left ?? 0} of ${job.slots ?? 0} slots left` : pay}
          </dd>
        </div>
      </dl>

      {job.description.trim() && <p className="line-clamp-2 text-[13px] leading-relaxed text-ink-muted">{job.description}</p>}

      <div className="flex flex-wrap gap-1">
        <Badge tone="brand">{KIND_LABEL[job.kind]}</Badge>
        {!referral && (job.applyMode === 'mcg'
          ? <Badge tone="success"><Zap className="mr-0.5 h-3 w-3" aria-hidden />Easy apply</Badge>
          : <Badge><ExternalLink className="mr-0.5 h-3 w-3" aria-hidden />Company site</Badge>)}
        {state && <Badge tone={state === 'Live' ? 'success' : 'neutral'}>{state}</Badge>}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-[12px]">
        <span className="min-w-0 truncate text-ink-muted">
          {mine ? `${job.applicantCount ?? 0} ${job.applicantCount === 1 ? 'applicant' : 'applicants'}` : job.posterName ? `By ${job.posterName}` : ''}
        </span>
        {ribbon
          ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 font-semibold text-ink"><Clock className="h-3.5 w-3.5 text-warning" aria-hidden />{ribbon}</span>
          : posted && <span className="inline-flex shrink-0 items-center gap-1 text-ink-muted"><Clock className="h-3.5 w-3.5" aria-hidden />{posted === 'now' ? 'Just now' : `${posted} ago`}</span>}
      </div>
    </article>
  );
}
