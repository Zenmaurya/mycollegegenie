import { Fragment, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { AlertCircle, ArrowLeft, BadgeCheck, Briefcase, GraduationCap, Handshake, ShieldCheck, type LucideIcon } from '../../components/icons';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuth } from '../../context/AuthContext';
import { emptyJobDraft, EXPIRY_DAYS, jobDraftToPayload, jobProblem, MODE_LABEL, type JobDraft, type JobKind, type WorkMode } from '../../lib/jobs';
import { JobsService } from '../../services/jobsService';
import { JobCard } from '../../components/jobs/JobCard';
import { Chip } from '../../components/ui/Chip';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';

const inputCls = 'mt-1.5 min-h-11 w-full rounded-sm border border-line bg-surface px-3 py-2 text-[16px] text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-brand sm:text-[15px]';
const card = 'space-y-4 rounded-card bg-surface p-4 shadow-card sm:p-5';
const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
const DESC_MAX = 4000;

const KINDS: { k: JobKind; label: string; hint: string; Icon: LucideIcon }[] = [
  { k: 'internship', label: 'Internship', hint: 'Short-term, paid or unpaid', Icon: GraduationCap },
  { k: 'job', label: 'Job', hint: 'Full-time or part-time role', Icon: Briefcase },
  { k: 'referral', label: 'I can refer', hint: 'Refer students at your company', Icon: Handshake },
];

// which input to focus for each jobProblem message
const FIELD_FOR: [string, string][] = [['title', 'jn-title'], ['company', 'jn-company'], ['Describe', 'jn-desc'], ['slots', 'jn-slots'], ['link', 'jn-url']];

function Field({ id, label, hint, optional, children }: { id: string; label: string; hint?: ReactNode; optional?: boolean; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-[14px] font-semibold text-ink">{label}{optional && <span className="ml-1 font-normal text-ink-muted">(optional)</span>}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-1 text-[12px] text-ink-muted">{hint}</p>}
    </div>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className={card} aria-labelledby={`jn-s${n}`}>
      <h2 id={`jn-s${n}`} className="flex items-center gap-2 text-[17px] font-bold text-ink">
        <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-soft text-[13px] font-bold text-brand-hover">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function ChipGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[14px] font-semibold text-ink">{legend}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function WorkEmailCard({ domain, pending }: { domain: string | null; pending: string | null }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(!!pending);
  const send = useMutation({ mutationFn: () => JobsService.sendCode(email.trim()), onSuccess: () => { setSent(true); toast.success('Code sent. Check your work inbox.'); }, onError: (e) => toast.error(errMsg(e)) });
  const verify = useMutation({ mutationFn: () => JobsService.verifyCode(code.trim()), onSuccess: () => { toast.success('Work email verified'); void qc.invalidateQueries({ queryKey: ['jobs-me'] }); }, onError: (e) => toast.error(errMsg(e)) });
  if (domain) return <p className="flex items-center gap-2 rounded-card bg-success/10 p-3 text-[15px] font-semibold text-[#0B6E3E]"><BadgeCheck className="h-5 w-5 shrink-0" aria-hidden /> Verified @{domain}. Your posts go live at once.</p>;
  return (
    <section className={card} aria-labelledby="we-h">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-success/10 text-success"><ShieldCheck className="h-5 w-5" /></span>
        <div className="space-y-1">
          <h2 id="we-h" className="text-[17px] font-bold text-ink">Verify your work email</h2>
          <p className="text-[13px] text-ink-muted">Use your company or college email (not Gmail). Verified posts go live at once and get a badge. Without it, an admin checks your post first. Referrals need it.</p>
        </div>
      </div>
      <form className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); if (email.trim()) send.mutate(); }}>
        <label htmlFor="we-email" className="sr-only">Work email</label>
        <input id="we-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className={cn(inputCls, 'sm:flex-1')} />
        <Button type="submit" variant="secondary" className="min-h-11" loading={send.isPending}>{sent ? 'Resend code' : 'Send code'}</Button>
      </form>
      {sent && (
        <form className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); if (code.trim()) verify.mutate(); }}>
          <label htmlFor="we-code" className="sr-only">6-digit code</label>
          <input id="we-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="6-digit code" className={cn(inputCls, 'tracking-[0.3em] sm:flex-1')} />
          <Button type="submit" className="min-h-11" loading={verify.isPending}>Verify</Button>
        </form>
      )}
    </section>
  );
}

