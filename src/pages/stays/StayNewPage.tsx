import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { Briefcase, Building2, CircleCheck, DoorOpen, GraduationCap, House, Images, KeyRound, Users, X, type LucideIcon } from '../../components/icons';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { compressImage, isSupportedImageType } from '../../lib/compressImage';
import {
  AMENITIES, HABITS, draftToPayload, emptyDraft, GENDER_LABEL, LISTER_LABEL, mapStay, MAX_PHOTOS, SHARING_LABEL, stayProblem, stayToDraft, stepProblem, TYPE_LABEL, WIZARD_STEPS,
  type Gender, type ListerType, type Sharing, type StayDraft, type StayType,
} from '../../lib/stays';
import { StaysService } from '../../services/staysService';
import { StayCard } from '../../components/stays/StayCard';
import { LocationPicker } from '../../components/stays/LocationPicker';
import { CollegePicker, type CollegeValue } from '../../components/onboarding/CollegePicker';
import { Chip } from '../../components/ui/Chip';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';

const OLD_DRAFT_KEY = 'mcg-stay-draft'; // shared across users: removed on load
// roommate posts keep their own draft so they never overwrite a half-written place listing
const draftKey = (userId: string, mate = false) => `mcg-stay-draft:${userId}${mate ? ':roommate' : ''}`;
const inputCls = 'mt-1 min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand';
const LAST = WIZARD_STEPS.length - 1;

const loadDraft = (userId: string, mate: boolean): StayDraft => {
  try { localStorage.removeItem(OLD_DRAFT_KEY); } catch { /* ignore */ }
  try { return { ...emptyDraft(), ...JSON.parse(localStorage.getItem(draftKey(userId, mate)) || '{}'), phone: '' }; } catch { return emptyDraft(); }
};

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1 text-[13px] font-semibold text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

const LISTER_ICON: Record<ListerType, LucideIcon> = { student: GraduationCap, owner: KeyRound, broker: Briefcase };
const LISTER_HINT: Record<ListerType, string> = { student: 'I live there or just moved out', owner: 'It is my house or PG', broker: 'I find tenants for owners' };
const TYPE_ICON: Record<StayType, LucideIcon> = { pg: Building2, room: DoorOpen, flat: House, roommate: Users };
const TYPE_HINT: Record<StayType, string> = { pg: 'Beds with meals and a warden', room: 'A room in a family home', flat: 'A whole flat to share', roommate: 'I have a room and need a flatmate' };
// Airbnb-style: each step asks one plain question
const STEP_TITLE = (mate: boolean) => [
  'Who is listing?',
  mate ? 'Where is your room?' : 'Which of these best describes your place?',
  mate ? 'What will your roommate pay?' : 'Rooms and rent',
  mate ? 'Tell people about you' : 'What does your place offer?',
  mate ? 'Add some photos of the room' : 'Add some photos of your place',
  'How should students reach you?',
  'Check it and publish',
];

/** Big selectable card with an icon, like Airbnb's "describe your place" step. */
function Tile({ icon: Icon, label, hint, selected, onSelect }: { icon: LucideIcon; label: string; hint: string; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onSelect}
      className={`flex min-h-24 w-full flex-col items-start gap-2 rounded-card border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-brand active:scale-[.98] motion-reduce:transform-none ${selected ? 'border-ink bg-canvas shadow-[0_0_0_1px_var(--color-ink)]' : 'border-line bg-surface hover:border-ink'}`}>
      <Icon className="h-8 w-8 text-ink" strokeWidth={1.5} aria-hidden />
      <span><span className="block text-[16px] font-semibold text-ink">{label}</span><span className="block text-[13px] text-ink-muted">{hint}</span></span>
    </button>
  );
}

