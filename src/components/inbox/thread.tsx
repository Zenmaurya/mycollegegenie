// The parts a 1:1 conversation and a group thread share: full-height layout, header, message list, composer.
import React, { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, CheckCheck, ChevronDown, Clock3, SendHorizontal, SmilePlus, X } from 'lucide-react';
import { clusterPos, groupByDay, isEmojiOnly, linkParts, MAX_MESSAGE, type ChatMessage } from '../../lib/inbox';
import { DELETED_TEXT, insertMention, mentionParts, mentionQuery, REMOVED_TEXT } from '../../lib/messages';
import { Avatar } from '../ui/Avatar';

export function useIsDesktop() {
  const mq = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches;
  const [on, setOn] = useState(mq);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 768px)');
    const f = () => setOn(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return on;
}

/** Keeps the list pinned to the newest message unless the reader scrolled up; keeps their place when older messages load above. */
export function useChatScroll(firstId: string | undefined, lastId: string | undefined, lastMine: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const prev = useRef<{ first?: string; height: number }>({ height: 0 });
  const [away, setAway] = useState(false);
  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setAway(!atBottom.current);
  };
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const p = prev.current;
    if (p.first && firstId !== p.first && p.height) el.scrollTop += el.scrollHeight - p.height; // an older page was added on top
    else if (lastId && (atBottom.current || lastMine)) el.scrollTop = el.scrollHeight;
    prev.current = { first: firstId, height: el.scrollHeight };
  }, [firstId, lastId, lastMine]);
  const toBottom = () => box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' });
  return { box, onScroll, away, toBottom };
}

/** Shows my message at once with a clock; it is swapped for the server copy once `send` (which must refetch) resolves. */
export function usePendingSend() {
  const [pending, setPending] = useState<ChatMessage[]>([]);
  const run = async (text: string, send: () => Promise<boolean>) => {
    const m: ChatMessage = { id: `tmp-${Date.now()}`, mine: true, content: text, is_system: false, created_at: new Date().toISOString(), pending: true };
    setPending((p) => [...p, m]);
    try { return await send(); } finally { setPending((p) => p.filter((x) => x.id !== m.id)); }
  };
  return { pending, run };
}

/** Full-height chat column: the window never scrolls, only the message list does. */
export const threadShell = 'flex h-[100dvh] flex-col md:h-[calc(100dvh-56px)]';

export function ThreadHeader({ avatar, title, subtitle, to, onTitleClick, actions }: {
  avatar: React.ReactNode; title: string; subtitle?: React.ReactNode; to?: string; onTitleClick?: () => void; actions?: React.ReactNode;
}) {
  const inner = (
    <>
      {avatar}
      <span className="min-w-0">
        <span className="block truncate text-[16px] font-semibold leading-tight text-ink">{title}</span>
        {subtitle && <span className="block truncate text-[12.5px] leading-tight text-ink-muted">{subtitle}</span>}
      </span>
    </>
  );
  const cls = 'flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg pr-2 text-left focus-visible:outline-2 focus-visible:outline-brand';
  return (
    <header className="z-10 flex h-[60px] shrink-0 items-center gap-1 border-b border-line bg-surface px-2 md:px-4">
      <Link to="/inbox" aria-label="Back to inbox" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand md:hidden"><ArrowLeft className="h-5 w-5" aria-hidden /></Link>
      {to ? <Link to={to} className={cls}>{inner}</Link> : onTitleClick ? <button type="button" onClick={onTitleClick} className={cls}>{inner}</button> : <div className={cls}>{inner}</div>}
      {actions}
    </header>
  );
}

/** The scrolling message area with a "jump to latest" button. */
export function ThreadBody({ scroll, children }: { scroll: ReturnType<typeof useChatScroll>; children: React.ReactNode }) {
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroll.box} onScroll={scroll.onScroll} data-thread-scroll className="h-full overflow-y-auto overscroll-contain bg-canvas px-3 py-3 md:px-6">{children}</div>
      {scroll.away && (
        <button type="button" onClick={scroll.toBottom} aria-label="Jump to latest message"
          className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink shadow-card hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand">
          <ChevronDown className="h-5 w-5" aria-hidden />
        </button>
      )}
    </div>
  );
}

export function Dock({ children }: { children: React.ReactNode }) {
  return <div className="shrink-0 border-t border-line bg-surface px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-4">{children}</div>;
}

