import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExt from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { toast } from 'sonner';
import {
  ArrowLeft, Bold, Check, Code2, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Minus,
  Pilcrow, Quote, Redo2, Strikethrough, Undo2, X,
} from '../components/icons';
import { useAuth } from '../context/AuthContext';
import {
  BLOG_CATEGORIES, BlogInput, BlogStatus, createBlog, getBlogForEdit, updateBlog, uploadBlogImage,
} from '../services/blogService';

const DRAFT_KEY = 'mcg-blog-draft';
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120);
const EMPTY: BlogInput = { title: '', content_html: '', excerpt: '', cover_url: null, category: '', tags: [], seo_title: '', seo_description: '', slug: '', status: 'draft' };

function ToolButton({ on, label, onClick, children, disabled }: { on?: boolean; label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onClick} disabled={disabled} aria-label={label} aria-pressed={on} title={label}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-sm transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-brand ${on ? 'bg-ink text-white' : 'text-ink hover:bg-line/70'}`}>
      {children}
    </button>
  );
}

function Toolbar({ editor, onImage, uploading }: { editor: Editor; onImage: () => void; uploading: boolean }) {
  const setLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Link address (https://…). Leave empty to remove the link.', prev || 'https://');
    if (url === null) return;
    if (!url.trim() || url.trim() === 'https://') { editor.chain().focus().unsetLink().run(); return; }
    if (!/^(https?:\/\/|mailto:|\/)/.test(url.trim())) { toast.error('Links must start with https://'); return; }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };
  const sep = <span className="mx-1 h-6 w-px shrink-0 bg-line" aria-hidden />;
  const i = 'h-4 w-4';
  return (
    <div role="toolbar" aria-label="Formatting" className="scrollbar-hide sticky top-14 z-10 flex items-center gap-0.5 overflow-x-auto border-b border-line bg-surface px-2 py-1.5">
      <ToolButton label="Paragraph" on={editor.isActive('paragraph')} onClick={() => editor.chain().focus().setParagraph().run()}><Pilcrow className={i} /></ToolButton>
      <ToolButton label="Heading" on={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className={i} /></ToolButton>
      <ToolButton label="Subheading" on={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 className={i} /></ToolButton>
      {sep}
      <ToolButton label="Bold" on={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className={i} /></ToolButton>
      <ToolButton label="Italic" on={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className={i} /></ToolButton>
      <ToolButton label="Strikethrough" on={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough className={i} /></ToolButton>
      <ToolButton label="Link" on={editor.isActive('link')} onClick={setLink}><Link2 className={i} /></ToolButton>
      {sep}
      <ToolButton label="Bulleted list" on={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className={i} /></ToolButton>
      <ToolButton label="Numbered list" on={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className={i} /></ToolButton>
      <ToolButton label="Quote" on={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote className={i} /></ToolButton>
      <ToolButton label="Code block" on={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()}><Code2 className={i} /></ToolButton>
      <ToolButton label="Divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus className={i} /></ToolButton>
      <ToolButton label={uploading ? 'Uploading image' : 'Add image'} onClick={onImage} disabled={uploading}><ImagePlus className={i} /></ToolButton>
      {sep}
      <ToolButton label="Undo" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}><Undo2 className={i} /></ToolButton>
      <ToolButton label="Redo" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}><Redo2 className={i} /></ToolButton>
    </div>
  );
}

function Panel({ title, children, open = true }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-card border border-line/70 bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-[14px] font-bold text-ink">
        {title}<span className="text-ink-muted transition-transform group-open:rotate-180" aria-hidden>⌄</span>
      </summary>
      <div className="border-t border-line px-4 py-3">{children}</div>
    </details>
  );
}

const fieldCls = 'w-full rounded-sm border border-line bg-surface px-3 py-2 text-[14px] text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none';
const Counter = ({ n, min, max }: { n: number; min: number; max: number }) => (
  <span className={`text-[12px] tabular-nums ${n === 0 ? 'text-ink-muted' : n < min || n > max ? 'text-warning' : 'text-success'}`}>{n}/{max}</span>
);

export function BlogEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { appUser, isAuthLoading, openAuthModal } = useAuth();
  const isStaff = appUser?.role === 'admin' || appUser?.role === 'moderator';

  const [form, setForm] = useState<BlogInput>(EMPTY);
  const [postId, setPostId] = useState<string | undefined>(id);
  const [savedSlug, setSavedSlug] = useState('');
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState<BlogStatus | null>(null);
  const [dirty, setDirty] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const patch = (p: Partial<BlogInput>) => { setForm((f) => ({ ...f, ...p })); setDirty(true); };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      LinkExt.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer nofollow' } }),
      Image,
      Placeholder.configure({ placeholder: 'Start writing… Use Heading for sections so readers (and Google) can skim.' }),
    ],
    content: '',
    editorProps: { attributes: { class: 'blog-content min-h-[50vh] px-4 py-5 focus:outline-none sm:px-8', 'aria-label': 'Post content' } },
    onUpdate: ({ editor: e }) => patch({ content_html: e.getHTML() }),
  });

  // Load an existing post, or restore an unsaved new draft
  useEffect(() => {
    if (!editor) return;
    if (id) {
      if (!appUser) return;
      getBlogForEdit(id)
        .then((p) => {
          setForm({ title: p.title, content_html: p.content_html, excerpt: p.excerpt, cover_url: p.cover_url, category: p.category, tags: p.tags, seo_title: p.seo_title || '', seo_description: p.seo_description || '', slug: p.slug, status: p.status });
          setSavedSlug(p.slug);
          editor.commands.setContent(p.content_html, false);
        })
        .catch(() => { toast.error("Couldn't open this post"); navigate('/blog?sort=mine'); })
        .finally(() => setLoading(false));
    } else {
      try {
        const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') as BlogInput | null;
        if (d && (d.title || d.content_html)) { setForm({ ...EMPTY, ...d }); editor.commands.setContent(d.content_html || '', false); toast('Restored your unsaved draft'); }
      } catch { /* bad draft */ }
    }
  }, [editor, id, appUser?.uid]);

  // Keep an unsaved new post in this browser so nothing is lost on refresh
  useEffect(() => {
    if (postId || !dirty) return;
    const t = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(form)); } catch { /* storage full */ } }, 600);
    return () => clearTimeout(t);
  }, [form, dirty, postId]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const text = useMemo(() => form.content_html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), [form.content_html]);
  const words = text ? text.split(' ').length : 0;
  const h2Count = (form.content_html.match(/<h2/g) || []).length;
  const seoTitle = form.seo_title || form.title;
  const seoDesc = form.seo_description || form.excerpt || text.slice(0, 160);
  const slugPreview = form.slug || savedSlug || slugify(form.title) || 'your-post-title';

  const checks = [
    { ok: seoTitle.length >= 30 && seoTitle.length <= 60, text: 'Title is 30–60 characters' },
    { ok: seoDesc.length >= 120 && seoDesc.length <= 160, text: 'Description is 120–160 characters' },
    { ok: words >= 300, text: `At least 300 words (${words} now)` },
    { ok: h2Count >= 2, text: 'Uses 2 or more headings' },
    { ok: !!form.category, text: 'Category picked' },
    { ok: form.tags.length >= 2, text: 'At least 2 tags' },
  ];

  const addTag = (raw: string) => {
    const t = slugify(raw).slice(0, 30);
    if (!t || form.tags.includes(t) || form.tags.length >= 8) return;
    patch({ tags: [...form.tags, t] });
  };

  const upload = async (file: File | undefined, then: (url: string) => void) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Choose an image file'); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error('Image must be under 10 MB'); return; }
    setUploading(true);
    try { then(await uploadBlogImage(file)); } catch (e) { toast.error(e instanceof Error ? e.message : 'Upload failed'); } finally { setUploading(false); }
  };

  const save = async (status: BlogStatus) => {
    if (!appUser) { openAuthModal('Log in to write a post'); return; }
    if (form.title.trim().length < 8) { toast.error('Add a title (at least 8 characters)'); return; }
    if (text.length < 50) { toast.error('Write a little more before saving (50+ characters)'); return; }
    if (!form.category) { toast.error('Pick a category in the sidebar'); return; }
    setSaving(status);
    try {
      const body = { ...form, status, slug: isStaff ? form.slug : undefined };
      const r = postId ? await updateBlog(postId, body) : await createBlog(body);
      setPostId(r.id); setSavedSlug(r.slug); setForm((f) => ({ ...f, status: r.status, slug: r.slug })); setDirty(false);
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      qc.invalidateQueries({ queryKey: ['blogs'] });
      qc.invalidateQueries({ queryKey: ['blog', r.slug] });
      if (status === 'pending') { toast.success('Sent for review. We will publish it once it is checked.'); navigate('/blog?sort=mine'); }
      else if (status === 'published') { toast.success('Published'); navigate(`/blog/${r.slug}`); }
      else { toast.success('Draft saved'); if (!id) navigate(`/blog/edit/${r.id}`, { replace: true }); }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save. Please try again."); }
    finally { setSaving(null); }
  };

  if (isAuthLoading) return null;
  if (!appUser) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-16 text-center">
        <Helmet><title>Write a post | MyCollegeGenie Blog</title><meta name="robots" content="noindex" /></Helmet>
        <h1 className="mb-2 text-[22px] font-bold text-ink">Write for the MyCollegeGenie blog</h1>
        <p className="mb-5 text-[15px] text-ink-muted">Log in to write a guide. Our team reviews every post before it goes live.</p>
        <button type="button" onClick={() => openAuthModal('Log in to write a post')} className="min-h-11 rounded-full bg-brand px-6 text-[15px] font-semibold text-white hover:bg-brand-hover">Log in to continue</button>
      </div>
    );
  }

  const busy = !!saving || uploading || loading;
  const submitStatus: BlogStatus = isStaff ? 'published' : 'pending';

  return (
    <div className="mx-auto w-full max-w-6xl px-3 pb-24 pt-3 sm:px-4">
      <Helmet><title>{id ? 'Edit post' : 'Write a post'} | MyCollegeGenie Blog</title><meta name="robots" content="noindex" /></Helmet>

      {/* Top bar: like WordPress, save and publish are always one tap away */}
      <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center gap-2 border-b border-line bg-canvas/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4">
        <Link to="/blog?sort=mine" className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-[14px] font-semibold text-ink-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">My posts</span></Link>
        <span className="truncate text-[13px] text-ink-muted" role="status">
          {loading ? 'Loading…' : saving ? 'Saving…' : dirty ? (postId ? 'Unsaved changes' : 'Draft kept on this device') : postId ? 'All changes saved' : 'New post'}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {savedSlug && <Link to={`/blog/${savedSlug}`} target="_blank" className="hidden min-h-10 items-center rounded-full px-3 text-[14px] font-semibold text-ink hover:bg-line/50 sm:inline-flex">Preview</Link>}
          <button type="button" onClick={() => save('draft')} disabled={busy} className="min-h-10 rounded-full border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:bg-line/40 disabled:opacity-50">{saving === 'draft' ? 'Saving…' : 'Save draft'}</button>
          <button type="button" onClick={() => save(submitStatus)} disabled={busy} className="min-h-10 rounded-full bg-brand px-4 text-[14px] font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
            {saving === submitStatus ? 'Sending…' : isStaff ? (form.status === 'published' ? 'Update' : 'Publish') : 'Submit for review'}
          </button>
        </div>
      </div>

      {form.status === 'rejected' && <p className="mb-3 rounded-card bg-red-50 px-4 py-3 text-[14px] font-semibold text-danger">This post was not approved. Make changes and submit it again.</p>}
      {!isStaff && form.status === 'published' && <p className="mb-3 rounded-card bg-amber-50 px-4 py-3 text-[14px] text-amber-800">This post is live. Saving changes sends it back for review, and it is hidden until approved.</p>}

      <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-5">
        <div className="min-w-0 overflow-hidden rounded-card border border-line/70 bg-surface">
          <label htmlFor="blog-title" className="sr-only">Title</label>
          <textarea id="blog-title" value={form.title} onChange={(e) => patch({ title: e.target.value.replace(/\n/g, ' ') })} maxLength={160} rows={2}
            placeholder="Add title" className="block w-full resize-none border-0 bg-transparent px-4 pb-2 pt-5 text-[26px] font-bold leading-tight text-ink placeholder:text-ink-muted/60 focus:outline-none sm:px-8 sm:text-[32px]" />
          {editor && <Toolbar editor={editor} uploading={uploading} onImage={() => fileRef.current?.click()} />}
          <EditorContent editor={editor} />
          <div className="border-t border-line px-4 py-2 text-[12px] text-ink-muted sm:px-8">{words} words · {Math.max(1, Math.round(words / 200))} min read</div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => {
            const f = e.target.files?.[0]; e.target.value = '';
            upload(f, (url) => { const alt = window.prompt('Describe the image in a few words (helps Google and screen readers):', '') || ''; editor?.chain().focus().setImage({ src: url, alt }).run(); });
          }} />
        </div>

        <aside className="mt-4 space-y-3 lg:mt-0">
          <Panel title="Publish">
            <dl className="space-y-1.5 text-[13px]">
              <div className="flex justify-between"><dt className="text-ink-muted">Status</dt><dd className="font-semibold text-ink">{{ draft: 'Draft', pending: 'In review', published: 'Published', rejected: 'Not approved' }[form.status]}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Visibility</dt><dd className="font-semibold text-ink">Public after {isStaff ? 'publishing' : 'review'}</dd></div>
            </dl>
            {!isStaff && <p className="mt-2 text-[12px] text-ink-muted">Our team checks posts against the <Link to="/community-guidelines" className="font-semibold text-ink underline">guidelines</Link>, usually within a day.</p>}
          </Panel>

          <Panel title="Category">
            <label htmlFor="blog-category" className="sr-only">Category</label>
            <select id="blog-category" value={form.category} onChange={(e) => patch({ category: e.target.value })} className={fieldCls}>
              <option value="">Choose a category…</option>
              {BLOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Panel>

          <Panel title="Tags">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {form.tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-line/60 py-1 pl-2.5 pr-1 text-[12px] font-semibold text-ink">#{t}
                  <button type="button" aria-label={`Remove tag ${t}`} onClick={() => patch({ tags: form.tags.filter((x) => x !== t) })} className="grid h-5 w-5 place-items-center rounded-full hover:bg-line"><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
            <label htmlFor="blog-tags" className="sr-only">Add tag</label>
            <input id="blog-tags" value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder={form.tags.length >= 8 ? 'Up to 8 tags' : 'Type a tag, press Enter'} disabled={form.tags.length >= 8}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagInput); setTagInput(''); } }}
              onBlur={() => { if (tagInput.trim()) { addTag(tagInput); setTagInput(''); } }} className={fieldCls} />
          </Panel>

          <Panel title="Featured image" open={!!form.cover_url}>
            {form.cover_url ? (
              <div>
                <img src={form.cover_url} alt="" className="mb-2 aspect-[16/9] w-full rounded-sm border border-line object-cover" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => coverRef.current?.click()} className="min-h-9 flex-1 rounded-full border border-line text-[13px] font-semibold text-ink hover:bg-line/40">Replace</button>
                  <button type="button" onClick={() => patch({ cover_url: null })} className="min-h-9 flex-1 rounded-full border border-line text-[13px] font-semibold text-danger hover:bg-red-50">Remove</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => coverRef.current?.click()} disabled={uploading} className="flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-line text-[13px] font-semibold text-ink-muted hover:border-ink hover:text-ink">
                <ImagePlus className="h-5 w-5" />{uploading ? 'Uploading…' : 'Upload your own image (optional)'}
              </button>
            )}
            <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f, (url) => patch({ cover_url: url })); }} />
          </Panel>

          <Panel title="Excerpt" open={false}>
            <label htmlFor="blog-excerpt" className="mb-1 block text-[12px] text-ink-muted">Short summary shown in the feed. Leave empty to use the first lines.</label>
            <textarea id="blog-excerpt" value={form.excerpt} onChange={(e) => patch({ excerpt: e.target.value })} maxLength={300} rows={3} className={fieldCls} />
            <div className="text-right"><Counter n={(form.excerpt || '').length} min={80} max={300} /></div>
          </Panel>

          <Panel title="SEO">
            {/* What the post will look like on a Google results page */}
            <div className="mb-3 rounded-sm border border-line p-3" aria-label="Google preview">
              <p className="truncate text-[12px] text-ink-muted">mycollegegenie.in › blog › {slugPreview}</p>
              <p className="line-clamp-1 text-[17px] leading-snug text-[#1a0dab]">{(seoTitle || 'Your post title') + ' | MyCollegeGenie Blog'}</p>
              <p className="line-clamp-2 text-[13px] text-ink-muted">{seoDesc || 'Your description will show here. Write one or two sentences that make people want to click.'}</p>
            </div>
            <label htmlFor="seo-title" className="flex justify-between text-[12px] font-semibold text-ink">SEO title <Counter n={(form.seo_title || '').length} min={30} max={60} /></label>
            <input id="seo-title" value={form.seo_title} onChange={(e) => patch({ seo_title: e.target.value })} maxLength={70} placeholder={form.title || 'Defaults to the post title'} className={`${fieldCls} mb-2`} />
            <label htmlFor="seo-desc" className="flex justify-between text-[12px] font-semibold text-ink">Meta description <Counter n={(form.seo_description || '').length} min={120} max={160} /></label>
            <textarea id="seo-desc" value={form.seo_description} onChange={(e) => patch({ seo_description: e.target.value })} maxLength={170} rows={3} placeholder="Defaults to the excerpt" className={`${fieldCls} mb-2`} />
            {isStaff && (
              <>
                <label htmlFor="seo-slug" className="text-[12px] font-semibold text-ink">URL slug</label>
                <input id="seo-slug" value={form.slug} onChange={(e) => patch({ slug: slugify(e.target.value) })} placeholder={slugify(form.title)} className={`${fieldCls} mb-2`} />
                {savedSlug && form.slug !== savedSlug && <p className="mb-2 text-[12px] text-warning">Changing the URL of a live post breaks old links to it.</p>}
              </>
            )}
            <ul className="space-y-1 text-[13px]">
              {checks.map((c) => (
                <li key={c.text} className={`flex items-center gap-2 ${c.ok ? 'text-success' : 'text-ink-muted'}`}>
                  {c.ok ? <Check className="h-4 w-4 shrink-0" aria-label="Done" /> : <span className="h-4 w-4 shrink-0 rounded-full border border-line" aria-label="Not yet" />}{c.text}
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

export default BlogEditorPage;
