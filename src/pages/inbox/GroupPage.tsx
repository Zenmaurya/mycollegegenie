import { Fragment, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { UNREAD_KEY } from '../../hooks/useInboxBadge';
import { MAX_GROUP_NAME, mergeMessages, type ChatMessage } from '../../lib/inbox';
import { InboxService, type GroupMember, type GroupThread } from '../../services/inboxService';
import { ReportSheet } from '../../components/communities/ReportSheet';
import { Composer, Dock, MessageList, ThreadBody, ThreadHeader, threadShell, useChatScroll, useIsDesktop, usePendingSend } from '../../components/inbox/thread';
import { activityLine, policyBadge, type GroupInput } from '../../lib/groupDiscovery';
import { GroupSettingsFields } from '../../components/inbox/GroupSettingsFields';
import { trackEvent } from '../../lib/monitoring';
import { MemberPicker } from '../../components/inbox/pickers';
import { useMessageActions } from '../../components/inbox/MessageActions';
import { ForumService } from '../../services/forumService';
import { compressImage, isSupportedImageType } from '../../lib/compressImage';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Menu } from '../../components/ui/Menu';
import { Sheet } from '../../components/ui/Sheet';
import { Skeleton } from '../../components/ui/skeleton';
import { CONVERSATIONS_KEY, InboxPage } from '../InboxPage';

const status = (e: unknown) => (e as { status?: number } | null)?.status;
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
const HELLO = '👋 Hi everyone!';
const notAvailable = <EmptyState title="This group isn't available" body="You may no longer be a member." action={<Link to="/inbox" className="font-semibold text-brand hover:underline">Back to inbox</Link>} />;

/** Read-only view of a group I'm not in yet, with a Join bar. */
function GroupPreviewView({ id, onMember }: { id: string; onMember: () => void }) {
  const qc = useQueryClient();
  const [, setParams] = useSearchParams();
  const q = useQuery({ queryKey: ['inbox', 'group', id, 'preview'], queryFn: () => InboxService.groupPreview(id), retry: false });
  const p = q.data;
  const msgs = p?.messages ?? [];
  const scroll = useChatScroll(msgs[0]?.id, msgs[msgs.length - 1]?.id, false);
  useEffect(() => { if (status(q.error) === 409) onMember(); }, [q.error]); // joined meanwhile: show the real thread
  useEffect(() => { if (p) trackEvent('group_preview', { groupId: id }); }, [!!p, id]);
  const join = useMutation({
    mutationFn: () => InboxService.joinGroup(id),
    onSuccess: async () => {
      trackEvent('group_join', { source: 'preview', groupId: id });
      setParams({ joined: '1' }, { replace: true });
      await qc.invalidateQueries({ queryKey: ['inbox'] });
      onMember();
    },
    onError: (e) => toast.error(errText(e)),
  });

  if (q.isLoading) return <div className={threadShell}><div className="h-[60px] border-b border-line bg-surface" /><div className="flex-1 bg-canvas" /></div>;
  // 409: I'm a member after all; the thread is reloading, so keep the loading shell instead of flashing "not available"
  if (status(q.error) === 409) return <div className={threadShell}><div className="h-[60px] border-b border-line bg-surface" /><div className="flex-1 bg-canvas" /></div>;
  if (!p) return status(q.error) === 404 ? notAvailable
    : <EmptyState title="Could not load this group" body="Check your connection and try again." action={<Button onClick={() => void q.refetch()}>Try again</Button>} />;
  const g = p.group;
  const badge = policyBadge(g);
  return (
    <div className={threadShell}>
      <ThreadHeader avatar={g.photoUrl ? <Avatar src={g.photoUrl} name={g.name} /> : <GroupAvatar name={g.name} />} title={g.name} subtitle={activityLine(g)} />
      <ThreadBody scroll={scroll}>
        <div className="flex flex-col items-center gap-1 pb-4 pt-6 text-center">
          <GroupAvatar name={g.name} big />
          <p className="mt-1 text-[16px] font-semibold text-ink">{g.name}</p>
          {badge && <Badge tone="brand">{badge}</Badge>}
          {g.description && <p className="max-w-sm break-words text-[14px] text-ink">{g.description}</p>}
          <p className="text-[13px] text-ink-muted">{activityLine(g)}</p>
        </div>
        {msgs.length ? <MessageList messages={msgs} group /> : <p className="text-center text-[13px] text-ink-muted">No messages yet. Say hi once you join.</p>}
      </ThreadBody>
      <Dock>
        {p.canJoin
          ? <Button className="w-full" loading={join.isPending} onClick={() => join.mutate()}>Join group</Button>
          : <p className="py-2 text-center text-[14px] text-ink-muted">{p.reason ?? "You can't join this group."}</p>}
      </Dock>
    </div>
  );
}

