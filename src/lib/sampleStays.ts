import { mapReview, mapStay, REVIEW_CATEGORIES, type Review, type ReviewSummary, type Stay } from './stays';
import type { StayFilters } from '../services/staysService';

// Example listings shown, clearly labelled "Sample", while there are few real ones.
// They are not real places: no lister account, no phone, contact is disabled.
// shortcut: hard-coded here; remove (or set SAMPLE_UNTIL to 0) once real listings fill the page.
export const SAMPLE_PREFIX = 'sample-';
/** Samples show only while the real results for a search are fewer than this. */
export const SAMPLE_UNTIL = 4;
export const isSample = (id: string) => id.startsWith(SAMPLE_PREFIX);

const U = (id: string) => `https://images.unsplash.com/photo-${id}?w=1200&q=70&auto=format&fit=crop`;
const BED = ['1505693416388-ac5ce068fe85', '1540518614846-7eded433c457', '1631049307264-da0ec9d70304', '1616594039964-ae9021a400a0', '1595526114035-0d45ed16cfbf', '1598928506311-c55ded91a20c', '1583847268964-b28dc8f51f92', '1560185007-cde436f6a4d0'].map(U);
const LIVING = ['1522708323590-d24dbb6b0267', '1502672260266-1c1ef2d93688', '1560448204-e02f11c3d0e2', '1554995207-c18c203602cb', '1586023492125-27b2c045efd7', '1493809842364-78817add7ffb', '1600210492486-724fe5c67fb0', '1567016432779-094069958ea5', '1617325247661-675ab4b64ae2', '1556020685-ae41abfc9365'].map(U);
const KITCHEN = ['1484154218962-a197022b5858', '1611892440504-42a792e24d32'].map(U);
const BATH = ['1584622650111-993a426fbf0a', '1552321554-5fefe8c9ef14'].map(U);
const OUTSIDE = U('1574362848149-11496d93a7c7');
const pics = (b: number, l: number, k = 0, x = 0, out = false) => [BED[b % 8], LIVING[l % 10], BED[(b + 3) % 8], KITCHEN[k % 2], BATH[x % 2], ...(out ? [OUTSIDE] : [])];
const INSIGHT = { count: 18, low: 6500, median: 8500, high: 12000 };

