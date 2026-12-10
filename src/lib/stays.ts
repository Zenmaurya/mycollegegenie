/**
 * Pure helpers for /stays (no network/env imports so they run in node:test).
 */
export const STAY_REPORT_REASONS = ['Fake listing', 'Wrong price', 'Broker spam', 'Unsafe', 'Other'] as const;

export type PlaceType = 'pg' | 'room' | 'flat';
/** 'roommate' is a student with a place looking for someone to share it. */
export type StayType = PlaceType | 'roommate';
export type Gender = 'girls' | 'boys' | 'coed';
export type Sharing = 'single' | 'double' | 'triple';
export type ListerType = 'owner' | 'student' | 'broker';
export type Badge = 'great' | 'fair' | 'above';

export const TYPE_LABEL: Record<StayType, string> = { pg: 'PG', room: 'Room', flat: 'Flat', roommate: 'Roommate' };
export const PLACE_TYPES: PlaceType[] = ['pg', 'room', 'flat'];
// keep in sync with HABITS in backend/src/utils/stays.js
export const HABITS = ['Non-smoker', 'Vegetarian', 'Early riser', 'Night owl', 'Studious'] as const;
export const stayHeading = (s: { type: StayType; area: string }) => (s.type === 'roommate' ? `Roommate wanted in ${s.area}` : `${TYPE_LABEL[s.type]} in ${s.area}`);
export const GENDER_LABEL: Record<Gender, string> = { girls: 'Girls', boys: 'Boys', coed: 'Co-ed' };
export const SHARING_LABEL: Record<Sharing, string> = { single: 'Single', double: 'Double', triple: 'Triple+' };
export const LISTER_LABEL: Record<ListerType, string> = { owner: 'Owner', student: 'Student', broker: 'Broker' };

export interface Room { sharing: Sharing; rent: number; ac: boolean }
export interface Insight { count: number; low: number | null; median: number | null; high: number | null }
export interface Stay {
  id: string; listerId: string; listerUsername: string | null; listerType: ListerType; type: StayType; title: string; collegeId: string | null; collegeName: string;
  area: string; genderFor: Gender; rooms: Room[]; deposit: number | null; meals: boolean; amenities: string[];
  rules: Record<string, unknown>; photos: string[]; description: string; availableFrom: string; createdAt: string;
  minRent: number | null; badge: Badge | null; isApproved: boolean; isHidden: boolean;
  /** Approximate map pin set by the lister; null when none. */
  lat: number | null; lng: number | null;
  /** ISO timestamp; the admin approve call echoes it so a stay edited after review is not approved by mistake. */
  updatedAt: string;
  /** Detail only. phone is '' unless the API sent it (opted in + logged in). */
  phone: string; phoneVisible: boolean; insight: Insight | null; lister: { displayName: string; listerType: ListerType } | null;
  /** Average of approved reviews (one decimal); null until the first one. */
  rating: number | null; reviewCount: number;
}

export const cheapestRoom = (rooms: Room[]): Room | null => rooms.reduce<Room | null>((a, r) => (!a || r.rent < a.rent ? r : a), null);

/** Raw snake_case API row to Stay. */
export function mapStay(raw: any): Stay {
  const rooms: Room[] = (Array.isArray(raw.rooms) ? raw.rooms : []).map((r: any) => ({ sharing: r.sharing, rent: Number(r.rent), ac: !!r.ac }));
  return {
    id: raw.id,
    listerId: raw.lister_id || '',
    listerUsername: raw.lister_username ?? null,
    listerType: raw.lister_type,
    type: raw.type,
    title: raw.title || '',
    collegeId: raw.college_id ?? null,
    collegeName: raw.college_name || '',
    area: raw.area || '',
    genderFor: raw.gender_for,
    rooms,
    deposit: raw.deposit == null ? null : Number(raw.deposit),
    meals: Boolean(raw.meals),
    amenities: Array.isArray(raw.amenities) ? raw.amenities : [],
    rules: raw.rules && typeof raw.rules === 'object' ? raw.rules : {},
    photos: Array.isArray(raw.photos) ? raw.photos : [],
    description: raw.description || '',
    availableFrom: raw.available_from ? String(raw.available_from).slice(0, 10) : '',
    createdAt: raw.created_at || '',
    updatedAt: raw.updated_at || '',
    minRent: raw.min_rent == null ? cheapestRoom(rooms)?.rent ?? null : Number(raw.min_rent),
    isApproved: Boolean(raw.is_approved),
    lat: raw.lat == null ? null : Number(raw.lat),
    lng: raw.lng == null ? null : Number(raw.lng),
    isHidden: Boolean(raw.is_hidden),
    badge: raw.badge === 'great' || raw.badge === 'fair' || raw.badge === 'above' ? raw.badge : null,
    phone: raw.phone || '',
    phoneVisible: raw.phone_visible == null ? true : !!raw.phone_visible,
    insight: raw.insight ? { count: Number(raw.insight.count) || 0, low: raw.insight.low ?? null, median: raw.insight.median ?? null, high: raw.insight.high ?? null } : null,
    lister: raw.lister ? { displayName: raw.lister.display_name || '', listerType: raw.lister.lister_type } : null,
    rating: raw.rating == null ? null : Number(raw.rating),
    reviewCount: Number(raw.review_count) || 0,
  };
}