function GroupInfoSheet({ id, thread, onClose, onChanged, onLeave, onReport }: {
  id: string; thread: GroupThread; onClose: () => void; onChanged: () => void; onLeave: () => void; onReport: (member: GroupMember | null) => void;
}) {
  const { group, members } = thread;
  const admin = group.myRole === 'admin';
  const [name, setName] = useState(group.name);
  const [adding, setAdding] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const initial: GroupInput = { name: group.name, description: group.description ?? '', category: group.category ?? '', joinPolicy: group.joinPolicy, communityId: group.communityId ?? undefined };
  const [settings, setSettings] = useState<GroupInput>(initial);
  const options = useQuery({ queryKey: ['inbox', 'policy-options'], queryFn: InboxService.policyOptions, staleTime: 60_000, enabled: admin });
  const act = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: onChanged,
    onError: (e) => toast.error(errText(e)),
  });
  const rename = (e: FormEvent) => { e.preventDefault(); if (name.trim() && name.trim() !== group.name) act.mutate(() => InboxService.updateGroup(id, { name: name.trim() })); };
  // send only what changed: re-sending a society policy I don't run would be refused
  const changes: Partial<GroupInput> = {};
  if ((settings.description ?? '').trim() !== (initial.description ?? '').trim()) changes.description = (settings.description ?? '').trim();
  if (settings.category !== initial.category) changes.category = settings.category;
  if (settings.joinPolicy !== initial.joinPolicy || settings.communityId !== initial.communityId) Object.assign(changes, { joinPolicy: settings.joinPolicy, communityId: settings.communityId });
  const dirty = Object.keys(changes).length > 0;
  const saveSettings = () => act.mutate(() => InboxService.updateGroup(id, changes));
  const add = () => act.mutate(async () => { await InboxService.addMembers(id, ids); setIds([]); setAdding(false); });
  const setPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!isSupportedImageType(file.type)) { toast.error('Use a JPG, PNG or WebP photo'); return; }
    act.mutate(async () => { await InboxService.updateGroup(id, { photoUrl: await ForumService.uploadPostImage(await compressImage(file, 512)) }); toast.success('Group photo updated'); });
  };

  const memberMenu = (m: GroupMember) => [
    ...(admin && m.role !== 'admin' ? [{ label: 'Make admin', onSelect: () => act.mutate(() => InboxService.makeAdmin(id, m.id)) }] : []),
    ...(admin ? [{ label: 'Remove from group', danger: true, onSelect: () => { if (window.confirm(`Remove ${m.displayName} from the group?`)) act.mutate(() => InboxService.removeMember(id, m.id)); } }] : []),
    { label: 'Report', onSelect: () => onReport(m) },
  ];

  if (adding) {
    return (
      <Sheet open onClose={() => setAdding(false)} title="Add people">
        <div className="min-h-0 flex-1 overflow-y-auto p-4"><MemberPicker groupId={id} selected={ids} onChange={setIds} /></div>
        <div className="border-t border-line p-3"><Button className="w-full" disabled={!ids.length} loading={act.isPending} onClick={add}>{ids.length ? `Add ${ids.length}` : 'Add'}</Button></div>
      </Sheet>
    );
  }
  return (
    <Sheet open onClose={onClose} title="Group info">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <div className="flex flex-col items-center gap-2">
          {group.photoUrl ? <Avatar src={group.photoUrl} name={group.name} size="lg" /> : <GroupAvatar name={group.name} big />}
          {admin && (
            <div className="flex gap-2">
              <label className={`inline-flex min-h-9 cursor-pointer items-center rounded-full bg-line/60 px-3.5 text-[13px] font-semibold text-ink hover:bg-line focus-within:outline-2 focus-within:outline-brand ${act.isPending ? 'pointer-events-none opacity-60' : ''}`}>
                {group.photoUrl ? 'Change photo' : 'Add group photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { setPhoto(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              {group.photoUrl && <Button size="sm" variant="ghost" disabled={act.isPending} onClick={() => act.mutate(() => InboxService.updateGroup(id, { photoUrl: null }))}>Remove</Button>}
            </div>
          )}
        </div>
        {admin && (
          <form onSubmit={rename} className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <label htmlFor="group-rename" className="mb-1 block text-[13px] font-semibold text-ink">Group name</label>
              <input id="group-rename" value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_GROUP_NAME} className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand" />
            </div>
            <Button type="submit" variant="secondary" disabled={!name.trim() || name.trim() === group.name || act.isPending}>Save</Button>
          </form>
        )}
        {admin && (
          <div className="space-y-2">
            <GroupSettingsFields value={settings} onChange={setSettings} options={options.data} />
            <Button variant="secondary" className="w-full" disabled={!dirty} loading={act.isPending} onClick={saveSettings}>Save settings</Button>
          </div>
        )}
        {!admin && group.description && <p className="break-words text-[14px] text-ink">{group.description}</p>}
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-bold text-ink">{members.length} member{members.length === 1 ? '' : 's'}</h3>
          {admin && <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>Add people</Button>}
        </div>
        <ul>
          {members.map((m) => (
            <li key={m.id} className="flex min-h-12 items-center gap-3 py-1">
              <Avatar src={m.photoUrl} name={m.displayName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-ink">{m.displayName}{m.me && ' (you)'}</p>
                {m.username && <Link to={`/u/${encodeURIComponent(m.username)}`} className="block truncate text-[13px] text-brand hover:underline">@{m.username}</Link>}
              </div>
              {m.role === 'admin' && <Badge>Admin</Badge>}
              {!m.me && <Menu label={`Options for ${m.displayName}`} items={memberMenu(m)} />}
            </li>
          ))}
        </ul>
        <div className="flex gap-2 border-t border-line pt-3">
          <Button variant="secondary" className="flex-1" onClick={onLeave}>Leave group</Button>
          <Button variant="ghost" className="flex-1 text-danger" onClick={() => onReport(null)}>Report group</Button>
        </div>
      </div>
    </Sheet>
  );
}

