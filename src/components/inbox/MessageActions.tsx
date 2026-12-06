// The message menu (reactions, reply, copy, edit, delete, report) and the thread-side logic both chat pages share.
import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Copy, Flag, Pencil, Reply, Trash2 } from 'lucide-react';
import { mergeMessages, type ChatMessage } from '../../lib/inbox';
import { canDeleteForEveryone, canEdit, REACTIONS, toggleReaction } from '../../lib/messages';
import { trackEvent } from '../../lib/monitoring';
import { InboxService, type ThreadKind } from '../../services/inboxService';
import { ReportSheet } from '../communities/ReportSheet';
import { jumpTo, type MessageHandlers } from './thread';

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');

export function MessageActions({ m, isAdmin, canWrite, onClose, onReply, onCopy, onEdit, onDelete, onReact, onReport }: {
  m: ChatMessage; isAdmin: boolean; canWrite: boolean; onClose: () => void;
  onReply: () => void; onCopy: () => void; onEdit: () => void; onDelete: (scope: 'me' | 'everyone') => void; onReact: (emoji: string) => void; onReport: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>('button')?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); back?.focus?.(); };
  }, []);
  const live = !m.deleted && !m.pending;
  const mine = m.reactions?.find((r) => r.mine)?.emoji;
  const act = (f: () => void) => () => { onClose(); f(); };
  const items: { label: string; icon: ReactNode; run: () => void; danger?: boolean }[] = [
    ...(live && canWrite ? [{ label: 'Reply', icon: <Reply className="h-5 w-5" />, run: onReply }] : []),
    ...(live ? [{ label: 'Copy', icon: <Copy className="h-5 w-5" />, run: onCopy }] : []),
    ...(canWrite && canEdit(m) ? [{ label: 'Edit', icon: <Pencil className="h-5 w-5" />, run: onEdit }] : []),
    ...(canDeleteForEveryone(m, isAdmin) ? [{ label: 'Delete for everyone', icon: <Trash2 className="h-5 w-5" />, run: () => onDelete('everyone'), danger: true }] : []),
    ...(!m.pending ? [{ label: 'Delete for me', icon: <Trash2 className="h-5 w-5" />, run: () => onDelete('me'), danger: true }] : []),
    ...(live && !m.mine ? [{ label: 'Report', icon: <Flag className="h-5 w-5" />, run: onReport, danger: true }] : []),
  ];
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/30 md:items-center md:p-4" onClick={onClose}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label="Message actions" onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-2xl bg-surface pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-modal md:max-w-xs md:rounded-2xl md:pb-2">
        <p className="line-clamp-2 border-b border-line px-4 py-3 text-[13px] text-ink-muted">{m.deleted ? 'Deleted message' : m.content}</p>
        {live && canWrite && (
          <div role="group" aria-label="React" className="flex justify-between gap-1 border-b border-line px-3 py-2">
            {REACTIONS.map((e) => (
              <button key={e} type="button" onClick={act(() => onReact(e))} aria-label={`React ${e}`} aria-pressed={mine === e}
                className={`grid h-11 w-11 place-items-center rounded-full text-[24px] transition-transform hover:bg-canvas active:scale-90 focus-visible:outline-2 focus-visible:outline-brand ${mine === e ? 'bg-brand-soft' : ''}`}>{e}</button>
            ))}
          </div>
        )}
        <ul className="py-1">
          {items.map((it) => (
            <li key={it.label}>
              <button type="button" onClick={act(it.run)}
                className={`flex min-h-12 w-full items-center gap-3 px-4 text-left text-[15px] hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none ${it.danger ? 'text-danger' : 'text-ink'}`}>
                <span aria-hidden>{it.icon}</span>{it.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}

type Page = { messages: ChatMessage[]; hasMore: boolean };

/** Reply/edit state, the menu, optimistic reactions and jump-to-original for one thread. */
export function useMessageActions({ kind, threadId, queryKey, isAdmin, canWrite, older, setOlder, setOlderMore, hasMore, firstId, loadPage, refetch, box, report }: {
  kind: ThreadKind; threadId: string; queryKey: QueryKey; isAdmin: boolean; canWrite: boolean;
  older: ChatMessage[]; setOlder: Dispatch<SetStateAction<ChatMessage[]>>; setOlderMore: (v: boolean) => void;
  hasMore: boolean; firstId: string | undefined; loadPage: (before: string) => Promise<Page>;
  refetch: () => unknown; box: { current: HTMLElement | null };
  report: (m: ChatMessage, reason: string, note?: string) => Promise<unknown>;
}) {
  const qc = useQueryClient();
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [menu, setMenu] = useState<ChatMessage | null>(null);
  const [reporting, setReporting] = useState<ChatMessage | null>(null);

  // older pages aren't polled, so a change is applied to both the cached latest page and them
  const patch = (mid: string, f: (m: ChatMessage) => ChatMessage | null) => {
    const apply = (list: ChatMessage[]) => list.flatMap((x) => (x.id === mid ? (f(x) ?? []) : [x]));
    qc.setQueryData<Page>(queryKey, (p) => (p ? { ...p, messages: apply(p.messages) } : p));
    if (older.some((x) => x.id === mid)) setOlder(apply);
  };

  const react = async (m: ChatMessage, emoji: string) => {
    const off = m.reactions?.find((r) => r.mine)?.emoji === emoji;
    patch(m.id, (x) => ({ ...x, reactions: toggleReaction(x.reactions ?? [], emoji) }));
    trackEvent('message_react', { emoji });
    try { await (off ? InboxService.unreact(kind, threadId, m.id) : InboxService.react(kind, threadId, m.id, emoji)); } catch (e) { toast.error(errText(e)); }
    void refetch();
  };
  const remove = async (m: ChatMessage, scope: 'me' | 'everyone') => {
    if (scope === 'everyone' && !window.confirm('Delete this message for everyone?')) return;
    try {
      await InboxService.deleteMessage(kind, threadId, m.id, scope);
      patch(m.id, (x) => (scope === 'me' ? null : { ...x, content: '', deleted: true, deletedByAdmin: !x.mine, reactions: [] }));
      trackEvent('message_delete', { scope });
      if (replyTo?.id === m.id) setReplyTo(null);
      if (editing?.id === m.id) setEditing(null);
      void refetch();
    } catch (e) { toast.error(errText(e)); }
  };
  const saveEdit = async (text: string) => {
    if (!editing) return false;
    try {
      await InboxService.editMessage(kind, threadId, editing.id, text);
      patch(editing.id, (x) => ({ ...x, content: text, editedAt: new Date().toISOString() }));
      trackEvent('message_edit');
      setEditing(null);
      void refetch();
      return true;
    } catch (e) { toast.error(errText(e)); return false; }
  };
  const copy = async (m: ChatMessage) => {
    try { await navigator.clipboard.writeText(m.content); toast.success('Copied'); } catch { toast.error("Couldn't copy"); }
  };
  // the original isn't loaded: fetch up to 5 older pages looking for it
  const onMissing = async (target: string) => {
    let first = firstId, more = hasMore, got: ChatMessage[] = [];
    try {
      for (let i = 0; i < 5 && more && first; i++) {
        const p = await loadPage(first);
        got = mergeMessages(p.messages, got);
        first = p.messages[0]?.id; more = p.hasMore;
        if (p.messages.some((x) => x.id === target)) break;
      }
    } catch (e) { toast.error(errText(e)); }
    if (got.length) { setOlder((o) => mergeMessages(got, o)); setOlderMore(more); }
    if (got.some((x) => x.id === target)) setTimeout(() => box.current && jumpTo(box.current, target), 60);
    else toast('Message is too far back');
  };

  const startReply = (m: ChatMessage) => { setEditing(null); setReplyTo(m); };
  const handlers: MessageHandlers = {
    onReact: canWrite ? (m, e) => void react(m, e) : undefined,
    onOpenMenu: setMenu,
    onReply: canWrite ? startReply : undefined,
    onMissing: (id) => void onMissing(id),
  };
  const ui = (
    <>
      {menu && (
        <MessageActions m={menu} isAdmin={isAdmin} canWrite={canWrite} onClose={() => setMenu(null)}
          onReply={() => startReply(menu)} onCopy={() => void copy(menu)} onEdit={() => { setReplyTo(null); setEditing(menu); }}
          onDelete={(s) => void remove(menu, s)} onReact={(e) => void react(menu, e)} onReport={() => setReporting(menu)} />
      )}
      {reporting && (
        <ReportSheet open onClose={() => setReporting(null)} itemType="user" itemId="" title={`Report ${reporting.senderName ?? 'message'}`}
          onSubmit={(reason, note) => report(reporting, reason, note)} />
      )}
    </>
  );
  return { replyTo, setReplyTo, editing, setEditing, saveEdit, handlers, ui };
}
