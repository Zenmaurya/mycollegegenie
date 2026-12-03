import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowBigDown, ArrowBigUp, MessageCircle, Repeat2, Share2 } from 'lucide-react';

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
      <div role="group" aria-label="Vote"
        className={`inline-flex h-8 items-center rounded-full text-[12px] font-semibold tabular-nums transition-colors ${sparked ? 'bg-brand text-white' : 'bg-line/60 text-ink'}`}>
        <button type="button" onClick={onSpark} aria-pressed={sparked} aria-label="Spark (upvote)" title="Spark" className={voteBtn}>
          <ArrowBigUp className={`${icon} ${sparked ? 'fill-current' : ''}`} aria-hidden />
        </button>
        <span className="min-w-[1.5ch] text-center" aria-label={`${sparks} ${sparks === 1 ? 'spark' : 'sparks'}`}>{sparks}</span>
        <button type="button" onClick={onPoof} aria-pressed={poofed} aria-label="Poof (not useful)" title="Poof: not useful" className={voteBtn}>
          <ArrowBigDown className={`${icon} ${poofed ? 'fill-current' : ''}`} aria-hidden />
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
