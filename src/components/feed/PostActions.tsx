import React from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Repeat2, Share2, Sparkles, Wind } from 'lucide-react';

// One compact pill per action, same height and spacing everywhere (feed cards and the post page).
const pill = 'inline-flex h-8 items-center gap-1.5 rounded-full bg-line/60 px-3 text-[12px] font-semibold tabular-nums text-ink transition-colors hover:bg-line focus-visible:outline-2 focus-visible:outline-brand';
const voteBtn = 'grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-black/10 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-brand';
const icon = 'h-4 w-4';

type Props = {
  sparks: number; sparked: boolean; poofed: boolean; commentCount: number;
  onSpark: () => void; onPoof: () => void; onShare: () => void;
  onRepost?: () => void; commentHref?: string; onComment?: () => void;
};

/** Shared reaction bar: [▲ count ▼] [comments] [repost] [share]. Spark = upvote, Poof = private downvote (only lowers ranking). */
export function PostActions({ sparks, sparked, poofed, commentCount, onSpark, onPoof, onShare, onRepost, commentHref, onComment }: Props) {
  const comment = <><MessageCircle className={icon} aria-hidden />{commentCount}</>;
  const commentLabel = `${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`;

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      {/* MCG's own reaction: Spark (with count) and a private Poof, not an up/down arrow pair */}
      <div role="group" aria-label="React" className="inline-flex h-8 items-center rounded-full bg-line/60 text-[12px] font-semibold tabular-nums text-ink">
        <button type="button" onClick={onSpark} aria-pressed={sparked} aria-label={`Spark, ${sparks} ${sparks === 1 ? 'spark' : 'sparks'}`} title="Spark: useful"
          className={`inline-flex h-8 items-center gap-1.5 rounded-full pl-3 pr-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-brand ${sparked ? 'bg-brand-soft text-brand' : 'hover:bg-line'}`}>
          <Sparkles key={sparked ? 'on' : 'off'} className={`${icon} ${sparked ? 'mcg-pop fill-current' : ''}`} aria-hidden />
          {sparks}<span className="hidden min-[400px]:inline">Spark</span>
        </button>
        <span className="h-4 w-px bg-ink-muted/30" aria-hidden />
        <button type="button" onClick={onPoof} aria-pressed={poofed} aria-label="Poof (not useful)" title="Poof: not useful, only lowers ranking"
          className={`${voteBtn} ${poofed ? 'text-brand' : 'text-ink-muted'}`}>
          <Wind className={icon} aria-hidden />
        </button>
      </div>
      {commentHref
        ? <Link to={commentHref} className={pill} aria-label={commentLabel}>{comment}</Link>
        : <button type="button" onClick={onComment} className={pill} aria-label={commentLabel}>{comment}</button>}
      {onRepost && (
        <button type="button" onClick={onRepost} title="Repost to your feed" aria-label="Repost" className={pill}>
          <Repeat2 className={icon} aria-hidden /><span className="hidden sm:inline">Repost</span>
        </button>
      )}
      <button type="button" onClick={onShare} aria-label="Share" className={pill}>
        <Share2 className={icon} aria-hidden /><span className="hidden min-[400px]:inline">Share</span>
      </button>
    </div>
  );
}
