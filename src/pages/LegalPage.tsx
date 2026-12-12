import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from '../components/icons';

const SITE = 'https://mycollegegenie.in';
const UPDATED = '6 December 2026';
const EMAIL = 'support@mycollegegenie.in';
const Mail = () => <a href={`mailto:${EMAIL}`}>{EMAIL}</a>;

type Section = { h: string; body: React.ReactNode };
type Doc = { path: string; nav: string; title: string; description: string; intro: React.ReactNode; sections: Section[] };

const DOCS: Doc[] = [
  {
    path: '/about', nav: 'About us', title: 'About MyCollegeGenie',
    description: 'MyCollegeGenie is a free platform where Indian college students share notes, previous year papers, news, events, PG stays, jobs and guides.',
    intro: <p>MyCollegeGenie is a free, student-run platform for college students in India, started for Delhi University and now open to every college. We put the things students hunt for in one place, so nobody has to dig through ten WhatsApp groups before an exam.</p>,
    sections: [
      { h: 'What you can do here', body: <ul><li><strong>Notes and previous year papers</strong>, shared by students and checked before they go live.</li><li><strong>College news and notices</strong> collected from official college websites, plus updates posted by students.</li><li><strong>Events, societies and communities</strong> for your college.</li><li><strong>PG and hostel listings</strong>, a campus exchange for books and gear, and <strong>internships and jobs</strong>.</li><li><strong>The student blog</strong>: guides and real stories written by students, reviewed by our team.</li></ul> },
      { h: 'How content is checked', body: <p>Uploads, blog posts, jobs and listings go through a review step before the public sees them. Anyone can report a post, and our moderators act on reports. Read the <Link to="/community-guidelines">community guidelines</Link> to see what is allowed.</p> },
      { h: 'Who runs it', body: <p>MyCollegeGenie is built and moderated by a small team of students and volunteers. It is not run by, or officially linked to, any university or college. Always confirm dates and rules with your college's official website.</p> },
      { h: 'Get in touch', body: <p>Write to <Mail />, use the <Link to="/contact">contact form</Link>, or find us on <a href="https://www.reddit.com/r/AskMyCollegeGenie" target="_blank" rel="noopener noreferrer">Reddit</a>.</p> },
    ],
  },
  {
    path: '/privacy', nav: 'Privacy policy', title: 'Privacy Policy',
    description: 'What personal data MyCollegeGenie collects, why, who it is shared with, how long it is kept, and how to see, correct or delete it.',
    intro: <p>This policy explains what personal data MyCollegeGenie (“we”) collects when you use mycollegegenie.in, why we need it, and the choices you have. We follow India's Digital Personal Data Protection Act, 2023. We never sell your personal data.</p>,
    sections: [
      { h: 'Data we collect', body: <ul><li><strong>Account details:</strong> your name, email address and profile photo when you sign up with email, Google or GitHub.</li><li><strong>Profile details you add:</strong> username, college, course, year and bio.</li><li><strong>Things you post:</strong> notes and files, blog posts, comments, votes, messages, listings, job posts and reports.</li><li><strong>Usage data:</strong> pages visited, device and browser type, approximate location from your IP address, and error reports.</li></ul> },
      { h: 'Why we use it', body: <ul><li>To create and secure your account and keep you signed in.</li><li>To show your posts and profile to other students, according to your privacy settings.</li><li>To personalise your feed and suggest relevant notes, people and communities.</li><li>To review content, handle reports and stop spam and abuse.</li><li>To send account emails, such as verification codes and replies to your messages.</li><li>To measure how the site is used and fix bugs.</li></ul> },
      { h: 'Services that process data for us', body: <><p>We use trusted providers to run the site. They only process data to provide their service to us:</p><ul><li>Supabase (sign-in and accounts)</li><li>Hostinger (website, API and database hosting)</li><li>Cloudinary and Cloudflare R2 (image and file storage)</li><li>Upstash (caching)</li><li>Google Analytics and PostHog (usage statistics)</li><li>Sentry (error reports)</li><li>An email delivery provider (account and notification emails)</li></ul><p>We share data with authorities only when Indian law requires it.</p></> },
      { h: 'What other users can see', body: <p>Posts, comments, blog articles and listings you publish are public. Your profile is visible according to the visibility you choose in settings. If you set your profile to “only me”, your username is hidden on your posts.</p> },
      { h: 'How long we keep data', body: <p>We keep your account data while your account is active. If you ask us to delete your account, we delete or anonymise your personal data within 30 days, except where we must keep records by law or to deal with abuse reports. Backups are overwritten within 90 days.</p> },
      { h: 'Your rights', body: <p>You can ask to see, correct or delete your personal data, or withdraw consent, by writing to <Mail /> from the email on your account. You can edit most profile details yourself in settings. We reply within 30 days.</p> },
      { h: 'Children', body: <p>MyCollegeGenie is meant for college students. If you are under 18, use the site with the consent of a parent or guardian. If you believe a child's data was shared without consent, contact us and we will remove it.</p> },
      { h: 'Security', body: <p>Data is encrypted in transit (HTTPS). Access to databases and admin tools is limited to the team members who need it. No system is perfectly secure, so please use a strong password and tell us about any problem you find.</p> },
      { h: 'Grievance officer', body: <p>For privacy complaints, write to our grievance officer at <Mail /> with “Privacy” in the subject. We acknowledge complaints within 48 hours and aim to resolve them within 30 days.</p> },
      { h: 'Changes to this policy', body: <p>If we change this policy in a way that matters, we will show a notice on the site before the change takes effect.</p> },
    ],
  },
  {
    path: '/terms', nav: 'Terms of service', title: 'Terms of Service',
    description: 'The rules for using MyCollegeGenie: your account, what you post, intellectual property, moderation and liability.',
    intro: <p>By using MyCollegeGenie you agree to these terms. If you do not agree, please do not use the site.</p>,
    sections: [
      { h: 'Your account', body: <ul><li>Give accurate details and keep your login secure. You are responsible for what happens on your account.</li><li>One person, one account. Do not impersonate anyone.</li><li>We may suspend or remove accounts that break these terms or the <Link to="/community-guidelines">community guidelines</Link>.</li></ul> },
      { h: 'What you post', body: <ul><li>Only upload notes, papers and files you have the right to share.</li><li>Do not post anything illegal, defamatory, hateful, sexually explicit, or that invades someone's privacy.</li><li>No spam, scams, paid promotion or referral links without our permission.</li><li>You keep ownership of what you post. By posting, you allow MyCollegeGenie to host, show and share it on the platform and in search results.</li></ul> },
      { h: 'Moderation', body: <p>We review some content before it is published and may edit formatting, refuse, hide or remove content at our discretion, for example after a report. Blog posts are reviewed before they go live.</p> },
      { h: 'Copyright complaints', body: <p>If you believe something on MyCollegeGenie infringes your copyright, email <Mail /> with a link to the content and proof that you own the work. We remove infringing content promptly.</p> },
      { h: 'Our content', body: <p>The MyCollegeGenie name, logo and site design belong to us. Do not copy them or scrape the site in bulk without written permission.</p> },
      { h: 'No guarantees', body: <p>The site is provided “as is”. We do our best to keep information accurate and the site running, but we cannot guarantee it. See the <Link to="/disclaimer">disclaimer</Link>.</p> },
      { h: 'Limitation of liability', body: <p>To the extent the law allows, MyCollegeGenie is not liable for indirect losses, or for losses caused by content posted by other users, third-party sites, or decisions you make based on information found here.</p> },
      { h: 'Governing law', body: <p>These terms are governed by the laws of India. Courts in New Delhi have jurisdiction over any dispute.</p> },
      { h: 'Changes', body: <p>We may update these terms. If you keep using the site after a change, you accept the new terms.</p> },
    ],
  },
  {
    path: '/disclaimer', nav: 'Disclaimer', title: 'Disclaimer',
    description: 'MyCollegeGenie is not affiliated with any university. Notes, news and guides are for information only; always confirm with official sources.',
    intro: <p>Information on MyCollegeGenie is shared for general guidance only. Please read this before relying on anything you find here.</p>,
    sections: [
      { h: 'Not an official university site', body: <p>MyCollegeGenie is independent. It is not run by, endorsed by, or officially connected with the University of Delhi or any other university, college or exam body. College and university names are used only to describe the content.</p> },
      { h: 'Always check official sources', body: <p>News, notices, exam dates, fees and admission rules can change. Our news section links to the original notice wherever possible. Before you act on any date or rule, confirm it on your college's or university's official website.</p> },
      { h: 'Student content', body: <p>Notes, papers, blog posts, comments, reviews and listings are written by students. They reflect the author's own experience and views, not ours. They may contain mistakes.</p> },
      { h: 'Jobs, PGs and listings', body: <p>We review listings, but we cannot verify every employer, PG owner or seller. Never pay a fee to apply for a job, visit a PG before paying a deposit, and report anything suspicious.</p> },
      { h: 'External links', body: <p>Links to other websites are provided for convenience. We are not responsible for their content or privacy practices.</p> },
    ],
  },
  {
    path: '/community-guidelines', nav: 'Community guidelines', title: 'Community Guidelines',
    description: 'How to post on MyCollegeGenie: be helpful, be respectful, share only what you have the right to share, and no spam.',
    intro: <p>MyCollegeGenie works because students help each other. These guidelines apply to everything you post: notes, blog posts, comments, messages, listings and events.</p>,
    sections: [
      { h: 'Be helpful and honest', body: <ul><li>Post things that help other students: clear notes, real experiences, accurate information.</li><li>Use a clear title that says what the post is about.</li><li>If you are not sure about a fact, say so.</li></ul> },
      { h: 'Be respectful', body: <ul><li>No harassment, bullying, threats, hate speech or slurs.</li><li>No sharing of anyone's phone number, address, photos or private chats without their permission.</li><li>Disagree with ideas, not people.</li></ul> },
      { h: 'Share only what you may share', body: <ul><li>Upload your own notes, or material you have permission to share.</li><li>Do not upload paid course material, pirated books or leaked exam papers.</li><li>In blog posts, credit your sources and do not copy other people's articles.</li></ul> },
      { h: 'Writing for the blog', body: <ul><li>Write from your own experience: how you prepared, what worked, what you would do differently.</li><li>Use headings to split your post into sections, and keep paragraphs short.</li><li>Only use images you took or have the right to use. Stock photos are not needed.</li><li>No promotional posts, affiliate links or paid coaching ads.</li><li>Every post is reviewed. If it is not approved, you will see the reason and can edit and resubmit.</li></ul> },
      { h: 'No spam or scams', body: <p>No repeated posts, fake reviews, vote manipulation, paid promotions or fake job and PG listings.</p> },
      { h: 'Reporting', body: <p>Use the report option on any post or profile that breaks these rules. Moderators may hide or remove content and suspend accounts. For urgent safety issues, email <Mail />.</p> },
    ],
  },
  {
    path: '/cookie-policy', nav: 'Cookie policy', title: 'Cookie Policy',
    description: 'Which cookies and browser storage MyCollegeGenie uses for sign-in, preferences and analytics, and how to control them.',
    intro: <p>Like most websites, MyCollegeGenie stores small pieces of data in your browser. This page explains what we store and why.</p>,
    sections: [
      { h: 'Essential storage', body: <p>We use your browser's local storage to keep you signed in (Supabase session), remember settings such as theme and your last feed tab, and save unsent drafts, such as a blog post you are writing. The site does not work properly without these.</p> },
      { h: 'Analytics', body: <p>Google Analytics sets cookies (named <code>_ga</code>) and PostHog stores an ID in local storage to count visits and see which features are used. We use this only to improve the site, never to sell ads based on your data.</p> },
      { h: 'Error reports', body: <p>Sentry may collect technical details when something breaks, such as your browser version and the page you were on, so we can fix the bug.</p> },
      { h: 'Your choices', body: <p>You can delete cookies and site data at any time in your browser settings, or block analytics with a content blocker. Deleting site data signs you out.</p> },
      { h: 'Questions', body: <p>Email <Mail />. See also our <Link to="/privacy">privacy policy</Link>.</p> },
    ],
  },
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function LegalPage() {
  const { pathname } = useLocation();
  const doc = DOCS.find((d) => d.path === pathname) || DOCS[0];
  const url = `${SITE}${doc.path}`;

  return (
    <div className="mx-auto w-full max-w-5xl px-3 pb-24 pt-4 sm:px-4">
      <Helmet>
        <title>{`${doc.title} | MyCollegeGenie`}</title>
        <meta name="description" content={doc.description} />
        <link rel="canonical" href={url} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={url} />
        <meta property="og:title" content={`${doc.title} | MyCollegeGenie`} />
        <meta property="og:description" content={doc.description} />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org', '@type': doc.path === '/about' ? 'AboutPage' : 'WebPage', name: doc.title, url, description: doc.description, dateModified: '2026-12-06',
          publisher: { '@type': 'Organization', name: 'MyCollegeGenie', url: SITE, email: EMAIL, logo: `${SITE}/logo.webp` },
        })}</script>
      </Helmet>

      <div className="lg:grid lg:grid-cols-[1fr_240px] lg:gap-6">
        <article className="min-w-0 rounded-card border border-line/70 bg-surface px-4 py-6 sm:px-8 sm:py-8">
          <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1 text-[12px] text-ink-muted">
            <Link to="/" className="hover:underline">Home</Link><ChevronRight className="h-3 w-3" aria-hidden /><span>{doc.nav}</span>
          </nav>
          <h1 className="mb-1 text-[28px] font-bold leading-tight text-ink sm:text-[34px]">{doc.title}</h1>
          {doc.path !== '/about' && <p className="mb-5 text-[13px] text-ink-muted">Last updated: {UPDATED}</p>}
          <div className="blog-content">
            {doc.intro}
            {doc.sections.length > 3 && (
              <nav aria-label="On this page" className="my-5 rounded-card border border-line bg-canvas/60 px-4 py-3">
                <p className="text-[13px] font-bold text-ink">On this page</p>
                <ol>{doc.sections.map((s) => <li key={s.h}><a href={`#${slug(s.h)}`}>{s.h}</a></li>)}</ol>
              </nav>
            )}
            {doc.sections.map((s) => (
              <section key={s.h} id={slug(s.h)} className="scroll-mt-20">
                <h2>{s.h}</h2>
                {s.body}
              </section>
            ))}
          </div>
        </article>

        <aside className="mt-4 lg:mt-0">
          <nav aria-label="Policies and information" className="sticky top-20 rounded-card border border-line/70 bg-surface p-2">
            {DOCS.map((d) => (
              <Link key={d.path} to={d.path} aria-current={d.path === doc.path ? 'page' : undefined}
                className={`flex min-h-10 items-center rounded-sm px-3 text-[14px] ${d.path === doc.path ? 'bg-line/60 font-semibold text-ink' : 'text-ink-muted hover:bg-line/40 hover:text-ink'}`}>{d.nav}</Link>
            ))}
            <Link to="/contact" className="flex min-h-10 items-center rounded-sm px-3 text-[14px] text-ink-muted hover:bg-line/40 hover:text-ink">Contact us</Link>
          </nav>
        </aside>
      </div>
    </div>
  );
}

export default LegalPage;