type Raw = Record<string, unknown> & { name: string; lister_type: string; rooms: { sharing: string; rent: number; ac: boolean }[] };
const raw: Raw[] = [
  { type: 'pg', lister_type: 'owner', name: 'Sunita', title: 'Sunrise Girls PG, 5 min walk to North Campus', area: 'Kamla Nagar', college_name: 'Hindu College', gender_for: 'girls', badge: 'fair',
    rooms: [{ sharing: 'single', rent: 13500, ac: true }, { sharing: 'double', rent: 9500, ac: true }, { sharing: 'triple', rent: 7800, ac: false }], deposit: 10000, meals: 1,
    amenities: ['AC', 'Wi-Fi', 'Meals', 'Laundry', 'Power backup', 'CCTV', 'Warden'], rules: { curfew: '22:30', guests_allowed: false, non_veg: false },
    description: 'Home-cooked breakfast and dinner, RO water on every floor and a quiet study room on the terrace.\n\nThe metro (Vishwavidyalaya) is 10 minutes away on foot. Rooms are cleaned daily.', photos: pics(1, 0, 0, 0, true) },
  { type: 'pg', lister_type: 'student', name: 'Aarav', title: 'Boys PG near Hansraj with great food', area: 'Hudson Lane', college_name: 'Hansraj College', gender_for: 'boys', badge: 'great',
    rooms: [{ sharing: 'double', rent: 8200, ac: false }, { sharing: 'triple', rent: 6900, ac: false }], deposit: 8000, meals: 1, amenities: ['Wi-Fi', 'Meals', 'Laundry', 'Power backup'],
    rules: { curfew: '23:00', guests_allowed: true }, description: 'I have stayed here for two years. Food is genuinely good, the owner is easy-going and the Wi-Fi works for online classes.', photos: pics(4, 1, 1, 1) },
  { type: 'flat', lister_type: 'owner', name: 'Rakesh', title: '2BHK furnished flat for 3 students', area: 'Mukherjee Nagar', gender_for: 'coed', badge: 'fair',
    rooms: [{ sharing: 'triple', rent: 7500, ac: true }], deposit: 22000, amenities: ['AC', 'Wi-Fi', 'Laundry', 'Power backup', 'Attached washroom'],
    description: 'Fully furnished: beds, study tables, fridge, washing machine and a gas connection. Rent is per person.', photos: pics(2, 2, 0, 0, true) },
  { type: 'room', lister_type: 'owner', name: 'Meera', title: 'Single room in a family home, Satya Niketan', area: 'Satya Niketan', college_name: 'Sri Venkateswara College', gender_for: 'girls',
    rooms: [{ sharing: 'single', rent: 15000, ac: true }], deposit: 15000, meals: 1, amenities: ['AC', 'Wi-Fi', 'Meals', 'Attached washroom'], rules: { curfew: '22:00', guests_allowed: false },
    description: 'A calm, private room with its own washroom on the first floor. A family of three, two meals a day.', photos: pics(3, 3, 1, 0) },
  { type: 'pg', lister_type: 'broker', name: 'A local broker', title: 'Co-living PG with gym and gaming room', area: 'Laxmi Nagar', gender_for: 'coed',
    rooms: [{ sharing: 'single', rent: 16500, ac: true }, { sharing: 'double', rent: 11000, ac: true }], deposit: 16500, meals: 1,
    amenities: ['AC', 'Wi-Fi', 'Meals', 'Laundry', 'Power backup', 'CCTV'], description: 'Modern co-living with housekeeping, a small gym and a gaming room. One month brokerage applies.', photos: pics(5, 4, 0, 1, true) },
  { type: 'pg', lister_type: 'owner', name: 'Harpreet', title: 'Budget PG for boys, Vijay Nagar', area: 'Vijay Nagar', college_name: 'Kirori Mal College', gender_for: 'boys', badge: 'great',
    rooms: [{ sharing: 'triple', rent: 5800, ac: false }, { sharing: 'double', rent: 7000, ac: false }], deposit: 5000, meals: 1, amenities: ['Wi-Fi', 'Meals', 'Power backup', 'Warden'],
    rules: { curfew: '23:30' }, description: 'Simple and clean. Three meals a day, hot water in winter and a reading room open all night.', photos: pics(6, 5, 1, 0) },
  { type: 'flat', lister_type: 'student', name: 'Ishita', title: '1BHK near Lajpat Nagar metro', area: 'Lajpat Nagar', college_name: 'Lady Shri Ram College', gender_for: 'girls',
    rooms: [{ sharing: 'double', rent: 10500, ac: true }], deposit: 20000, amenities: ['AC', 'Wi-Fi', 'Laundry', 'Attached washroom'],
    description: 'Moving out after final year. Bright 1BHK, market downstairs, 8 minutes to the metro. Rent is per person for two.', photos: pics(7, 6, 0, 1) },
  { type: 'pg', lister_type: 'owner', name: 'Kavita', title: 'Premium girls PG near Jesus and Mary College', area: 'Chanakyapuri', college_name: 'Jesus and Mary College', gender_for: 'girls', badge: 'fair',
    rooms: [{ sharing: 'single', rent: 14000, ac: true }, { sharing: 'double', rent: 10500, ac: true }], deposit: 14000, meals: 1,
    amenities: ['AC', 'Wi-Fi', 'Meals', 'Laundry', 'CCTV', 'Warden', 'Attached washroom'], rules: { curfew: '22:00', guests_allowed: false, non_veg: false },
    description: 'Biometric entry, lady warden and CCTV at every gate.', photos: pics(0, 7, 1, 1, true) },
  { type: 'room', lister_type: 'owner', name: 'Anil', title: 'Room with balcony, Malviya Nagar', area: 'Malviya Nagar', gender_for: 'boys',
    rooms: [{ sharing: 'single', rent: 9000, ac: false }], deposit: 9000, amenities: ['Wi-Fi', 'Power backup'], description: 'Independent room with a small balcony and a shared kitchen.', photos: pics(2, 8, 0, 0) },
  { type: 'pg', lister_type: 'student', name: 'Rohan', title: 'Boys PG in Shakti Nagar, walk to SRCC', area: 'Shakti Nagar', college_name: 'Shri Ram College of Commerce', gender_for: 'boys', badge: 'fair',
    rooms: [{ sharing: 'double', rent: 9000, ac: true }, { sharing: 'triple', rent: 7500, ac: true }], deposit: 9000, meals: 1, amenities: ['AC', 'Wi-Fi', 'Meals', 'Laundry'],
    description: 'Most people here are from SRCC and Hindu. AC in every room, the food is North Indian and decent.', photos: pics(5, 9, 1, 1) },
  { type: 'roommate', lister_type: 'student', name: 'Priya', title: 'Looking for a girl to share my 2BHK', area: 'Kamla Nagar', college_name: 'Miranda House', gender_for: 'girls',
    rooms: [{ sharing: 'double', rent: 7500, ac: true }], deposit: 7500, amenities: ['AC', 'Wi-Fi', 'Laundry'], rules: { habits: ['Non-smoker', 'Vegetarian', 'Studious'] },
    description: 'Second-year student. My flatmate graduated, so one room is free. I cook most nights and like a quiet place during exams.', photos: pics(1, 0, 0, 0) },
  { type: 'roommate', lister_type: 'student', name: 'Kabir', title: 'Flatmate wanted for a 3BHK in Mukherjee Nagar', area: 'Mukherjee Nagar', gender_for: 'boys',
    rooms: [{ sharing: 'triple', rent: 6200, ac: false }], deposit: 6000, amenities: ['Wi-Fi', 'Power backup'], rules: { habits: ['Night owl', 'Non-smoker'] },
    description: 'Two of us preparing for exams, looking for a third. Big hall, fast Wi-Fi and a cook who comes twice a day.', photos: pics(4, 2, 1, 1) },
];