function Wizard({ initial, editId }: { initial: StayDraft; editId?: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const key = draftKey(user?.id ?? '', !editId && initial.type === 'roommate');
  const [d, setD] = useState<StayDraft>(initial);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [done, setDone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<StayDraft>) => setD((s) => ({ ...s, ...p }));

  useEffect(() => {
    if (editId || done) return;
    try { localStorage.setItem(key, JSON.stringify({ ...d, phone: '' })); } catch { /* storage unavailable: draft just isn't kept */ } // never keep the phone
  }, [d, editId, done, key]);

  const problem = stepProblem(d, step);
  const mate = d.type === 'roommate';
  const heading = editId ? (mate ? 'Edit your post' : 'Edit your place') : mate ? 'Find a roommate' : 'List your place';
  // a roommate post is always by a student and offers one shared room
  const setType = (t: StayType) => set(t === 'roommate' ? { type: t, listerType: 'student', rooms: d.rooms.filter((r) => r.sharing !== 'single').slice(0, 1) } : { type: t });
  const toggleHabit = (h: string) => set({ habits: d.habits.includes(h) ? d.habits.filter((x) => x !== h) : [...d.habits, h] });
  const setRoom = (sharing: Sharing, patch: { rent?: number; ac?: boolean } | null) =>
    set({ rooms: patch === null ? d.rooms.filter((r) => r.sharing !== sharing) : mate && !d.rooms.some((r) => r.sharing === sharing) ? [{ sharing, rent: 0, ac: false, ...patch }] : d.rooms.some((r) => r.sharing === sharing) ? d.rooms.map((r) => (r.sharing === sharing ? { ...r, ...patch } : r)) : [...d.rooms, { sharing, rent: 0, ac: false, ...patch }] });
  const toggleAmenity = (a: string) => set({ amenities: d.amenities.includes(a) ? d.amenities.filter((x) => x !== a) : [...d.amenities, a] });

  const addPhotos = async (files: FileList | null) => {
    const picked = Array.from(files ?? []).filter((f) => isSupportedImageType(f.type)).slice(0, MAX_PHOTOS - d.photos.length);
    if (fileRef.current) fileRef.current.value = '';
    if (!picked.length) return;
    setUploading(true);
    const urls: string[] = [];
    try {
      for (const f of picked) urls.push(await StaysService.uploadImage(await compressImage(f)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Photo upload failed. Please try again.');
    } finally {
      if (urls.length) setD((s) => ({ ...s, photos: [...s.photos, ...urls].slice(0, MAX_PHOTOS) }));
      setUploading(false);
    }
  };

  const publish = async () => {
    const p = stayProblem(d);
    if (p) return toast.error(p);
    setBusy(true);
    try {
      if (editId) await StaysService.update(editId, draftToPayload(d)); else await StaysService.create(draftToPayload(d));
      try { localStorage.removeItem(key); } catch { /* ignore */ }
      void qc.invalidateQueries({ queryKey: ['stay'] });
      void qc.invalidateQueries({ queryKey: ['stays'] });
      void qc.invalidateQueries({ queryKey: ['my-stays'] });
      setDone(true);
    } catch (err) {
      toast.error((err as { status?: number }).status === 429 ? 'Daily limit reached. Try again tomorrow.' : err instanceof Error ? err.message : "Couldn't save your listing. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-16 text-center">
        <CircleCheck className="h-14 w-14 text-brand" strokeWidth={1.5} aria-hidden />
        <h1 className="text-[26px] font-semibold text-ink">{mate ? 'Your post is in' : 'Your place is in'}</h1>
        <p className="text-[15px] text-ink-muted">We give every listing a quick check. Students can see it once it is approved.</p>
        <Button size="lg" className="w-full" onClick={() => navigate('/settings?tab=uploads')}>See my listings</Button>
        <Link to="/stays" className="min-h-11 text-[15px] font-semibold text-ink underline underline-offset-2">Browse stays</Link>
      </div>
    );
  }

  const body: ReactNode[] = [
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="I am listing as">
        {(Object.keys(LISTER_LABEL) as ListerType[]).map((t) => <Fragment key={t}><Tile icon={LISTER_ICON[t]} label={t === 'student' ? 'A student' : `The ${LISTER_LABEL[t].toLowerCase()}`} hint={LISTER_HINT[t]} selected={d.listerType === t} onSelect={() => set({ listerType: t })} /></Fragment>)}
      </div>
      {d.listerType === 'broker' && <p className="text-[14px] text-ink-muted">Brokers are allowed, and your listing will carry a Broker badge.</p>}
    </div>,

    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Type">
        {(Object.keys(TYPE_LABEL) as StayType[]).map((t) => <Fragment key={t}><Tile icon={TYPE_ICON[t]} label={TYPE_LABEL[t]} hint={TYPE_HINT[t]} selected={d.type === t} onSelect={() => setType(t)} /></Fragment>)}
      </div>
      <div>
        <label htmlFor="stay-title" className="block text-[13px] font-semibold text-ink">Title</label>
        <input id="stay-title" value={d.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Sunny PG for girls near Hansraj" className={inputCls} />
      </div>
      <div>
        <CollegePicker value={d.collegeId ? { id: d.collegeId, name: d.collegeName, short_name: '', campus: '' } : null}
          onChange={(v: CollegeValue) => set(v && 'id' in v ? { collegeId: v.id, collegeName: v.name } : { collegeId: '', collegeName: '' })} />
        <p className="mt-1 text-[13px] text-ink-muted">Optional. Pick the college this place is near.</p>
      </div>
      <div>
        <label htmlFor="stay-area" className="block text-[13px] font-semibold text-ink">Area or locality</label>
        <input id="stay-area" value={d.area} maxLength={120} onChange={(e) => set({ area: e.target.value })} placeholder="e.g. Kamla Nagar" className={inputCls} />
        <p className="mt-1 text-[13px] text-ink-muted">Area only. Please don't enter an exact address.</p>
      </div>
      {!mate && <LocationPicker area={d.area} lat={d.lat} lng={d.lng} onChange={(lat, lng) => set({ lat, lng })} />}
      <Group label="For">{(Object.keys(GENDER_LABEL) as Gender[]).map((g) => <Fragment key={g}><Chip selected={d.genderFor === g} onToggle={() => set({ genderFor: g })}>{GENDER_LABEL[g]}</Chip></Fragment>)}</Group>
    </div>,

    <div className="space-y-4">
      {(Object.keys(SHARING_LABEL) as Sharing[]).filter((s) => !mate || s !== 'single').map((s) => {
        const room = d.rooms.find((r) => r.sharing === s);
        return (
          <div key={s} className="space-y-2 rounded-card bg-surface p-3 shadow-card">
            <Chip selected={!!room} onToggle={() => setRoom(s, room ? null : {})}>{SHARING_LABEL[s]} sharing</Chip>
            {room && (
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-40 flex-1">
                  <label htmlFor={`rent-${s}`} className="block text-[13px] font-semibold text-ink">{mate ? "Roommate's share per month" : 'Monthly rent'} (₹1,000–₹60,000)</label>
                  <input id={`rent-${s}`} type="number" inputMode="numeric" min={1000} max={60000} step={1} value={room.rent || ''} onChange={(e) => setRoom(s, { rent: Number(e.target.value) })} className={inputCls} />
                </div>
                <Chip selected={room.ac} onToggle={() => setRoom(s, { ac: !room.ac })}>AC</Chip>
              </div>
            )}
          </div>
        );
      })}
      <div>
        <label htmlFor="stay-deposit" className="block text-[13px] font-semibold text-ink">Deposit (₹, optional)</label>
        <input id="stay-deposit" type="number" inputMode="numeric" min={0} max={500000} value={d.deposit} onChange={(e) => set({ deposit: e.target.value })} className={inputCls} />
      </div>
      <Group label="Meals included?"><Chip selected={d.meals} onToggle={() => set({ meals: true })}>Yes</Chip><Chip selected={!d.meals} onToggle={() => set({ meals: false })}>No</Chip></Group>
      <div>
        <label htmlFor="stay-from" className="block text-[13px] font-semibold text-ink">Available from (optional)</label>
        <input id="stay-from" type="date" value={d.availableFrom} onChange={(e) => set({ availableFrom: e.target.value })} className={inputCls} />
      </div>
    </div>,

    <div className="space-y-4">
      {mate && <Group label="Your habits">{HABITS.map((h) => <Fragment key={h}><Chip selected={d.habits.includes(h)} onToggle={() => toggleHabit(h)}>{h}</Chip></Fragment>)}</Group>}
      <Group label="Amenities">{AMENITIES.map((a) => <Fragment key={a}><Chip selected={d.amenities.includes(a)} onToggle={() => toggleAmenity(a)}>{a}</Chip></Fragment>)}</Group>
      {!mate && <>
      <div>
        <label htmlFor="stay-curfew" className="block text-[13px] font-semibold text-ink">Curfew (optional)</label>
        <input id="stay-curfew" type="time" value={d.curfew} onChange={(e) => set({ curfew: e.target.value })} className={inputCls} />
      </div>
      <Group label="Guests allowed?"><Chip selected={d.guestsAllowed} onToggle={() => set({ guestsAllowed: true })}>Yes</Chip><Chip selected={!d.guestsAllowed} onToggle={() => set({ guestsAllowed: false })}>No</Chip></Group>
      <Group label="Non-veg allowed?"><Chip selected={d.nonVeg} onToggle={() => set({ nonVeg: true })}>Yes</Chip><Chip selected={!d.nonVeg} onToggle={() => set({ nonVeg: false })}>No</Chip></Group>
      </>}
      <div>
        <label htmlFor="stay-desc" className="block text-[13px] font-semibold text-ink">{mate ? 'About you and the room' : 'About the place (optional)'}</label>
        <textarea id="stay-desc" rows={4} maxLength={2000} value={d.description} onChange={(e) => set({ description: e.target.value })} className={`${inputCls} py-2`} />
      </div>
    </div>,

    <div className="space-y-4">
      <p className="text-[15px] text-ink-muted">{mate ? `Photos of the room are optional, up to ${MAX_PHOTOS}.` : `You need 3 to ${MAX_PHOTOS} photos. Bright, tidy rooms get more messages.`} {d.photos.length} added.</p>
      {d.photos.length < MAX_PHOTOS && (
        <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!uploading) void addPhotos(e.dataTransfer.files); }}
          className="flex flex-col items-center gap-3 rounded-card border border-dashed border-ink-muted px-6 py-10 text-center">
          <Images className="h-12 w-12 text-ink" strokeWidth={1.25} aria-hidden />
          <p className="text-[18px] font-semibold text-ink">Drag your photos here</p>
          <p className="text-[14px] text-ink-muted">JPG, PNG or WebP</p>
          <Button variant="secondary" loading={uploading} onClick={() => fileRef.current?.click()}>Add photos</Button>
        </div>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {d.photos.map((p, i) => (
          <li key={p} className={`relative overflow-hidden rounded-card bg-canvas ${i === 0 ? 'col-span-2 aspect-[3/2] sm:col-span-3' : 'aspect-square'}`}>
            <img src={p} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute left-3 top-3 rounded-sm px-2.5 py-1 text-[13px] font-semibold shadow-card" style={{ background: '#fff', color: '#222' }}>Cover photo</span>}
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => set({ photos: d.photos.filter((x) => x !== p) })}
              className="absolute right-2 top-2 inline-flex h-11 w-11 items-center justify-center rounded-full shadow-card focus-visible:outline-2 focus-visible:outline-brand" style={{ background: 'rgba(255,255,255,.92)', color: '#222' }}><X className="h-5 w-5" aria-hidden /></button>
          </li>
        ))}
      </ul>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => void addPhotos(e.target.files)} />
    </div>,

    <div className="space-y-3">
      <div>
        <label htmlFor="stay-phone" className="block text-[13px] font-semibold text-ink">Mobile number (optional)</label>
        <input id="stay-phone" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" value={d.phone} onChange={(e) => set({ phone: e.target.value.replace(/\D/g, '') })} className={inputCls} />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-[15px] text-ink">
        <input type="checkbox" checked={d.phoneVisible} disabled={!d.phone} onChange={(e) => set({ phoneVisible: e.target.checked })} className="h-5 w-5 accent-brand" />
        Show my number to logged-in students
      </label>
      <p className="text-[13px] text-ink-muted">Students can always message you in the app. If you add a number and tick the box, it shows only to logged-in students on your listing page, never in search results.</p>
    </div>,

    <div className="space-y-4">
      <div className="pointer-events-none max-w-sm" aria-label="Preview of your listing"><StayCard stay={mapStay({ ...draftToPayload(d), id: 'preview', college_name: d.collegeName })} /></div>
      <p className="text-[15px] text-ink">{editId ? 'Edits go back for a quick check before they show again.' : 'Goes live after a quick check.'}</p>
    </div>,
  ];

  const pct = ((step + 1) / WIZARD_STEPS.length) * 100;
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pb-48 pt-4 md:pb-32">
      <Helmet><title>{`${heading} | MyCollegeGenie`}</title></Helmet>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-semibold text-ink-muted">{heading} · Step {step + 1} of {WIZARD_STEPS.length}</p>
        <Link to={editId ? `/stays/${editId}` : '/stays'} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-[14px] font-semibold text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-brand">{editId ? 'Exit' : 'Save & exit'}</Link>
      </div>
      <h1 className="pb-2 pt-6 text-[26px] font-semibold leading-tight text-ink md:text-[32px]">{STEP_TITLE(mate)[step]}</h1>
      <p className="pb-6 text-[15px] text-ink-muted">{WIZARD_STEPS[step]}</p>
      {body[step]}

      <div className="fixed inset-x-0 bottom-16 z-40 bg-canvas md:bottom-0">
        <div className="h-1.5 bg-line" role="progressbar" aria-valuemin={1} aria-valuemax={WIZARD_STEPS.length} aria-valuenow={step + 1} aria-label="Progress">
          <div className="h-full bg-ink transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
        </div>
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-5 py-3">
          {step > 0
            ? <button type="button" onClick={() => setStep(step - 1)} className="min-h-11 px-1 text-[15px] font-semibold text-ink underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-brand">Back</button>
            : <span />}
          <div className="flex min-w-0 items-center gap-3">
            {problem && step !== LAST && <p role="status" className="hidden truncate text-[13px] text-ink-muted sm:block">{problem}</p>}
            {step < LAST
              ? <Button size="lg" disabled={!!problem || uploading} onClick={() => setStep(step + 1)}>Next</Button>
              : <Button size="lg" loading={busy} onClick={() => void publish()}>{editId ? 'Save changes' : 'Publish'}</Button>}
          </div>
        </div>
        {problem && step !== LAST && <p role="status" className="px-5 pb-3 text-[13px] text-ink-muted sm:hidden">{problem}</p>}
      </div>
    </div>
  );
}

// Same page for /stays/new and /stays/:id/edit. Edit loads the stay first and only its lister may stay.
export function StayNewPage() {
  const { id } = useParams();
  const { user, isAuthLoading } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const q = useQuery({ queryKey: ['stay-edit', id, user?.id], queryFn: () => StaysService.get(id!), enabled: !!id && !!user, retry: false, staleTime: 0, gcTime: 0 });

  if (isAuthLoading) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: { pathname: location.pathname + location.search } }} />;
  if (!id) {
    const mate = params.get('type') === 'roommate';
    const draft = loadDraft(user.id, mate);
    const area = (params.get('area') ?? '').slice(0, 120);
    const initial: StayDraft = mate ? { ...draft, type: 'roommate', listerType: 'student', area: area || draft.area } : draft;
    return <Fragment key={mate ? 'roommate' : 'place'}><Wizard initial={initial} /></Fragment>;
  }
  if (q.isLoading) return <div className="mx-auto max-w-xl space-y-4 p-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-40 w-full" /></div>;
  if (q.isError) return <EmptyState title="Could not load this place" body="It may have been removed." action={<Link to="/stays" className="font-semibold text-brand hover:underline">Browse stays</Link>} />;
  if (q.data!.listerId !== user.id) return <Navigate to={`/stays/${id}`} replace />;
  return <Fragment key={id}><Wizard initial={stayToDraft(q.data!)} editId={id} /></Fragment>;
}
