import { fetchWithAuth } from '../lib/apiClient';
import { supabase } from '../supabase';
import { config } from '../lib/config';

export type BlogStatus = 'draft' | 'pending' | 'published' | 'rejected';
export type BlogSort = 'hot' | 'new' | 'top';

export interface BlogSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover_url: string | null;
  category: string;
  tags: string[];
  status: BlogStatus;
  reject_reason: string | null;
  score: number;
  comment_count: number;
  read_minutes: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  author_id: string | null;
  author_display: string;
  author_username: string | null;
  my_vote?: number;
}

export interface BlogPost extends BlogSummary {
  content_html: string;
  seo_title: string | null;
  seo_description: string | null;
}

export interface BlogInput {
  title: string;
  content_html: string;
  excerpt?: string;
  cover_url?: string | null;
  category: string;
  tags: string[];
  seo_title?: string;
  seo_description?: string;
  slug?: string;
  status: BlogStatus;
}

export interface BlogComment {
  id: string;
  body: string;
  created_at: string;
  user_id: string;
  author_display: string;
  author_username?: string | null;
}

export const BLOG_CATEGORIES = ['Placements & Career', 'Study & Exams', 'Campus & PG Life', 'Tech & Coding', 'Hackathons', 'Admissions', 'Opinion'];

const enc = encodeURIComponent;

export const listBlogs = (p: { sort?: BlogSort; category?: string; q?: string; tag?: string; page?: number }) => {
  const qs = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => { if (v) qs.set(k, String(v)); });
  return fetchWithAuth(`/api/blogs?${qs}`) as Promise<{ items: BlogSummary[]; hasMore: boolean }>;
};
export const getBlog = (slug: string) => fetchWithAuth(`/api/blogs/${enc(slug)}`) as Promise<BlogPost>;
export const getBlogForEdit = (id: string) => fetchWithAuth(`/api/blogs/id/${enc(id)}`) as Promise<BlogPost>;
export const myBlogs = () => fetchWithAuth('/api/blogs/mine') as Promise<{ items: BlogSummary[] }>;
export const adminBlogs = (status?: BlogStatus) => fetchWithAuth(`/api/blogs/admin/all${status ? `?status=${status}` : ''}`) as Promise<{ items: BlogSummary[] }>;
export const createBlog = (b: BlogInput) => fetchWithAuth('/api/blogs', { method: 'POST', body: JSON.stringify(b) }) as Promise<{ id: string; slug: string; status: BlogStatus }>;
export const updateBlog = (id: string, b: BlogInput) => fetchWithAuth(`/api/blogs/${enc(id)}`, { method: 'PUT', body: JSON.stringify(b) }) as Promise<{ id: string; slug: string; status: BlogStatus }>;
export const deleteBlog = (id: string) => fetchWithAuth(`/api/blogs/${enc(id)}`, { method: 'DELETE' });
export const reviewBlog = (id: string, action: 'approve' | 'reject', reason?: string) =>
  fetchWithAuth(`/api/blogs/${enc(id)}/review`, { method: 'POST', body: JSON.stringify({ action, reason }) });
export const voteBlog = (id: string, value: 1 | -1 | 0) =>
  fetchWithAuth(`/api/blogs/${enc(id)}/vote`, { method: 'POST', body: JSON.stringify({ value }) }) as Promise<{ score: number; my_vote: number }>;
export const blogComments = (id: string) => fetchWithAuth(`/api/blogs/${enc(id)}/comments`) as Promise<{ items: BlogComment[] }>;
export const addBlogComment = (id: string, body: string) =>
  fetchWithAuth(`/api/blogs/${enc(id)}/comments`, { method: 'POST', body: JSON.stringify({ body }) }) as Promise<BlogComment>;
export const deleteBlogComment = (cid: string) => fetchWithAuth(`/api/blogs/comments/${enc(cid)}`, { method: 'DELETE' });

// Uses the existing Cloudinary uploader on the news route (any signed-in user)
export async function uploadBlogImage(file: File): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  const formData = new FormData();
  formData.append('image', file);
  const res = await fetch(`${config.apiUrl}/api/news/upload-image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session?.access_token}` },
    body: formData,
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    throw new Error(errData?.error || 'Image upload failed');
  }
  return (await res.json()).url;
}

export const timeAgo = (iso: string | null) => {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
