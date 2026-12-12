import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from '../../components/icons';
import { toast } from 'sonner';
import { UNREAD_KEY } from '../../hooks/useInboxBadge';
import { composerState, mergeMessages, type ChatMessage } from '../../lib/inbox';
import { Composer, Dock, MessageList, ThreadBody, ThreadHeader, threadShell, useChatScroll, useIsDesktop, usePendingSend } from '../../components/inbox/thread';
import { InboxService, type Conversation } from '../../services/inboxService';
import { useMessageActions } from '../../components/inbox/MessageActions';
import { trackEvent } from '../../lib/monitoring';
import { ReportSheet } from '../../components/communities/ReportSheet';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Menu } from '../../components/ui/Menu';
import { Skeleton } from '../../components/ui/skeleton';
import { CONVERSATIONS_KEY, InboxPage } from '../InboxPage';

const status = (e: unknown) => (e as { status?: number }).status;
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
const listingHref = (l: NonNullable<Conversation['listing']>) => (l.type === 'stay' ? `/stays/${encodeURIComponent(l.id)}` : l.type === 'exchange' ? `/exchange/${encodeURIComponent(l.id)}` : '/stays');

function Conversation_({ id }: { id: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [olderMore, setOlderMore] = useState<boolean | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [reporting, setReporting] = useState(false);

  const msgs = useQuery({ queryKey: ['inbox', 'messages', id], queryFn: () => InboxService.messages(id), refetchInterval: (q) => (q.state.status === 'error' ? false : 5000), refetchIntervalInBackground: false, retry: false, staleTime: 0 });
  const page = msgs.data;
  const c = page?.conversation;
  const { pending, run: runSend } = usePendingSend();
  const all = useMemo(() => mergeMessages(older, page?.messages ?? []), [older, page]);
  const shown = useMemo(() => [...all, ...pending], [all, pending]);
  const { role, reason } = composerState(page?.requestStatus ?? 'accepted', page?.youStarted ?? true, page?.canSend ?? { ok: true });
  const lastId = all[all.length - 1]?.id;
  const last = shown[shown.length - 1];
  const scroll = useChatScroll(shown[0]?.id, last?.id, !!last?.mine);
  const acts = useMessageActions({
    kind: 'dm', threadId: id, queryKey: ['inbox', 'messages', id], isAdmin: false, canWrite: role !== 'receiver' && !reason,
    older, setOlder, setOlderMore, hasMore: olderMore ?? page?.hasMore ?? false, firstId: all[0]?.id,
    loadPage: (before) => InboxService.messages(id, before), refetch: () => msgs.refetch(), box: scroll.box,
    report: (m, why, note) => InboxService.reportConversation(id, why, note, m.id),
  });

  useEffect(() => {
    if (!msgs.isSuccess) return;
    void qc.invalidateQueries({ queryKey: UNREAD_KEY });
    void qc.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
  }, [msgs.isSuccess, id, lastId, qc]); // a new last message (either side) can change the badge

  const refresh = () => { void msgs.refetch(); void qc.invalidateQueries({ queryKey: CONVERSATIONS_KEY }); void qc.invalidateQueries({ queryKey: UNREAD_KEY }); };
  const send = useMutation({ mutationFn: ({ text, replyToId }: { text: string; replyToId?: string }) => InboxService.send(id, text, replyToId) });
  const onSend = (text: string) => runSend(text, async () => {
    const replyToId = acts.replyTo?.id;
    try {
      await send.mutateAsync({ text, replyToId });
      if (replyToId) { trackEvent('message_reply'); acts.setReplyTo(null); }
      void qc.invalidateQueries({ queryKey: CONVERSATIONS_KEY }); await msgs.refetch(); return true;
    } catch (e) {
      if ((e as { data?: { injected?: boolean } }).data?.injected) refresh(); // the filter added a notice to the thread
      toast.error(errText(e));
      return false;
    }
  });

  const loadOlder = async () => {
    setLoadingOlder(true);
    try {
      const p = await InboxService.messages(id, all[0]?.id);
      setOlder((o) => mergeMessages(p.messages, o));
      setOlderMore(p.hasMore);
    } catch (e) { toast.error(errText(e)); } finally { setLoadingOlder(false); }
  };

  const run = useMutation({
    mutationFn: async (kind: 'accept' | 'decline' | 'block' | 'share') => {
      if (kind === 'accept') await InboxService.accept(id);
      else if (kind === 'decline') await InboxService.decline(id);
      else if (kind === 'block') await InboxService.blockConversation(id);
      else await InboxService.shareContact(id);
      return kind;
    },
    onSuccess: (kind) => {
      refresh();
      if (kind === 'decline' || kind === 'block') { toast.success(kind === 'block' ? 'Blocked. You can unblock in Settings.' : 'Request declined.'); navigate('/inbox'); }
      else if (kind === 'share') toast.success('Contact sharing unlocked.');
    },
    onError: (e) => { toast.error(errText(e)); if (status(e) === 409) refresh(); },
  });

  if (msgs.isLoading) return <div className={threadShell}><div className="h-[60px] border-b border-line bg-surface" /><div className="flex-1 space-y-3 bg-canvas p-4"><Skeleton className="h-9 w-1/2 rounded-2xl" /><Skeleton className="h-14 w-2/3 rounded-2xl" /><Skeleton className="ml-auto h-9 w-1/2 rounded-2xl" /></div></div>;
  if (msgs.isError && status(msgs.error) !== 404) return <EmptyState title="Could not load this chat" body="Check your connection and try again." action={<Button onClick={() => void msgs.refetch()}>Try again</Button>} />;
  if (msgs.isError || !page) return <EmptyState title="This conversation isn't available" body="It may have been removed." action={<Link to="/inbox" className="font-semibold text-brand hover:underline">Back to inbox</Link>} />;

  const other = c?.other;
  const name = other?.displayName || 'Student';
  const profile = other?.username ? `/u/${encodeURIComponent(other.username)}` : undefined;
  const items = [
    ...(profile ? [{ label: 'View profile', onSelect: () => navigate(profile) }] : []),
    { label: 'Report', onSelect: () => setReporting(true) },
    { label: 'Block', danger: true, onSelect: () => { if (window.confirm(`Block ${name}? They won't be able to message you.`)) run.mutate('block'); } },
  ];
  const hasMore = olderMore ?? page.hasMore;

  return (
    <div className={threadShell}>
      <ThreadHeader
        avatar={<Avatar src={other?.photoUrl} name={name} />}
        title={name} subtitle={other?.username ? `@${other.username}` : undefined} to={profile}
        actions={<>
          {page.kind === 'listing' && page.status === 'anonymous' && <Button size="sm" variant="secondary" loading={run.isPending && run.variables === 'share'} onClick={() => run.mutate('share')}>Share contact</Button>}
          <Menu label="Conversation options" items={items} />
        </>}
      />
      {c?.listing && (
        <Link to={listingHref(c.listing)} className="flex shrink-0 items-center gap-3 border-b border-line bg-surface px-4 py-2 hover:bg-canvas focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand">
          {c.listing.photo && <img src={c.listing.photo} alt="" className="h-9 w-9 rounded-md object-cover" />}
          <span className="min-w-0 flex-1 truncate text-[13px] text-ink"><span className="text-ink-muted">About </span>{c.listing.title ?? 'Listing'}</span>
        </Link>
      )}

      <ThreadBody scroll={scroll}>
        {hasMore
          ? <div className="flex justify-center py-1"><Button size="sm" variant="ghost" loading={loadingOlder} onClick={() => void loadOlder()}>Load earlier messages</Button></div>
          : (
            // start of the chat: who you are talking to, like Instagram
            <div className="flex flex-col items-center gap-1 pb-4 pt-6 text-center">
              <Avatar src={other?.photoUrl} name={name} size="lg" />
              <p className="mt-1 text-[16px] font-semibold text-ink">{name}</p>
              {other?.username && <p className="text-[13px] text-ink-muted">@{other.username}</p>}
              {profile && <Link to={profile} className="mt-2 inline-flex min-h-8 items-center rounded-full bg-line/60 px-3.5 text-[13px] font-semibold text-ink hover:bg-line">View profile</Link>}
            </div>
          )}
        {(page.requestStatus === 'pending' || page.kind === 'listing') && (
          <p role="note" className="mx-auto mb-2 flex max-w-md items-start gap-2 rounded-xl bg-surface px-3 py-2 text-[12.5px] text-ink-muted">
            <ShieldAlert className="mt-px h-4 w-4 shrink-0 text-brand" aria-hidden />Stay safe: never pay in advance or share OTPs, passwords or ID documents. Report anything that feels wrong.
          </p>
        )}
        {shown.length === 0 && <p className="py-4 text-center text-[14px] text-ink-muted">No messages yet. Say hi 👋</p>}
        <MessageList messages={shown} seenAt={page.seenAt} {...acts.handlers} />
      </ThreadBody>

      {role === 'receiver' ? (
        <Dock>
          <p className="mb-2 text-center text-[13px] text-ink-muted"><span className="font-semibold text-ink">{name}</span> wants to message you. They won't know you've seen it until you accept.</p>
          <div className="flex gap-2">
            <Button className="flex-1" variant="ghost" disabled={run.isPending} onClick={() => run.mutate('block')}><span className="text-danger">Block</span></Button>
            <Button className="flex-1" variant="secondary" disabled={run.isPending} onClick={() => run.mutate('decline')}>Decline</Button>
            <Button className="flex-1" loading={run.isPending && run.variables === 'accept'} onClick={() => run.mutate('accept')}>Accept</Button>
          </div>
        </Dock>
      ) : <Composer onSend={onSend} reason={reason} desktop={desktop} replyTo={acts.replyTo} onCancelReply={() => acts.setReplyTo(null)}
          editing={acts.editing} onCancelEdit={() => acts.setEditing(null)} onSaveEdit={acts.saveEdit} />}
      {acts.ui}
      {reporting && <ReportSheet open onClose={() => setReporting(false)} itemType="user" itemId="" title="Report user" onSubmit={(reason, note) => InboxService.reportConversation(id, reason, note)} />}
    </div>
  );
}

export function ConversationPage() {
  const { id = '' } = useParams();
  return (
    <div className="md:grid md:grid-cols-[360px_1fr]">
      <div className="hidden md:block md:h-[calc(100dvh-56px)] md:overflow-y-auto"><InboxPage embedded /></div>
      <div className="min-w-0 border-line md:border-l"><Fragment key={id}><Conversation_ id={id} /></Fragment></div>
    </div>
  );
}
