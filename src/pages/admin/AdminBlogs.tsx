import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, ExternalLink, Pencil, PenSquare, Trash2, X } from '../../components/icons';
import { BlogStatus, BlogSummary, adminBlogs, deleteBlog, reviewBlog, timeAgo } from '../../services/blogService';

const FILTERS: { id: BlogStatus | ''; label: string }[] = [
  { id: 'pending', label: 'Needs review' }, { id: 'published', label: 'Published' }, { id: 'rejected', label: 'Rejected' }, { id: 'draft', label: 'Drafts' }, { id: '', label: 'All' },
];
const BADGE: Record<BlogStatus, string> = {
  pending: 'bg-amber-50 text-amber-700', published: 'bg-emerald-50 text-emerald-700', rejected: 'bg-red-50 text-red-700', draft: 'bg-gray-100 text-gray-600',
};

// Review queue for student blog posts. Writing and editing happen in the public editor at /blog/write.
export function AdminBlogs() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<BlogStatus | ''>('pending');
  const { data, isLoading } = useQuery({ queryKey: ['blogs', 'admin', filter], queryFn: () => adminBlogs(filter || undefined) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['blogs'] });

  const review = async (p: BlogSummary, action: 'approve' | 'reject') => {
    let reason: string | undefined;
    if (action === 'reject') {
      const r = window.prompt(`Why is "${p.title}" not approved? The author will see this note.`, '');
      if (r === null) return;
      reason = r.trim();
    }
    try { await reviewBlog(p.id, action, reason); toast.success(action === 'approve' ? 'Published' : 'Rejected'); refresh(); }
    catch { toast.error('Action failed. Please try again.'); }
  };
  const remove = async (p: BlogSummary) => {
    if (!window.confirm(`Delete "${p.title}" permanently? Its votes and comments are deleted too. This cannot be undone.`)) return;
    try { await deleteBlog(p.id); toast.success('Deleted'); refresh(); } catch { toast.error('Delete failed'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Blog posts</h2>
          <p className="text-sm text-gray-500">Students submit posts for review. Approve to publish them on /blog.</p>
        </div>
        <Link to="/blog/write" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-gray-900 px-4 text-sm font-semibold text-white hover:bg-gray-800"><PenSquare className="h-4 w-4" /> Write a post</Link>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button key={f.label} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}
            className={`min-h-9 rounded-full px-4 text-sm font-semibold ${filter === f.id ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{f.label}</button>
        ))}
      </div>

      {isLoading ? <p className="text-sm text-gray-500">Loading…</p> : !data?.items.length ? (
        <p className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{filter === 'pending' ? 'Nothing waiting for review.' : 'No posts.'}</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
          {data.items.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  <span className={`rounded-full px-2 py-0.5 font-semibold ${BADGE[p.status]}`}>{p.status}</span>
                  <span>{p.category}</span><span>·</span><span>{p.author_display}</span><span>·</span><span>updated {timeAgo(p.updated_at)}</span>
                </div>
                <p className="font-semibold text-gray-900">{p.title}</p>
                <p className="line-clamp-1 text-sm text-gray-500">{p.excerpt}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Link to={`/blog/${p.slug}`} target="_blank" title="Read" aria-label="Read post" className="grid h-9 w-9 place-items-center rounded-full text-gray-500 hover:bg-gray-100"><ExternalLink className="h-4 w-4" /></Link>
                <Link to={`/blog/edit/${p.id}`} title="Edit" aria-label="Edit post" className="grid h-9 w-9 place-items-center rounded-full text-gray-500 hover:bg-gray-100"><Pencil className="h-4 w-4" /></Link>
                {p.status !== 'published' && <button type="button" onClick={() => review(p, 'approve')} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-700"><Check className="h-4 w-4" /> Approve</button>}
                {p.status !== 'rejected' && <button type="button" onClick={() => review(p, 'reject')} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-gray-200 px-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"><X className="h-4 w-4" /> {p.status === 'published' ? 'Unpublish' : 'Reject'}</button>}
                <button type="button" onClick={() => remove(p)} title="Delete" aria-label="Delete post" className="grid h-9 w-9 place-items-center rounded-full text-gray-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default AdminBlogs;