export function badgeLabel(b: Badge | null | undefined): 'Great deal' | 'Fair price' | 'Above average' | null {
  return b === 'great' ? 'Great deal' : b === 'fair' ? 'Fair price' : b === 'above' ? 'Above average' : null;
}

export const formatRent = (n: number): string => `₹${n.toLocaleString('en-IN')}`;

/** null under 5 reports (the API also nulls the numbers then). */
export function insightLine(insight: Insight | null | undefined, placeName: string, sharing: Sharing): string | null {
  if (!insight || insight.count < 5 || insight.low == null || insight.high == null) return null;
  return `Students near ${placeName} pay ${formatRent(insight.low)}–${formatRent(insight.high)} for ${sharing} sharing (${insight.count} reports)`;
}

export const stayStatus = (s: { isApproved: boolean; isHidden: boolean }): 'Hidden' | 'In review' | 'Live' => (s.isHidden ? 'Hidden' : s.isApproved ? 'Live' : 'In review');

export const AMENITIES = ['AC', 'Wi-Fi', 'Meals', 'Laundry', 'Power backup', 'CCTV', 'Warden', 'Attached washroom'] as const;
export const MAX_PHOTOS = 10;

/** The "List your place" form state. Strings stay strings until draftToPayload. */
export interface StayDraft {
  listerType: ListerType | ''; type: StayType | ''; title: string; collegeId: string; collegeName: string; area: string; genderFor: Gender | '';
  rooms: Room[]; deposit: string; meals: boolean; availableFrom: string; amenities: string[];
  curfew: string; guestsAllowed: boolean; nonVeg: boolean; photos: string[]; description: string; phone: string; phoneVisible: boolean; habits: string[]; lat: number | null; lng: number | null;
}

export const emptyDraft = (): StayDraft => ({
  listerType: '', type: '', title: '', collegeId: '', collegeName: '', area: '', genderFor: '', rooms: [], deposit: '', meals: false, availableFrom: '',
  amenities: [], curfew: '', guestsAllowed: true, nonVeg: true, photos: [], description: '', phone: '', phoneVisible: true, habits: [], lat: null, lng: null,
});

const isRent = (n: number) => Number.isInteger(n) && n >= 1000 && n <= 60000;
const PHOTO_URL = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//;

/** One check per wizard step (Preview has none). Mirrors backend validateStay (utils/stays.js). The phone is optional (chat is the main contact path). */
const STEP_CHECKS: ((d: StayDraft) => string | null)[] = [
  (d) => (!['owner', 'student', 'broker'].includes(d.listerType) ? 'Pick who you are'
    : d.type === 'roommate' && d.listerType !== 'student' ? 'Only a student living there can post for a roommate' : null),
  (d) => (!(d.type in TYPE_LABEL) ? 'Pick the type of place'
    : d.title.trim().length < 5 || d.title.trim().length > 120 ? 'Title must be 5-120 characters'
    : d.area.trim().length < 2 || d.area.trim().length > 120 ? 'Area must be 2-120 characters'
    : !['girls', 'boys', 'coed'].includes(d.genderFor) ? 'Pick who it is for' : null),
  (d) => {
    if (d.rooms.length < 1 || d.rooms.length > 4) return 'Add 1-4 room options';
    if (d.type === 'roommate' && (d.rooms.length !== 1 || d.rooms[0].sharing === 'single')) return 'Pick one shared room: double or triple';
    if (!d.rooms.every((r) => ['single', 'double', 'triple'].includes(r.sharing) && isRent(r.rent))) return 'Rent must be a whole number between 1000 and 60000';
    if (d.deposit.trim() && !(/^\d+$/.test(d.deposit.trim()) && Number(d.deposit) <= 500000)) return 'Invalid deposit';
    return d.availableFrom && Number.isNaN(Date.parse(d.availableFrom)) ? 'Invalid available date' : null;
  },
  (d) => (d.description.trim().length > 2000 ? 'Description too long (max 2000)'
    : d.type === 'roommate' && d.description.trim().length < 10 ? 'Tell a bit about yourself (10 characters or more)' : null),
  (d) => (d.photos.length < (d.type === 'roommate' ? 0 : 3) || d.photos.length > MAX_PHOTOS ? 'Add 3-10 photos' : d.photos.every((p) => PHOTO_URL.test(p)) ? null : 'Invalid photo URL'),
  (d) => (!d.phone || /^[6-9]\d{9}$/.test(d.phone) ? null : 'Enter a valid 10-digit mobile number'),
];

export const WIZARD_STEPS = ['Who are you', 'Place', 'Rooms & rent', 'Amenities & rules', 'Photos', 'Contact', 'Preview & publish'] as const;
export const stepProblem = (d: StayDraft, step: number): string | null => STEP_CHECKS[step]?.(d) ?? null;
export function stayProblem(d: StayDraft): string | null {
  for (let i = 0; i < STEP_CHECKS.length; i++) { const p = stepProblem(d, i); if (p) return p; }
  return null;
}

