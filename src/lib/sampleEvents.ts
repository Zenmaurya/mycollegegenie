import type { EventCard } from './communities';
import type { EventDetail, EventFilters, EventSections } from '../services/eventService';

// Example events shown, clearly labelled "Sample", while there are few real ones.
// They are not real: no organiser page, no registration, Interested / Going are off.
// shortcut: hard-coded here; remove (or set SAMPLE_EVENTS_UNTIL to 0) once real events fill the page.
export const SAMPLE_EVENT_PREFIX = 'sample-';
/** Samples show only while the real upcoming events are fewer than this. */
export const SAMPLE_EVENTS_UNTIL = 8;
export const isSampleEvent = (id: string) => id.startsWith(SAMPLE_EVENT_PREFIX);

const U = (id: string) => `https://images.unsplash.com/photo-${id}?w=720&h=960&q=70&auto=format&fit=crop`;
const DAY = 86_400_000;
const IST_MS = 5.5 * 60 * 60 * 1000;
/** IST wall-clock time `days` from today, at `hour` (24h). */
const at = (days: number, hour: number, now = Date.now()) => new Date(Math.floor((now + IST_MS) / DAY) * DAY - IST_MS + days * DAY + hour * 3_600_000).toISOString();
const istDay = (ms: number) => Math.floor((ms + IST_MS) / DAY);

