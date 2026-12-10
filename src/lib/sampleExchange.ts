import { mapItem, type Listing } from './exchange';
import type { ExchangeFilters } from '../services/exchangeService';

// Example items shown, clearly labelled "Sample", while there are few real ones.
// They are not real: no seller account, no phone, contact is disabled.
// shortcut: hard-coded here; remove (or set SAMPLE_ITEMS_UNTIL to 0) once real listings fill the page.
export const SAMPLE_ITEM_PREFIX = 'sample-';
/** Samples show only while the real items on screen are fewer than this. */
export const SAMPLE_ITEMS_UNTIL = 8;
export const isSampleItem = (id: string) => id.startsWith(SAMPLE_ITEM_PREFIX);

const U = (id: string) => `https://images.unsplash.com/photo-${id}?w=900&q=70&auto=format&fit=crop`;
const DAY = 86_400_000;

type Raw = { title: string; type: 'Sell' | 'Rent' | 'Donate' | 'Exchange'; category: string; price: number; original_price?: number; last_price?: number;
  item_condition: string; rent_period?: string; exchange_for?: string; college: string; seller_name: string; days: number; photos: string[]; description: string;
  details?: Record<string, string | boolean>; badge?: string };
const raw: Raw[] = [
  { title: 'MacBook Air M1, 8GB / 256GB', type: 'Sell', category: 'Laptops & tablets', price: 42000, original_price: 92900, last_price: 45000, item_condition: 'like_new', college: 'Hansraj College', seller_name: 'Rohan', days: 2, badge: 'price_drop',
    photos: [U('1517336714731-489689fd1ca8'), U('1496181133206-80ce9b88a853')], description: 'Used for two years of college, battery health 89%. Comes with the original charger and box. No dents or scratches on the screen.', details: { brand: 'Apple', year_bought: '2022', has_bill: true } },
  { title: 'Engineering Mathematics by B.S. Grewal', type: 'Sell', category: 'Books', price: 350, original_price: 900, item_condition: 'good', college: 'Delhi Technological University', seller_name: 'Ishita', days: 1, badge: 'just_listed',
    photos: [U('1512820790803-83ca734da794')], description: 'Some highlighting in the first four chapters, otherwise clean. Pick up from the DTU library gate.' },
  { title: 'Hero Sprint cycle with lock', type: 'Sell', category: 'Cycles & scooters', price: 3200, original_price: 7500, item_condition: 'good', college: 'Kirori Mal College', seller_name: 'Aditya', days: 4,
    photos: [U('1485965120184-e220f721d03e'), U('1532298229144-0ec0c57515c7')], description: 'Perfect for getting around North Campus. New tyres last month, comes with a lock and a bottle holder.' },
  { title: 'First year notes, all subjects (B.Com Hons)', type: 'Donate', category: 'Notes & stationery', price: 0, item_condition: 'good', college: 'Shri Ram College of Commerce', seller_name: 'Kavya', days: 3,
    photos: [U('1531346878377-a5be20888e57')], description: 'Handwritten notes for every first year paper, neatly filed. Free for any junior who needs them.' },
  { title: 'Ergonomic study chair', type: 'Sell', category: 'Furniture', price: 1800, original_price: 4500, item_condition: 'good', college: 'Miranda House', seller_name: 'Sneha', days: 6,
    photos: [U('1580480055273-228ff5388ef8')], description: 'Height adjustable with good back support. Moving out of my PG, so I need it gone this week.' },
  { title: 'Casio fx-991EX scientific calculator', type: 'Sell', category: 'Electronics', price: 650, original_price: 1400, item_condition: 'like_new', college: 'Hindu College', seller_name: 'Arjun', days: 5,
    photos: [U('1564939558297-fc396f18e5c7')], description: 'Allowed in exams. Works perfectly, comes with the cover.' },
  { title: 'Sony noise-cancelling headphones', type: 'Rent', category: 'Electronics', price: 300, rent_period: 'week', item_condition: 'like_new', college: 'Lady Shri Ram College', seller_name: 'Tanya', days: 2,
    photos: [U('1505740420928-5e560c06d30e')], description: 'Rent them for exam week or a long trip. Refundable deposit of ₹2,000.' },
  { title: 'iPhone 12, 64GB, blue', type: 'Sell', category: 'Phones', price: 21500, original_price: 65900, item_condition: 'good', college: 'St. Stephen\'s College', seller_name: 'Kabir', days: 8,
    photos: [U('1592750475338-74b7b21085ab'), U('1511707171634-5f897ff02aa9')], description: 'Battery health 84%. Small scratch on the back, screen is perfect. Bill and box included.', details: { brand: 'Apple', has_bill: true } },
  { title: 'Lab coat (size M) and dissection kit', type: 'Donate', category: 'Lab coats & instruments', price: 0, item_condition: 'good', college: 'Ramjas College', seller_name: 'Neha', days: 9,
    photos: [U('1532187863486-abf9dbad1b69')], description: 'Finished my practicals. Free for a first year science student.' },
  { title: 'Acoustic guitar for a cycle', type: 'Exchange', category: 'Other', price: 0, exchange_for: 'A working cycle', item_condition: 'good', college: 'Hansraj College', seller_name: 'Vivek', days: 7,
    photos: [U('1510915361894-db8b60106cb1')], description: 'Yamaha F310, good sound. I would swap it for a cycle in working condition.' },
  { title: 'Study lamp with USB charging', type: 'Sell', category: 'Hostel essentials', price: 450, original_price: 1100, item_condition: 'like_new', college: 'Kamala Nehru College', seller_name: 'Pooja', days: 3,
    photos: [U('1507473885765-e6ed057f782c')], description: 'Three brightness levels, warm and cool light. Great for late-night study.' },
  { title: 'iPad 9th gen with Apple Pencil', type: 'Sell', category: 'Laptops & tablets', price: 23000, original_price: 39000, item_condition: 'like_new', college: 'Gargi College', seller_name: 'Riya', days: 10,
    photos: [U('1544244015-0df4b3ffc6b0')], description: 'Used for note-taking, always kept in a case. Pencil (1st gen) included.' },
  { title: 'Black leather jacket, size L', type: 'Sell', category: 'Fashion', price: 700, original_price: 2499, item_condition: 'like_new', college: 'Hindu College', seller_name: 'Aman', days: 4,
    photos: [U('1551028719-00167b16eac5')], description: 'Worn twice. Too big for me.' },
  { title: 'Nike running shoes, UK 9', type: 'Sell', category: 'Fashion', price: 1500, original_price: 5995, item_condition: 'like_new', college: 'Ramjas College', seller_name: 'Yash', days: 6,
    photos: [U('1606107557195-0e29a4b5b4aa')], description: 'Used for a month of morning runs. Clean, no tears.' },
  { title: 'Mechanical keyboard, wireless', type: 'Sell', category: 'Electronics', price: 2500, original_price: 6500, item_condition: 'good', college: 'Delhi Technological University', seller_name: 'Nikhil', days: 11,
    photos: [U('1618384887929-16ec33fab9ef')], description: 'Brown switches, works over Bluetooth and USB-C. Great for coding.' },
  { title: 'Set of 12 CUET and UPSC prep books', type: 'Sell', category: 'Books', price: 1200, original_price: 4800, item_condition: 'good', college: 'Hindu College', seller_name: 'Simran', days: 5,
    photos: [U('1495446815901-a7297e633e8d')], description: 'Polity, history, geography and aptitude. Some pencil marks. Selling as one set.' },
  { title: 'Two passes for the college fest night', type: 'Sell', category: 'Event tickets', price: 600, item_condition: 'new', college: 'Shri Ram College of Commerce', seller_name: 'Dev', days: 1, badge: 'just_listed',
    photos: [U('1501281668745-f7f57925c3b4')], description: 'Can\'t make it anymore. Selling both passes at cost.' },
];

const NOW = Date.now();
export const SAMPLE_ITEMS: Listing[] = raw.map(({ days, ...r }, i) => mapItem({
  ...r, id: `${SAMPLE_ITEM_PREFIX}${i + 1}`, status: 'active', created_at: new Date(NOW - days * DAY).toISOString(),
}));

const TYPE: Record<string, string> = { sell: 'Sell', rent: 'Rent', free: 'Donate', exchange: 'Exchange' };

/** Samples matching the browse filters; college is ignored because samples are only examples. */
export function sampleItemsFor(f: ExchangeFilters): Listing[] {
  const q = (f.q ?? '').trim().toLowerCase();
  const out = SAMPLE_ITEMS.filter((s) =>
    (!f.type || s.type === TYPE[f.type])
    && (!f.category || s.category === f.category)
    && (!q || `${s.title} ${s.category}`.toLowerCase().includes(q)));
  if (f.sort === 'price_asc') return [...out].sort((a, b) => a.price - b.price);
  if (f.sort === 'price_desc') return [...out].sort((a, b) => b.price - a.price);
  return out;
}

export const sampleItem = (id: string): Listing | null => SAMPLE_ITEMS.find((s) => s.id === id) ?? null;