export interface Mentionable { username: string; displayName: string; photoUrl: string | null }

export function Composer({ onSend, reason, desktop, replyTo, onCancelReply, editing, onCancelEdit, onSaveEdit, mentionables }: {
  onSend: (text: string) => Promise<boolean>; reason: string | null; desktop: boolean;
  replyTo?: ChatMessage | null; onCancelReply?: () => void;
  editing?: ChatMessage | null; onCancelEdit?: () => void; onSaveEdit?: (text: string) => Promise<boolean>;
  mentionables?: Mentionable[];
}) {
  const [text, setText] = useState('');
  const [caret, setCaret] = useState(0);
  const [pick, setPick] = useState(0);
  const ta = useRef<HTMLTextAreaElement>(null);
  const draft = useRef<string | null>(null); // the unsent text, put back when an edit ends
  const trimmed = text.trim();
  const off = !!reason;
  useLayoutEffect(() => { // grow with the text, up to about 5 lines
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [text]);
  // starting an edit loads the message text; ending it restores the draft
  useEffect(() => {
    if (editing) { if (draft.current === null) draft.current = text; setText(editing.content); }
    else if (draft.current !== null) { setText(draft.current); draft.current = null; }
    if (editing || replyTo) ta.current?.focus();
  }, [editing?.id, replyTo?.id]);

  const q = mentionables?.length ? mentionQuery(text, caret) : null;
  const lc = q?.query.toLowerCase() ?? '';
  const matches = q ? mentionables!.filter((p) => p.username.toLowerCase().startsWith(lc) || p.displayName.toLowerCase().startsWith(lc)).slice(0, 6) : [];
  const choose = (p: Mentionable) => {
    if (!q) return;
    const r = insertMention(text, q.start, caret, p.username);
    setText(r.text); setCaret(r.caret); setPick(0);
    requestAnimationFrame(() => { ta.current?.focus(); ta.current?.setSelectionRange(r.caret, r.caret); });
  };
  const cancel = () => (editing ? onCancelEdit?.() : onCancelReply?.());

  const submit = async () => {
    if (!trimmed || off) return;
    if (editing) {
      if (trimmed === editing.content.trim()) { onCancelEdit?.(); return; }
      if (await onSaveEdit?.(trimmed)) draft.current = ''; // saved: the edit bar closes and the box empties
      return;
    }
    setText(''); // cleared at once; put back if sending fails
    if (!(await onSend(trimmed))) setText((t) => t || trimmed);
  };
  const bar = editing ?? replyTo;
  return (
    <Dock>
      {reason && <p className="mb-2 text-center text-[13px] text-ink-muted">{reason}</p>}
      {bar && !off && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border-l-[3px] border-brand bg-canvas py-1 pl-2">
          <div className="min-w-0 flex-1 text-[13px] leading-[18px]">
            <span className="block font-semibold text-brand">{editing ? 'Edit message' : `Replying to ${replyTo!.mine ? 'yourself' : replyTo!.senderName ?? 'message'}`}</span>
            <span className="block truncate text-ink-muted">{bar.content}</span>
          </div>
          <button type="button" onClick={cancel} aria-label={editing ? 'Cancel edit' : 'Cancel reply'}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-line focus-visible:outline-2 focus-visible:outline-brand"><X className="h-4 w-4" aria-hidden /></button>
        </div>
      )}
      <div className="relative flex items-end gap-2">
        {matches.length > 0 && (
          <ul role="listbox" aria-label="Mention someone" className="absolute bottom-full left-0 z-20 mb-2 w-full max-w-xs overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-modal">
            {matches.map((p, i) => (
              <li key={p.username} role="option" aria-selected={i === pick}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)}
                  className={`flex min-h-11 w-full items-center gap-2 px-3 text-left ${i === pick ? 'bg-canvas' : 'hover:bg-canvas'}`}>
                  <Avatar src={p.photoUrl} name={p.displayName} size="sm" />
                  <span className="min-w-0 truncate text-[14px] text-ink">{p.displayName} <span className="text-ink-muted">@{p.username}</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <textarea
          ref={ta} value={text} rows={1} maxLength={MAX_MESSAGE} disabled={off} aria-label="Message" enterKeyHint={desktop ? 'send' : 'enter'}
          placeholder={off ? 'Messaging is off' : mentionables?.length ? 'Message (type @ to mention)' : 'Message'}
          onChange={(e) => { setText(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); setPick(0); }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
          onKeyDown={(e) => {
            if (matches.length) {
              if (e.key === 'ArrowDown') { e.preventDefault(); setPick((i) => (i + 1) % matches.length); return; }
              if (e.key === 'ArrowUp') { e.preventDefault(); setPick((i) => (i - 1 + matches.length) % matches.length); return; }
              if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(matches[Math.min(pick, matches.length - 1)]); return; }
            }
            if (e.key === 'Escape' && bar) { e.preventDefault(); cancel(); return; }
            if (desktop && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); }
          }}
          className="min-h-11 flex-1 resize-none rounded-[22px] border border-line bg-canvas px-4 py-[10px] text-[15px] leading-[22px] text-ink placeholder:text-ink-muted focus:border-brand/60 focus:outline-none focus-visible:outline-none disabled:opacity-60"
        />
        <button type="button" onMouseDown={(e) => e.preventDefault() /* keep the keyboard open */} onClick={() => void submit()} disabled={!trimmed || off} aria-label={editing ? 'Save edit' : 'Send message'}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white transition-[transform,background-color] hover:bg-brand-hover active:scale-95 disabled:bg-line disabled:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
          {editing ? <Check className="h-5 w-5" aria-hidden /> : <SendHorizontal className="h-5 w-5" aria-hidden />}
        </button>
      </div>
      {text.length > MAX_MESSAGE - 200 && <p className="mt-1 text-right text-[12px] text-ink-muted">{text.length}/{MAX_MESSAGE}</p>}
    </Dock>
  );
}

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
// one steady colour per group member name, like Telegram
const NAME_COLORS = ['#E5484D', '#0D74CE', '#2B9A66', '#D9600F', '#8E4EC6', '#0E8A7E'];
const nameColor = (n: string) => NAME_COLORS[[...n].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % NAME_COLORS.length];

/** Scrolls a loaded message into view and flashes it; false when it isn't on the loaded pages. */
export function jumpTo(box: HTMLElement, id: string): boolean {
  const li = box.querySelector<HTMLElement>(`[data-mid="${CSS.escape(id)}"]`);
  const bubble = li?.querySelector<HTMLElement>('[data-bubble]');
  if (!li || !bubble) return false;
  li.scrollIntoView({ block: 'center', behavior: 'smooth' });
  bubble.classList.add('ring-2', 'ring-brand', 'ring-offset-2', 'ring-offset-canvas');
  setTimeout(() => bubble.classList.remove('ring-2', 'ring-brand', 'ring-offset-2', 'ring-offset-canvas'), 1200);
  return true;
}

function Text({ content, names, mine }: { content: string; names?: Set<string>; mine: boolean }) {
  return <>{linkParts(content).map((p, i) => (p.href
    ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all underline underline-offset-2">{p.text}</a>
    : <Fragment key={i}>{names?.size
      ? mentionParts(p.text, names).map((q, j) => (q.mention
        ? <span key={j} className={`font-semibold ${mine ? 'underline underline-offset-2' : 'text-brand'}`}>{q.text}</span>
        : <Fragment key={j}>{q.text}</Fragment>))
      : p.text}</Fragment>))}</>;
}

function Status({ m, seen }: { m: ChatMessage; seen?: boolean }) {
  if (!m.mine) return null;
  if (m.pending) return <><Clock3 className="h-3 w-3" aria-hidden /><span className="sr-only">Sending</span></>;
  if (seen === undefined) return null; // groups have no read receipts
  return seen
    ? <><CheckCheck className="h-3.5 w-3.5 text-sky-300" aria-hidden /><span className="sr-only">Seen</span></>
    : <><Check className="h-3.5 w-3.5" aria-hidden /><span className="sr-only">Sent</span></>;
}

export interface MessageHandlers {
  mentionNames?: Set<string>;
  onReact?: (m: ChatMessage, emoji: string) => void;
  onOpenMenu?: (m: ChatMessage) => void;
  onReply?: (m: ChatMessage) => void;
  /** The replied-to message isn't on the loaded pages. */
  onMissing?: (id: string) => void;
}

const SWIPE = 56;
const PRESS_MS = 450;

/** Long-press opens the menu, a right swipe replies; vertical moves stay scrolling. */
function useGestures(m: ChatMessage, h: MessageHandlers) {
  const st = useRef<{ x: number; y: number; dx: number; timer?: number; el?: HTMLElement; off?: boolean } | null>(null);
  const reset = () => {
    const s = st.current;
    if (!s) return;
    clearTimeout(s.timer);
    if (s.el) { s.el.style.transition = 'transform 150ms'; s.el.style.transform = ''; }
    st.current = null;
  };
  if (m.pending || m.is_system) return {};
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') return;
      const el = e.currentTarget;
      st.current = { x: e.clientX, y: e.clientY, dx: 0, el, timer: window.setTimeout(() => { reset(); h.onOpenMenu?.(m); }, PRESS_MS) };
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const s = st.current;
      if (!s || s.off) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) clearTimeout(s.timer);
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s.off = true; return reset(); }
      if (!h.onReply || m.deleted) return;
      s.dx = Math.max(0, dx);
      if (s.el) { s.el.style.transition = ''; s.el.style.transform = `translateX(${Math.min(s.dx, 72)}px)`; }
    },
    onPointerUp: () => { const fire = (st.current?.dx ?? 0) > SWIPE; reset(); if (fire) h.onReply?.(m); },
    onPointerCancel: reset,
    onContextMenu: (e: React.MouseEvent) => { if (h.onOpenMenu) { e.preventDefault(); h.onOpenMenu(m); } },
  };
}