// Example reviews for a few samples, so the reviews section can be seen before real ones exist.
type RawReview = { by: string; overall: number; r: [number, number | null, number, number, number, number]; tags: string[]; status: 'current' | 'past'; year: number; body: string; photo?: number };
const REVIEWS: Record<number, RawReview[]> = {
  1: [
    { by: 'Ananya', overall: 5, r: [5, 4, 5, 5, 4, 5], tags: ['Safe area', 'Near metro', 'Clean rooms'], status: 'past', year: 2025, body: 'Stayed here through second year. Aunty is strict about the 10:30 curfew but it felt very safe, and the terrace study room saved me during exams. Dinner is simple but always fresh.', photo: 0 },
    { by: 'Sneha', overall: 4, r: [4, 4, 5, 4, 3, 5], tags: ['Safe area', 'Strict curfew'], status: 'current', year: 2026, body: 'Good place for first years. Rooms are cleaned daily and the warden is helpful. A bit pricey for single sharing, double sharing is better value.' },
  ],
  2: [
    { by: 'Kunal', overall: 5, r: [4, 5, 4, 5, 5, 5], tags: ['Great food', 'Good Wi-Fi', 'Helpful owner'], status: 'current', year: 2026, body: 'Best food I have had in any PG in North Campus, they even make paratha on Sundays. Wi-Fi is fast enough for online classes and the owner fixes things quickly.', photo: 1 },
    { by: 'Dev', overall: 4, r: [3, 5, 4, 4, 5, 4], tags: ['Great food', 'Noisy'], status: 'past', year: 2025, body: 'Value for money is great. Gets noisy on weekends because the rooms face the lane, so bring earplugs if you sleep early.' },
  ],
  6: [
    { by: 'Arjun', overall: 4, r: [4, 3, 4, 4, 5, 4], tags: ['Quiet for study', 'Water issues'], status: 'past', year: 2024, body: 'Cheapest decent place near KMC. Reading room open all night is a big plus. In May the water supply was patchy for a couple of weeks.' },
  ],
};
const avg = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10;
function summarize(items: Review[]): ReviewSummary {
  const categories: ReviewSummary['categories'] = {};
  for (const c of REVIEW_CATEGORIES) { const v = items.map((r) => r.ratings[c]).filter((n): n is number => !!n); if (v.length) categories[c] = avg(v); }
  const n: Record<string, number> = {};
  for (const r of items) for (const t of r.tags) n[t] = (n[t] || 0) + 1;
  return { count: items.length, overall: avg(items.map((r) => r.overall)), categories, tags: Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([tag, count]) => ({ tag, count })) };
}
const reviewsOf = (i: number): Review[] => (REVIEWS[i] ?? []).map((x, k) => mapReview({
  id: `${SAMPLE_PREFIX}r${i}-${k}`, overall: x.overall, tags: x.tags, stay_status: x.status, stay_year: x.year, body: x.body, is_approved: 1,
  ratings: Object.fromEntries(REVIEW_CATEGORIES.map((c, j) => [c, x.r[j]]).filter(([, v]) => v != null)),
  photos: x.photo == null ? [] : [BED[(x.photo + 5) % 8]], created_at: `${x.year}-0${k + 3}-15T10:00:00Z`, author: { display_name: x.by },
}));

export const SAMPLE_STAYS: Stay[] = raw.map((r, i) => {
  const reviews = reviewsOf(i + 1);
  return mapStay({
    id: `${SAMPLE_PREFIX}${i + 1}`, lister_id: '', is_approved: 1, insight: INSIGHT, ...r, lister: { display_name: r.name, lister_type: r.lister_type },
    rating: reviews.length ? summarize(reviews).overall : null, review_count: reviews.length,
  });
});

/** Example reviews for a sample listing, in the shape the reviews API returns. */
export function sampleReviews(id: string): { summary: ReviewSummary; items: Review[]; mine: null } {
  const items = reviewsOf(Number(id.slice(SAMPLE_PREFIX.length)));
  return { summary: summarize(items), items, mine: null };
}

export const sampleStay = (id: string) => SAMPLE_STAYS.find((s) => s.id === id) ?? null;

/** Samples that fit the current search, same rules as the API's filters. A college pick matches none. */
export function samplesFor(f: StayFilters): Stay[] {
  if (f.college) return [];
  return SAMPLE_STAYS.filter((s) =>
    (f.type ? s.type === f.type : s.type !== 'roommate')
    && (!f.gender || s.genderFor === f.gender)
    && (!f.sharing || s.rooms.some((r) => r.sharing === f.sharing))
    && (!f.maxRent || (s.minRent ?? 0) <= Number(f.maxRent))
    && (f.meals !== '1' || s.meals)
    && (f.ac !== '1' || s.rooms.some((r) => r.ac))
    && (!f.lister || s.listerType === f.lister)
    && (!f.area || s.area.toLowerCase().includes(f.area.trim().toLowerCase())));
}