/** Snake_case body for POST/PATCH /api/stays. Phone is optional; phone_visible only counts when a phone is given. */
export function draftToPayload(d: StayDraft) {
  return {
    type: d.type, lister_type: d.listerType, title: d.title.trim(), area: d.area.trim(), gender_for: d.genderFor,
    college_id: d.collegeId || null, rooms: d.rooms.map((r) => ({ sharing: r.sharing, rent: r.rent, ac: r.ac })),
    deposit: d.deposit.trim() ? Number(d.deposit) : null, meals: d.meals, amenities: d.amenities,
    rules: d.type === 'roommate' ? { habits: d.habits }
      : { ...(d.curfew ? { curfew: d.curfew } : {}), guests_allowed: d.guestsAllowed, non_veg: d.nonVeg },
    photos: d.photos, description: d.description.trim() || null, phone: d.phone || null, phone_visible: !!d.phone && d.phoneVisible, available_from: d.availableFrom || null,
    // roommate posts never carry a pin (the API drops it too)
    lat: d.type === 'roommate' ? null : d.lat, lng: d.type === 'roommate' ? null : d.lng,
  };
}

export const stayToDraft = (s: Stay): StayDraft => ({
  listerType: s.listerType, type: s.type, title: s.title, collegeId: s.collegeId ?? '', collegeName: s.collegeName, area: s.area, genderFor: s.genderFor,
  rooms: s.rooms, deposit: s.deposit == null ? '' : String(s.deposit), meals: s.meals, availableFrom: s.availableFrom, amenities: s.amenities,
  curfew: typeof s.rules.curfew === 'string' ? s.rules.curfew : '', guestsAllowed: s.rules.guests_allowed !== false, nonVeg: s.rules.non_veg !== false,
  photos: s.photos, description: s.description, phone: s.phone, phoneVisible: s.phoneVisible, habits: Array.isArray(s.rules.habits) ? (s.rules.habits as string[]) : [], lat: s.lat, lng: s.lng,
});

// ---- Reviews (keep in sync with REVIEW_CATEGORIES and REVIEW_TAGS in backend src/utils/stays.js) ----
export const REVIEW_CATEGORIES = ['cleanliness', 'food', 'safety', 'owner', 'value', 'location'] as const;
export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number];
export const REVIEW_CATEGORY_LABEL: Record<ReviewCategory, string> = { cleanliness: 'Cleanliness', food: 'Food', safety: 'Safety', owner: 'Owner', value: 'Value for money', location: 'Location' };
export const REVIEW_TAGS = ['Great food', 'Clean rooms', 'Safe area', 'Helpful owner', 'Good Wi-Fi', 'Near metro', 'Quiet for study', 'Strict curfew', 'Water issues', 'Noisy', 'Poor food', 'Hidden charges'] as const;
export const REVIEW_MIN_CHARS = 30;

export interface Review {
  id: string; overall: number; ratings: Partial<Record<ReviewCategory, number>>; tags: string[];
  stayStatus: 'current' | 'past'; stayYear: number; body: string; photos: string[];
  isApproved: boolean; createdAt: string; updatedAt: string;
  author: { displayName: string; username: string | null; photoUrl: string | null };
  /** Admin list only. */
  stayId: string; stayTitle: string;
}
export interface ReviewSummary { count: number; overall: number | null; categories: Partial<Record<ReviewCategory, number>>; tags: { tag: string; count: number }[] }
export interface ReviewInput { overall: number; ratings: Partial<Record<ReviewCategory, number>>; tags: string[]; stay_status: 'current' | 'past'; stay_year: number; body: string; photos: string[] }

export function mapReview(raw: any): Review {
  const a = raw.author || {};
  return {
    id: raw.id, overall: Number(raw.overall) || 0, ratings: raw.ratings && typeof raw.ratings === 'object' ? raw.ratings : {},
    tags: Array.isArray(raw.tags) ? raw.tags : [], stayStatus: raw.stay_status === 'current' ? 'current' : 'past', stayYear: Number(raw.stay_year) || 0,
    body: raw.body || '', photos: Array.isArray(raw.photos) ? raw.photos : [], isApproved: !!raw.is_approved,
    createdAt: raw.created_at || '', updatedAt: raw.updated_at || '',
    author: { displayName: a.display_name || 'A student', username: a.username ?? null, photoUrl: a.photo_url ?? null },
    stayId: raw.stay_id || '', stayTitle: raw.stay_title || '',
  };
}

/** Review back to the form's input shape, for editing. */
export const reviewToInput = (r: Review): ReviewInput => ({ overall: r.overall, ratings: r.ratings, tags: r.tags, stay_status: r.stayStatus, stay_year: r.stayYear, body: r.body, photos: r.photos });

/** "4.6" style, or null with no reviews. */
export const ratingText = (n: number | null | undefined) => (n == null ? null : n.toFixed(1));
