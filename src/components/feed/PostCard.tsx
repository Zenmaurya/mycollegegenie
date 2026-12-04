import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BadgeCheck, Bookmark, EyeOff, Flag, Link2 } from 'lucide-react';
import { PostActions } from './PostActions';
import { useComposer } from '../shell/AppShell';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { Menu } from '../ui/Menu';
import { ForumService } from '../../services/forumService';
import { topicLabel } from '../../constants';
import { applyVote, removePostFromFeed, timeAgo } from '../../lib/feed';
import type { ForumPost } from '../../types';
import { PhotoGrid } from './PhotoGrid';
import { Avatar } from '../ui/Avatar';
import { UserLink } from '../profile/UserLink';
import { ReportSheet } from '../communities/ReportSheet';
import { recordInteraction } from '../../services/feedService';

function PostCardImpl({ post, isSaved, onToggleSave }: { post: ForumPost; isSaved: boolean; onToggleSave: (id: string) => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [reporting, setReporting] = useState(false);
  const qc = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const { open: openComposer } = useComposer();
  const uid = user?.id;
  // Spark = upvote; Poof = downvote that only lowers ranking (its count is never shown)
  const sparks = post.upvotes.length;
  const sparked = !!uid && post.upvotes.includes(uid);
  const poofed = !!uid && post.downvotes.includes(uid);
  const detailUrl = `/post/${post.id}`;

  const vote = async (dir: 'up' | 'down') => {
    if (!uid) { toast('Log in to vote'); return; }
    if (dir === 'up' && !sparked) recordInteraction(post.id, 'upvote');
    const snapshot = qc.getQueriesData({ queryKey: ['feed'] });
    qc.setQueriesData({ queryKey: ['feed'] }, (d: any) => applyVote(d, post.id, uid, dir));
    try {
      if (dir === 'up') await ForumService.toggleUpvote(post.id, uid, post.upvotes.includes(uid));
      else await ForumService.toggleDownvote(post.id, uid, post.downvotes.includes(uid));
    } catch {
      snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error("Couldn't vote. Please try again.");
    }
  };

  const notInterested = async () => {
    if (!uid) { navigate('/login', { state: { from: { pathname: location.pathname } } }); return; }
    const snapshot = qc.getQueriesData({ queryKey: ['feed'] });
    qc.setQueriesData({ queryKey: ['feed'] }, (d: any) => removePostFromFeed(d, post.id));
    try {
      await ForumService.hidePost(post.id);
      toast("Post hidden. You'll see less like this.", {
        action: {
          label: 'Undo',
          onClick: () => { ForumService.unhidePost(post.id).catch(() => {}).finally(() => qc.invalidateQueries({ queryKey: ['feed'] })); },
        },
      });
    } catch (e) {
      snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error(e instanceof Error && e.message ? e.message : "Couldn't hide this post. Please try again.");
    }
  };

  const share = async () => {
    const url = `${window.location.origin}${detailUrl}`;
    const data = { title: post.title, text: `${post.title} · MyCollegeGenie`, url };
    if (navigator.share && navigator.canShare?.(data)) {
      try { await navigator.share(data); } catch { /* user cancelled */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); toast.success('Link copied!'); } catch { /* clipboard blocked */ }
  };

  // Repost = a new post of your own that quotes this one and links back to it.
  const repost = () => {
    if (!uid) { navigate('/login', { state: { from: { pathname: location.pathname } } }); return; }
    const body = (post.content || '').trim();
    const quote = body.length > 240 ? `${body.slice(0, 240)}…` : body;
    openComposer({ title: `Repost: ${post.title}`.slice(0, 150), content: `${quote ? `${quote}\n\n` : ''}Original post: ${window.location.origin}${detailUrl}` });
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}${detailUrl}`); toast.success('Link copied!'); } catch { /* clipboard blocked */ }
  };

  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const isLong = (post.content || '').length > 280;

  return (
    <article
      onClick={() => { if (uid) recordInteraction(post.id, 'click'); navigate(detailUrl); }}
      className="cursor-pointer rounded-card border border-line/70 bg-surface px-4 pb-2 pt-3 transition-colors hover:border-ink-muted/40"
    >
      {/* One row: who · course · when on the left (truncates), topic and menu pinned right */}
      <header className="mb-1 flex items-center gap-2 text-[12px] text-ink-muted">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap">
          {post.community ? (
            <>
              <Link to={`/c/${post.community.slug}`} onClick={stop} className="inline-flex min-h-6 min-w-0 shrink items-center gap-1.5 font-semibold text-ink hover:underline focus-visible:outline-2 focus-visible:outline-brand">
                <Avatar src={post.community.logoUrl} name={post.community.name} size="sm" />
                <span className="truncate">{post.community.name}</span>
                {post.community.status === 'official' && <BadgeCheck className="h-4 w-4 shrink-0 text-highlight" aria-label="Official" />}
              </Link>
              <span aria-hidden>·</span><UserLink username={post.authorUsername} className="inline-flex min-w-0 items-center truncate">{post.authorName || 'Student'}</UserLink>
            </>
          ) : (
            <>
              <Avatar src={post.authorPhoto} name={post.authorName || 'Student'} size="sm" />
              <UserLink username={post.authorUsername} className="inline-flex min-w-0 items-center truncate font-semibold text-ink">{post.authorName || 'Student'}</UserLink>
            </>
          )}
          {post.course && <><span aria-hidden className="hidden sm:inline">·</span><span className="hidden truncate sm:inline">{post.course}</span></>}
          <span aria-hidden>·</span>
          <time dateTime={post.createdAt} className="shrink-0">{timeAgo(post.createdAt)}</time>
        </div>
        {post.topic && (
          <span className="shrink-0 rounded-full bg-line/50 px-2 py-0.5 text-[11px] font-semibold text-ink-muted">{topicLabel(post.topic)}</span>
        )}
        <span className="-mr-1.5 shrink-0" onClick={stop}>
          <Menu compact label="More actions" items={[
            { label: isSaved ? 'Remove from saved' : 'Save', icon: <Bookmark className={`h-5 w-5 ${isSaved ? 'fill-current' : ''}`} />, onSelect: () => onToggleSave(post.id) },
            { label: 'Copy link', icon: <Link2 className="h-5 w-5" />, onSelect: copyLink },
            ...(uid && post.authorId === uid ? [] : [{ label: 'Hide (not interested)', icon: <EyeOff className="h-5 w-5" />, onSelect: notInterested }]),
            ...(uid && post.authorId === uid ? [] : [{ label: 'Report', icon: <Flag className="h-5 w-5" />, danger: true, onSelect: () => (uid ? setReporting(true) : navigate('/login', { state: { from: { pathname: location.pathname } } })) }]),
          ]} />
        </span>
      </header>

      <h3 className="mb-1 text-[17px] font-semibold leading-snug text-ink">
        <Link to={detailUrl} onClick={(e) => { stop(e); if (uid) recordInteraction(post.id, 'click'); }}>{post.title}</Link>
      </h3>
      {post.content && (
        <p className={`whitespace-pre-line text-[14px] leading-normal text-ink-muted ${expanded ? '' : 'line-clamp-3'}`}>{post.content}</p>
      )}
      {isLong && !expanded && (
        <button type="button" onClick={(e) => { stop(e); setExpanded(true); }} className="mt-0.5 text-[13px] font-semibold text-brand">
          Read more
        </button>
      )}

      {post.images && post.images.length > 0 && <div className="mt-3"><PhotoGrid images={post.images} /></div>}

      <PostActions sparks={sparks} sparked={sparked} poofed={poofed} commentCount={post.commentCount}
        onSpark={() => vote('up')} onPoof={() => vote('down')} onRepost={repost} onShare={share} commentHref={detailUrl} />
      {reporting && <span onClick={stop}><ReportSheet open onClose={() => setReporting(false)} itemType="post" itemId={post.id} title="Report post" /></span>}
    </article>
  );
}

export const PostCard = React.memo(PostCardImpl);