type Raw = {
  title: string; type: EventCard['type']; days: number; hour: number; hours?: number; fee: number; venue: string | null; org: string; college: string | null;
  photo: string; about: string; prize?: string; eligibility?: EventCard['eligibility']; note?: string; rules?: string; beyond?: boolean; team?: [number, number];
};
const raw: Raw[] = [
  { title: 'Tarang 2026: Annual Cultural Fest', type: 'Fest', days: 4, hour: 10, hours: 56, fee: 0, venue: 'Main Lawns, North Campus, Delhi', org: 'Cultural Council', college: 'Hansraj', photo: '1492684223066-81342ee5ff30',
    about: 'Three days of music, dance, drama, fashion and food stalls. Battle of bands on day 2 and a star night to close the fest. Students from every college are welcome.' },
  { title: 'Indie Night: live bands under the stars', type: 'Concert', days: 6, hour: 19, hours: 4, fee: 499, venue: 'Open Air Theatre, Hauz Khas, Delhi', org: 'Music Society', college: 'IIT Delhi', photo: '1459749411175-04bf5292ceea', beyond: true,
    about: 'Four indie bands, one stage. Food trucks from 6 pm. Bring your college ID for student entry.' },
  { title: 'Weekend trek to Triund', type: 'Trip', days: 9, hour: 5, hours: 50, fee: 3499, venue: 'Pickup: Kashmere Gate ISBT, Delhi', org: 'Trekking Club', college: 'NSUT', photo: '1464822759023-fed622ff2c3b', beyond: true,
    about: 'Overnight bus to McLeod Ganj, an easy trek to Triund, a night in tents and back on Sunday. Price covers travel, stay, meals and a trek leader.' },
  { title: 'Hack the Campus: 24-hour hackathon', type: 'Hackathon', days: 11, hour: 9, hours: 24, fee: 0, venue: 'Innovation Hub, Sector 125, Noida', org: 'Coding Club', college: 'Amity Noida', photo: '1504384308090-c894fdcc538d', prize: '₹1,00,000 prize pool', team: [2, 4],
    about: 'Build anything in 24 hours. Mentors, meals and swag included. Open to students from any college in India.' },
  { title: 'Inter-college Football League', type: 'Sports', days: 3, hour: 8, hours: 9, fee: 200, venue: 'University Sports Complex, Delhi', org: 'Sports Committee', college: 'Jamia', photo: '1574629810360-7efbbe195018', team: [11, 15],
    about: 'Knockout league for college teams. Register your squad of 11 to 15 players. Trophies for the top three.' },
  { title: 'Startup Pitch Battle', type: 'Competition', days: 7, hour: 11, hours: 6, fee: 0, venue: 'Auditorium, Dwarka, Delhi', org: 'E-Cell', college: 'IP University', photo: '1556761175-5973dc0f32e7', prize: '₹50,000 seed grant', team: [1, 3],
    about: 'Pitch your idea to real investors in five minutes. Shortlisted teams get mentoring before the finale.' },
  { title: 'Build with AI: hands-on workshop', type: 'Workshop', days: 2, hour: 14, hours: 3, fee: 0, venue: null, org: 'Developer Student Club', college: 'Christ Bengaluru', photo: '1522202176988-66273c2fd55f',
    about: 'Learn to build a small AI app from scratch. Bring a laptop. Beginners welcome.' },
  { title: 'Kathak & folk dance evening', type: 'Cultural', days: 5, hour: 18, hours: 3, fee: 100, venue: 'Kamani Auditorium, Mandi House, Delhi', org: 'Dance Society', college: 'Miranda House', photo: '1508700929628-666bc8bd84ea', beyond: true,
    about: 'Classical and folk performances by college dance societies from across the city.' },
  { title: 'The Big Campus Quiz', type: 'Quiz', days: 8, hour: 12, hours: 4, fee: 150, venue: 'Seminar Hall, Hindu College, Delhi', org: 'Quiz Club', college: 'Hindu', photo: '1523580494863-6f3031224c94', prize: '₹15,000', team: [2, 2],
    about: 'General quiz in teams of two. Prelims at noon, finals for the top six teams.' },
  { title: 'Careers in product: a talk with alumni', type: 'Talk', days: 1, hour: 17, hours: 2, fee: 0, venue: null, org: 'Placement Cell', college: 'SRCC', photo: '1540575467063-178a50c2df87',
    about: 'Three alumni who work as product managers share how they got there. Live Q&A at the end.' },
  { title: 'Campus Job Fair 2026', type: 'Recruitment', days: 13, hour: 10, hours: 7, fee: 0, venue: 'Convention Centre, Pragati Maidan, Delhi', org: 'Training & Placement', college: 'DTU', photo: '1505373877841-8d25f7d46678',
    about: 'More than 40 companies hiring interns and freshers. Carry printed copies of your CV.' },
  { title: 'Student Startup Expo', type: 'Expo', days: 15, hour: 11, hours: 8, fee: 0, venue: 'Hall 5, Pragati Maidan, Delhi', org: 'Incubation Centre', college: 'St. Xavier\'s Mumbai', photo: '1531058020387-3be344556be6', beyond: true,
    about: 'Student-built startups show their products. Meet founders, try demos and find internships.' },
  { title: 'Moonlight Fest: music, food and fun', type: 'Fest', days: 12, hour: 16, hours: 30, fee: 299, venue: 'Campus Grounds, Sonipat, Haryana', org: 'Student Council', college: 'Ashoka', photo: '1533174072545-7a4b6ad7a6c3',
    about: 'Two evenings of DJ nights, a flea market, food stalls and open mics.' },
  { title: 'Sunrise rafting in Rishikesh', type: 'Trip', days: 16, hour: 4, hours: 40, fee: 2799, venue: 'Pickup: Majnu Ka Tilla, Delhi', org: 'Adventure Club', college: 'Ramjas', photo: '1551632811-561732d1e306',
    about: 'River rafting, a beach camp and a bonfire night. Price covers travel, stay, meals and rafting gear.' },
  { title: 'Unplugged: acoustic open mic', type: 'Concert', days: 0, hour: 18, hours: 3, fee: 0, venue: 'Amphitheatre, Kamla Nagar, Delhi', org: 'Western Music Society', college: 'Kirori Mal', photo: '1470229722913-7c0e2dbbafd3',
    about: 'Bring your guitar, your poems or just yourself. Sign up at the venue for a five-minute slot.' },
  { title: 'Colours of India: student art exhibition', type: 'Exhibition', days: 2, hour: 11, hours: 104, fee: 0, venue: 'Visual Arts Gallery, Lodhi Road, Delhi', org: 'Fine Arts Society', college: 'College of Art', photo: '1536924940846-227afb31e2a5', beyond: true,
    about: 'Paintings, sculpture, photography and installations by 60 students from art colleges across India. Artists are around every evening to talk about their work.',
    rules: 'Open 11 am to 7 pm every day.\nEntry is free with any college ID.\nPhotos allowed without flash.\nGuided walk-throughs at 4 pm.' },
  { title: 'Be in the live audience: prime-time news debate', type: 'Show', days: 3, hour: 18, hours: 3, fee: 0, venue: 'Studio 3, Film City, Sector 16A, Noida', org: 'Media & Journalism Society', college: 'IIMC', photo: '1598488035139-bdbb2231ce04', beyond: true,
    eligibility: 'Specific', note: '18+ college students',
    about: 'A national news channel is inviting college students to sit in the live studio audience of its evening debate show. Selected students may get to ask the panel a question on air.',
    rules: 'Carry your college ID and one government photo ID.\nWear formal or smart-casual clothes with no big logos.\nReport 90 minutes before the recording starts.\nPhones are kept at the studio desk during the show.\nSeats are limited: you will get a confirmation message if selected.' },
  { title: 'Stand-up Night: campus comedy special', type: 'Comedy', days: 6, hour: 20, hours: 2, fee: 249, venue: 'The Laugh Room, Connaught Place, Delhi', org: 'Comedy Club', college: 'Kirori Mal', photo: '1585699324551-f6c309eedeca', beyond: true,
    about: 'Five student comics and one headliner. Two hours of jokes about hostels, exams and Delhi winters.' },
  { title: 'Film screening and director Q&A', type: 'Screening', days: 4, hour: 17, hours: 3, fee: 0, venue: 'Film Club Hall, Jamia Nagar, Delhi', org: 'Film Club', college: 'Jamia', photo: '1489599849927-2ee91cede3ba',
    about: 'Screening of an award-winning independent film, followed by a Q&A with the director.' },
  { title: 'Weekend clean-up drive at the river ghats', type: 'Volunteering', days: 5, hour: 7, hours: 4, fee: 0, venue: 'Yamuna Ghat, ITO, Delhi', org: 'NSS Unit', college: 'Ramjas', photo: '1559027615-cd4628902d4a',
    about: 'Join 200 student volunteers to clean the river banks. Gloves, bags and breakfast are provided. NSS hours are given to everyone who joins.' },
  { title: '3v3 Basketball Showdown', type: 'Sports', days: 10, hour: 7, hours: 8, fee: 300, venue: 'Indoor Stadium, Ghaziabad', org: 'Basketball Club', college: 'ABES', photo: '1546519638-68e109498ffc', team: [3, 4],
    about: 'Fast 3v3 games, music and prizes. Teams of three plus one substitute.' },
];