function MessageRow({ m, top, bottom, group, seen, h }: { m: ChatMessage; top: boolean; bottom: boolean; group?: boolean; seen?: boolean; h: MessageHandlers }) {
  const gestures = useGestures(m, h);
  const big = !m.deleted && !m.replyTo && isEmojiOnly(m.content);
  const metaInner = <>{m.editedAt && !m.deleted && <span className="mr-1">edited</span>}{time(m.created_at)}<Status m={m} seen={seen} /></>;
  const metaCls = 'inline-flex items-center gap-0.5 whitespace-nowrap text-[11px] leading-none';
  const meta = <span className={`${metaCls} text-ink-muted`}>{metaInner}</span>;
  // the corners facing the sender's other messages are tight, the outer ones round
  const r = m.mine
    ? `rounded-[18px] ${top ? 'rounded-tr-[5px]' : ''} ${bottom ? 'rounded-br-[5px]' : ''}`
    : `rounded-[18px] ${top ? 'rounded-tl-[5px]' : ''} ${bottom ? 'rounded-bl-[5px]' : ''}`;
  const tone = m.deleted
    ? 'border border-line/60 bg-surface text-ink-muted italic'
    : m.mine ? 'bg-brand text-white'
    : m.mentionsMe ? 'border border-brand/30 bg-brand/10 text-ink' : 'border border-line/60 bg-surface text-ink';
  const onMeta = m.mine && !m.deleted ? 'text-white/75' : 'text-ink-muted';
  const reply = m.replyTo;
  const jump = (e: React.MouseEvent<HTMLElement>, id: string) => {
    e.stopPropagation();
    const box = e.currentTarget.closest<HTMLElement>('[data-thread-scroll]');
    if (!box || !jumpTo(box, id)) h.onMissing?.(id);
  };
  const reactions = m.reactions ?? [];
  const menuBtn = h.onOpenMenu && !m.pending && (
    <button type="button" onClick={() => h.onOpenMenu!(m)} aria-label="Message actions"
      className="hidden h-7 w-7 shrink-0 place-items-center self-center rounded-full text-ink-muted opacity-0 transition-opacity hover:bg-surface group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand md:grid">
      <SmilePlus className="h-4 w-4" aria-hidden />
    </button>
  );
  return (
    <li data-mid={m.id} className={`group flex flex-col ${m.mine ? 'items-end' : 'items-start'} ${top ? 'mt-0.5' : 'mt-2'} ${m.pending ? 'opacity-80' : ''}`}>
      {group && !m.mine && m.senderName && !top && <span className="mb-0.5 px-3 text-[12px] font-semibold" style={{ color: nameColor(m.senderName) }}>{m.senderName}</span>}
      <div className={`flex w-full items-center gap-1 ${m.mine ? 'flex-row-reverse' : ''}`}>
        {big ? (
          <div data-bubble {...gestures} className={`touch-pan-y select-none px-1 text-[40px] leading-[1.15] ${r} ${m.mine ? 'text-right' : ''}`}>{m.content}<span className="mt-0.5 block">{meta}</span></div>
        ) : (
          <div data-bubble {...gestures} className={`relative max-w-[78%] touch-pan-y whitespace-pre-wrap break-words px-3 py-[7px] text-[15px] leading-[21px] md:max-w-[65%] md:select-text ${r} ${tone}`}>
            {reply && (
              <button type="button" onClick={(e) => jump(e, reply.id)}
                className={`mb-1 block w-full min-w-0 rounded-lg border-l-[3px] px-2 py-1 text-left text-[13px] leading-[18px] ${m.mine ? 'border-white/70 bg-white/15' : 'bg-canvas'}`}
                style={!m.mine && reply.senderName ? { borderLeftColor: nameColor(reply.senderName) } : undefined}>
                {reply.unavailable
                  ? <span className="italic opacity-80">Original message unavailable</span>
                  : <>
                      <span className="block truncate font-semibold" style={!m.mine && reply.senderName ? { color: nameColor(reply.senderName) } : undefined}>{reply.senderName ?? 'Message'}</span>
                      <span className={`line-clamp-2 ${reply.deleted ? 'italic opacity-80' : 'opacity-90'}`}>{reply.deleted ? DELETED_TEXT : reply.snippet}</span>
                    </>}
              </button>
            )}
            {m.deleted ? (m.deletedByAdmin ? REMOVED_TEXT : DELETED_TEXT) : <Text content={m.content} names={h.mentionNames} mine={m.mine} />}
            {/* invisible copy reserves room on the last line; the visible one sits in the corner (WhatsApp layout) */}
            <span aria-hidden className={`${metaCls} invisible ml-2 align-bottom`}>{metaInner}</span>
            <span className={`${metaCls} absolute bottom-[7px] right-3 ${onMeta}`}>{metaInner}</span>
          </div>
        )}
        {menuBtn}
      </div>
      {reactions.length > 0 && (
        <div className={`relative z-[1] -mt-1.5 flex min-h-6 flex-wrap gap-1 px-2 ${m.mine ? 'justify-end' : ''}`}>
          {reactions.map((x) => (
            <button key={x.emoji} type="button" disabled={!h.onReact || m.deleted} onClick={() => h.onReact?.(m, x.emoji)}
              title={x.names?.length ? x.names.join(', ') : undefined}
              aria-label={`${x.emoji} ${x.count}${x.mine ? ', including you' : ''}`} aria-pressed={x.mine}
              className={`inline-flex h-6 items-center gap-0.5 rounded-full border px-1.5 text-[12px] leading-none shadow-sm ${x.mine ? 'border-brand/50 bg-brand/10 text-brand' : 'border-line bg-surface text-ink'} focus-visible:outline-2 focus-visible:outline-brand`}>
              <span>{x.emoji}</span>{x.count > 1 && <span className="tabular-nums">{x.count}</span>}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

/** Messages grouped by day (sticky date pill) and by sender runs, WhatsApp-style time and ticks inside each bubble. */
export function MessageList({ messages, seenAt, group, ...h }: { messages: ChatMessage[]; seenAt?: string | null; group?: boolean } & MessageHandlers) {
  const seen = (m: ChatMessage) => (group ? undefined : !!seenAt && new Date(seenAt) >= new Date(m.created_at));
  return (
    <>
      {groupByDay(messages).map((d) => (
        <section key={d.key} aria-label={d.label}>
          <div className="sticky top-0 z-[2] flex justify-center py-2">
            <span className="rounded-full bg-surface/90 px-3 py-1 text-[12px] font-medium text-ink-muted shadow-sm backdrop-blur">{d.label}</span>
          </div>
          <ul>
            {d.items.map((m, i) => {
              if (m.is_system) {
                return <li key={m.id} className="my-2 flex justify-center"><span className="max-w-[85%] rounded-xl bg-surface/90 px-3 py-1.5 text-center text-[12.5px] text-ink-muted">{m.content.replace(/^System:\s*/, '')}</span></li>;
              }
              const { top, bottom } = clusterPos(d.items, i);
              return <Fragment key={m.id}><MessageRow m={m} top={top} bottom={bottom} group={group} seen={seen(m)} h={h} /></Fragment>;
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