import { GroupAvatar } from '../../components/inbox/GroupAvatar';
export { GroupAvatar };

function GroupThreadView({ id }: { id: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [params, setParams] = useSearchParams();
  const joined = params.get('joined') === '1';
  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [olderMore, setOlderMore] = useState<boolean | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [info, setInfo] = useState(false);
  const [reporting, setReporting] = useState<{ member: GroupMember | null } | null>(null);

  const q = useQuery({ queryKey: ['inbox', 'group', id], queryFn: () => InboxService.groupThread(id), refetchInterval: (x) => (x.state.status === 'error' ? false : 5000), refetchIntervalInBackground: false, retry: false, staleTime: 0 });
  const page = q.data;
  const { pending, run: runSend } = usePendingSend();
  const all = useMemo(() => mergeMessages(older, page?.messages ?? []), [older, page]);
  const shown = useMemo(() => [...all, ...pending], [all, pending]);
  const last = all[all.length - 1];
  const tail = shown[shown.length - 1];
  const scroll = useChatScroll(shown[0]?.id, tail?.id, !!tail?.mine);
  const acts = useMessageActions({
    kind: 'group', threadId: id, queryKey: ['inbox', 'group', id], isAdmin: page?.group.myRole === 'admin', canWrite: true,
    older, setOlder, setOlderMore, hasMore: olderMore ?? page?.hasMore ?? false, firstId: all[0]?.id,
    loadPage: (before) => InboxService.groupThread(id, before), refetch: () => q.refetch(), box: scroll.box,
    report: (m, why, note) => InboxService.reportGroup(id, why, note, undefined, m.id),
  });
  const members = page?.members;
  const mentionNames = useMemo(() => new Set((members ?? []).flatMap((m) => (m.username ? [m.username.toLowerCase()] : []))), [members]);
  const mentionables = useMemo(() => (members ?? []).flatMap((m) => (!m.me && m.username ? [{ username: m.username, displayName: m.displayName, photoUrl: m.photoUrl }] : [])), [members]);

  const refreshLists = () => { void qc.invalidateQueries({ queryKey: CONVERSATIONS_KEY }); void qc.invalidateQueries({ queryKey: UNREAD_KEY }); };
  useEffect(() => { if (q.isSuccess) refreshLists(); }, [q.isSuccess, id, last?.id]); // opening or a new message changes the badge
  const refresh = () => { void q.refetch(); refreshLists(); };

  const send = useMutation({ mutationFn: ({ text, replyToId }: { text: string; replyToId?: string }) => InboxService.sendGroup(id, text, replyToId) });
  const onSend = (text: string) => runSend(text, async () => {
    const replyToId = acts.replyTo?.id;
    try {
      await send.mutateAsync({ text, replyToId });
      if (replyToId) { trackEvent('message_reply'); acts.setReplyTo(null); }
      const mentioned = new Set([...text.matchAll(/(?:^|\s)@([A-Za-z0-9_.]{3,30})/g)].map((x) => x[1].toLowerCase()).filter((u) => mentionNames.has(u))).size;
      if (mentioned) trackEvent('mention_sent', { count: mentioned });
      if (joined) { trackEvent('group_first_message', { groupId: id }); setParams({}, { replace: true }); }
      refreshLists(); await q.refetch(); return true;
    } catch (e) { toast.error(errText(e)); return false; }
  });
  const leave = async () => {
    if (!window.confirm("Leave this group? You can't be added back.")) return;
    try { await InboxService.leaveGroup(id); setInfo(false); refreshLists(); toast.success('You left the group.'); navigate('/inbox'); } catch (e) { toast.error(errText(e)); }
  };
  const loadOlder = async () => {
    setLoadingOlder(true);
    try {
      const p = await InboxService.groupThread(id, all[0]?.id);
      setOlder((o) => mergeMessages(p.messages, o));
      setOlderMore(p.hasMore);
    } catch (e) { toast.error(errText(e)); } finally { setLoadingOlder(false); }
  };

  if (q.isLoading) return <div className={threadShell}><div className="h-[60px] border-b border-line bg-surface" /><div className="flex-1 space-y-3 bg-canvas p-4"><Skeleton className="h-9 w-1/2 rounded-2xl" /><Skeleton className="h-14 w-2/3 rounded-2xl" /><Skeleton className="ml-auto h-9 w-1/2 rounded-2xl" /></div></div>;
  // a 404 after the thread loaded means I was removed or the group was deleted
  // 404: not a member (never was, left, or removed) — the preview decides what to show
  if (status(q.error) === 404) return <GroupPreviewView id={id} onMember={() => void q.refetch()} />;
  if (!page) return q.isError
    ? <EmptyState title="Could not load this group" body="Check your connection and try again." action={<Button onClick={() => void q.refetch()}>Try again</Button>} />
    : notAvailable;

  const items = [
    { label: 'Group info', onSelect: () => setInfo(true) },
    { label: 'Leave group', onSelect: () => void leave() },
    { label: 'Report group', danger: true, onSelect: () => setReporting({ member: null }) },
  ];

  return (
    <div className={threadShell}>
      <ThreadHeader
        avatar={page.group.photoUrl ? <Avatar src={page.group.photoUrl} name={page.group.name} /> : <GroupAvatar name={page.group.name} />}
        title={page.group.name}
        subtitle={page.members.map((m) => (m.me ? 'You' : m.displayName.split(' ')[0])).join(', ')}
        onTitleClick={() => setInfo(true)}
        actions={<Menu label="Group options" items={items} />}
      />
      <ThreadBody scroll={scroll}>
        {(olderMore ?? page.hasMore)
          ? <div className="flex justify-center py-1"><Button size="sm" variant="ghost" loading={loadingOlder} onClick={() => void loadOlder()}>Load earlier messages</Button></div>
          : <div className="flex flex-col items-center gap-1 pb-4 pt-6 text-center"><GroupAvatar name={page.group.name} big /><p className="mt-1 text-[16px] font-semibold text-ink">{page.group.name}</p><p className="text-[13px] text-ink-muted">{page.members.length} member{page.members.length === 1 ? '' : 's'}</p></div>}
        <MessageList messages={shown} group mentionNames={mentionNames} {...acts.handlers} />
      </ThreadBody>

      {joined && !pending.length && !all.some((m) => m.mine) && (
        <div className="border-t border-line bg-surface px-3 pt-2">
          <button type="button" onClick={() => void onSend(HELLO)} className="rounded-full border border-line bg-canvas px-3 py-1.5 text-[14px] font-medium text-ink hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">{HELLO}</button>
        </div>
      )}
      <Composer onSend={onSend} reason={null} desktop={desktop} replyTo={acts.replyTo} onCancelReply={() => acts.setReplyTo(null)}
        editing={acts.editing} onCancelEdit={() => acts.setEditing(null)} onSaveEdit={acts.saveEdit} mentionables={mentionables} />
      {acts.ui}
      {info && <GroupInfoSheet id={id} thread={page} onClose={() => setInfo(false)} onChanged={refresh} onLeave={() => void leave()} onReport={(member) => { setInfo(false); setReporting({ member }); }} />}
      {reporting && <ReportSheet open onClose={() => setReporting(null)} itemType="group" itemId={id} title={reporting.member ? `Report ${reporting.member.displayName}` : 'Report group'}
        onSubmit={(reason, note) => InboxService.reportGroup(id, reason, note, reporting.member?.id)} />}
    </div>
  );
}

export function GroupPage() {
  const { id = '' } = useParams();
  return (
    <div className="md:grid md:grid-cols-[360px_1fr]">
      <div className="hidden md:block md:h-[calc(100dvh-56px)] md:overflow-y-auto"><InboxPage embedded /></div>
      <div className="min-w-0 border-line md:border-l"><Fragment key={id}><GroupThreadView id={id} /></Fragment></div>
    </div>
  );
}