export function JobNewPage() {
  const { user, isAuthLoading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [d, setD] = useState<JobDraft>(emptyJobDraft());
  const [tried, setTried] = useState(false);
  const me = useQuery({ queryKey: ['jobs-me'], queryFn: JobsService.me, enabled: !!user });
  const domain = me.data?.workEmail?.domain ?? null;
  const upd = (p: Partial<JobDraft>) => setD((x) => ({ ...x, ...p }));
  const create = useMutation({
    mutationFn: () => JobsService.create(jobDraftToPayload(d)),
    onSuccess: (r) => { toast.success(r.live ? 'Your post is live' : 'Sent for review. It goes live once an admin approves it.'); void qc.invalidateQueries({ queryKey: ['jobs'] }); void qc.invalidateQueries({ queryKey: ['jobs-mine'] }); navigate(`/jobs/${r.id}`); },
    onError: (e) => toast.error(errMsg(e)),
  });

  if (isAuthLoading) return <div className="mx-auto max-w-5xl p-4"><Skeleton className="h-40 w-full" /></div>;
  if (!user) return <Navigate to="/login" state={{ from: { pathname: '/jobs/new' } }} replace />;

  const referral = d.kind === 'referral';
  const problem = referral && !domain ? 'Verify your work email to offer referrals' : jobProblem(d);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem) {
      const id = FIELD_FOR.find(([k]) => problem.includes(k))?.[1] ?? 'we-email';
      document.getElementById(id)?.focus();
      return;
    }
    if (!create.isPending) create.mutate();
  };

  const now = new Date();
  const preview = {
    kind: d.kind, title: d.title, company: d.company, location: d.location, mode: d.mode, paid: referral || d.paid, pay: d.pay.trim() || null,
    description: d.description, applyMode: d.applyMode, slots: Number(d.slots) || 0, slotsUsed: 0, verifiedDomain: domain,
    expiresAt: new Date(now.getTime() + d.expiresInDays * 86_400_000).toISOString(), createdAt: now.toISOString(),
  };
  const descLen = d.description.trim().length;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-3 py-3 pb-24 sm:px-4 sm:py-4">
      <Helmet><title>Post an opportunity | MyCollegeGenie</title></Helmet>
      <div className="space-y-1">
        <Link to="/jobs" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-[14px] font-semibold text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"><ArrowLeft className="h-4 w-4" aria-hidden /> Jobs</Link>
        <h1 className="text-[24px] font-bold leading-tight text-ink sm:text-[28px]">Post an opportunity</h1>
        <p className="text-[14px] text-ink-muted">Fill in four short sections and check the preview before you publish.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
        <div className="space-y-4">
          {me.isPending ? <Skeleton className="h-24 w-full rounded-card" /> : <WorkEmailCard domain={domain} pending={me.data?.pendingEmail ?? null} />}

          <form id="job-form" onSubmit={submit} className="space-y-4" noValidate>
            <Section n={1} title="What are you posting?">
              <div role="radiogroup" aria-label="Type of post" className="grid grid-cols-3 gap-2">
                {KINDS.map(({ k, label, hint, Icon }) => {
                  const on = d.kind === k;
                  return (
                    <button key={k} type="button" role="radio" aria-checked={on} onClick={() => upd({ kind: k })}
                      className={cn('flex min-h-11 flex-col items-center gap-1 rounded-card border-2 p-3 text-center focus-visible:outline-2 focus-visible:outline-brand sm:items-start sm:text-left',
                        on ? 'border-ink bg-surface' : 'border-line hover:border-ink-muted')}>
                      <Icon className={cn('h-6 w-6', on ? 'text-brand' : 'text-ink-muted')} aria-hidden />
                      <span className="text-[14px] font-bold text-ink">{label}</span>
                      <span className="hidden text-[12px] text-ink-muted sm:block">{hint}</span>
                    </button>
                  );
                })}
              </div>
              {referral && <p className="rounded-sm bg-canvas p-3 text-[13px] text-ink-muted">Students send you a request with their resume. You accept or decline each one. Accepting opens a chat.</p>}
            </Section>

            <Section n={2} title="Basics">
              <Field id="jn-title" label={referral ? 'Roles or teams you can refer for' : 'Role title'}>
                <input id="jn-title" value={d.title} onChange={(e) => upd({ title: e.target.value })} maxLength={120} placeholder={referral ? 'e.g. SDE and analyst roles' : 'e.g. Marketing Intern'} className={inputCls} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="jn-company" label="Company or organisation">
                  <input id="jn-company" value={d.company} onChange={(e) => upd({ company: e.target.value })} maxLength={80} autoComplete="organization" placeholder="e.g. Zomato" className={inputCls} />
                </Field>
                <Field id="jn-loc" label="City" optional>
                  <input id="jn-loc" value={d.location} onChange={(e) => upd({ location: e.target.value })} maxLength={80} autoComplete="address-level2" placeholder="e.g. Delhi" className={inputCls} />
                </Field>
              </div>
              <ChipGroup legend="Work mode">
                {(Object.keys(MODE_LABEL) as WorkMode[]).map((m) => <Fragment key={m}><Chip selected={d.mode === m} onToggle={() => upd({ mode: m })}>{MODE_LABEL[m]}</Chip></Fragment>)}
              </ChipGroup>
            </Section>

            <Section n={3} title={referral ? 'Referral slots' : 'Pay and applying'}>
              {referral ? (
                <Field id="jn-slots" label="How many referrals can you give?" hint="Between 1 and 50.">
                  <input id="jn-slots" type="number" inputMode="numeric" min={1} max={50} value={d.slots} onChange={(e) => upd({ slots: e.target.value })} className={cn(inputCls, 'sm:w-40')} />
                </Field>
              ) : (
                <>
                  <ChipGroup legend="Pay">
                    <Chip selected={d.paid} onToggle={() => upd({ paid: true })}>Paid</Chip>
                    <Chip selected={!d.paid} onToggle={() => upd({ paid: false })}>Unpaid</Chip>
                  </ChipGroup>
                  {d.paid && (
                    <Field id="jn-pay" label="Stipend or salary" optional hint="A clear amount helps students decide.">
                      <input id="jn-pay" value={d.pay} onChange={(e) => upd({ pay: e.target.value })} maxLength={60} placeholder="e.g. ₹15,000 / month" className={inputCls} />
                    </Field>
                  )}
                  <ChipGroup legend="How do students apply?">
                    <Chip selected={d.applyMode === 'mcg'} onToggle={() => upd({ applyMode: 'mcg' })}>On MCG (easy apply)</Chip>
                    <Chip selected={d.applyMode === 'link'} onToggle={() => upd({ applyMode: 'link' })}>Company site link</Chip>
                  </ChipGroup>
                  {d.applyMode === 'link' && (
                    <Field id="jn-url" label="Application link">
                      <input id="jn-url" type="url" inputMode="url" value={d.applyUrl} onChange={(e) => upd({ applyUrl: e.target.value })} maxLength={500} placeholder="https://" className={inputCls} />
                    </Field>
                  )}
                </>
              )}
            </Section>

            <Section n={4} title="Details">
              <Field id="jn-desc" label="About the role"
                hint={<span className="flex justify-between gap-3"><span>Skills, duration, eligibility. Never ask students for money.</span><span className={cn('shrink-0 tabular-nums', descLen > 0 && descLen < 20 && 'text-warning')}>{d.description.length}/{DESC_MAX}</span></span>}>
                <textarea id="jn-desc" rows={6} value={d.description} onChange={(e) => upd({ description: e.target.value })} maxLength={DESC_MAX} aria-describedby="jn-desc-hint"
                  placeholder={'What will they work on?\nWho can apply (year, course, skills)?\nDuration and timings'} className={cn(inputCls, 'resize-y leading-relaxed')} />
              </Field>
              <ChipGroup legend="Close the post after">
                {EXPIRY_DAYS.map((n) => <Fragment key={n}><Chip selected={d.expiresInDays === n} onToggle={() => upd({ expiresInDays: n })}>{`${n} days`}</Chip></Fragment>)}
              </ChipGroup>
            </Section>
          </form>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-20" aria-label="Preview and publish">
          <p className="text-[13px] font-semibold uppercase tracking-wide text-ink-muted">Preview</p>
          <JobCard job={preview} now={now} />
          <div className={cn(card, 'space-y-3')}>
            {tried && problem && (
              <p role="alert" className="flex items-start gap-2 rounded-sm bg-warning/15 p-3 text-[13px] font-semibold text-ink">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />{problem}
              </p>
            )}
            <Button type="submit" form="job-form" className="w-full" loading={create.isPending}>{domain ? 'Publish now' : 'Send for review'}</Button>
            <p className="text-center text-[12px] text-ink-muted">{domain ? 'Goes live right away with a verified badge.' : 'An admin checks it before it goes live.'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