// samples at these colleges count as Delhi University events; the rest sit in the outside row
const DU_COLLEGES = new Set(['Hansraj', 'Hindu', 'SRCC', 'Miranda House', 'Kirori Mal', 'Ramjas']);
const NOW = Date.now();
const SCHEDULE = [{ time: 'Start', label: 'Check-in and welcome' }, { time: 'Midway', label: 'Main event' }, { time: 'Close', label: 'Prizes and wrap-up' }];
const FAQS = [{ q: 'Is this a real event?', a: 'No. This is a sample to show how events look on MyCollegeGenie.' }, { q: 'Can I list my own event?', a: 'Yes. Tap Submit event on the Events page.' }];

export const SAMPLE_EVENTS: EventDetail[] = raw.map((r, i) => {
  const starts = at(r.days, r.hour, NOW);
  return {
    id: `${SAMPLE_EVENT_PREFIX}${i + 1}`, title: r.title, type: r.type, starts_at: starts,
    ends_at: r.hours ? new Date(new Date(starts).getTime() + r.hours * 3_600_000).toISOString() : null,
    register_by: r.days > 1 ? at(r.days - 1, 23, NOW) : null,
    mode: r.venue ? 'Offline' as const : 'Online' as const, venue: r.venue, eligibility: r.eligibility ?? 'Open to everyone', eligibility_note: r.note ?? null,
    team_size_min: r.team?.[0] ?? null, team_size_max: r.team?.[1] ?? null, entry_fee: r.fee, prize: r.prize ?? null, rounds: null, rules: r.rules ?? null,
    contact: null, poster_url: U(r.photo), register_url: null, source_url: null,
    // "beyond" samples sit in the outside-events row, like real other-college events
    community: { slug: r.beyond || !DU_COLLEGES.has(r.college ?? '') ? 'around-delhi' : `${SAMPLE_EVENT_PREFIX}org`, name: r.org, logo_url: null, status: 'official' as const, college_short: r.college },
    interested: false, interested_count: 12 + ((i * 37) % 180), my_status: null, going_count: 3 + ((i * 13) % 60),
    status: 'live' as const, reject_reason: null, description: r.about, schedule: SCHEDULE, faqs: FAQS, connections: [], can_manage: false, google_calendar_url: '',
  };
}).sort((a, b) => a.starts_at.localeCompare(b.starts_at) );

export const sampleEvent = (id: string): EventDetail | null => SAMPLE_EVENTS.find((e) => e.id === id) ?? null;

/** Samples matching the browse filters; college is ignored because samples are only examples. */
export function sampleEventsFor(f: EventFilters, now = new Date()): EventDetail[] {
  const q = (f.q ?? '').trim().toLowerCase();
  const today = istDay(now.getTime());
  return SAMPLE_EVENTS.filter((e) => {
    const t = new Date(e.starts_at).getTime();
    const d = istDay(t);
    const dow = new Date(t + IST_MS).getUTCDay();
    return (!f.type || e.type === f.type)
      && (!f.free || e.entry_fee === 0)
      && (!f.open || e.eligibility === 'Open to everyone')
      && (!f.today || d === today)
      && (!f.week || (d >= today && d <= today + 7))
      && (!f.weekend || (d >= today && d <= today + 7 && (dow === 0 || dow === 6)))
      && (!q || `${e.title} ${e.venue ?? ''} ${e.community.name} ${e.type}`.toLowerCase().includes(q));
  });
}

const of = (...types: EventCard['type'][]) => SAMPLE_EVENTS.filter((e) => types.includes(e.type));
export const SAMPLE_SECTIONS: Required<EventSections> = {
  hero: SAMPLE_EVENTS.slice(0, 3), college: [], fests: of('Fest'), competitions: of('Competition', 'Quiz', 'Hackathon'),
  free: SAMPLE_EVENTS.filter((e) => e.entry_fee === 0 && ['Workshop', 'Talk'].includes(e.type)), concerts: of('Concert', 'Cultural'), trips: of('Trip', 'Sports'),
  shows: of('Show', 'Comedy', 'Screening'), exhibitions: of('Exhibition', 'Expo'),
};
export const SAMPLE_BEYOND = SAMPLE_EVENTS.filter((e) => e.community.slug === 'around-delhi');
