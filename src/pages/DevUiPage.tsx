import { useState } from 'react';
import { Heart, Share2 } from '../components/icons';
import { Button } from '../components/ui/button';
import { IconButton } from '../components/ui/IconButton';
import { Chip } from '../components/ui/Chip';
import { Tabs } from '../components/ui/Tabs';
import { Segmented } from '../components/ui/Segmented';
import { Sheet } from '../components/ui/Sheet';
import { Menu } from '../components/ui/Menu';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Composer, MessageList, ThreadBody, ThreadHeader, useChatScroll, usePendingSend } from '../components/inbox/thread';
import type { ChatMessage } from '../lib/inbox';
import { ConfirmationModal } from '../components/ConfirmationModal';

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const DEMO: ChatMessage[] = [
  { id: '1', mine: false, content: 'Hey! Is the room near North Campus still available?', is_system: 0, created_at: ago(60 * 26), senderName: 'Riya' },
  { id: '2', mine: true, content: 'Yes it is 🙂', is_system: 0, created_at: ago(60 * 25) },
  { id: '3', mine: true, content: 'Rent is 9k, includes wifi. Photos here: https://mycollegegenie.com/stays', is_system: 0, created_at: ago(60 * 25 - 1) },
  { id: 's', mine: false, content: 'System: Riya shared their contact', is_system: 1, created_at: ago(40) },
  { id: '4', mine: false, content: 'Perfect, can I visit tomorrow evening?', is_system: 0, created_at: ago(30), senderName: 'Riya' },
  { id: '5', mine: false, content: 'Around 6?', is_system: 0, created_at: ago(29), senderName: 'Riya' },
  { id: '6', mine: true, content: '👍', is_system: 0, created_at: ago(20) },
  { id: '7', mine: true, content: 'Sure, see you at 6. I will share the exact location in the morning.', is_system: 0, created_at: ago(5) },
];

function ConfirmDemo() {
  const [open, setOpen] = useState(false);
  return <section><Button variant="secondary" onClick={() => setOpen(true)}>Open confirm dialog</Button>
    <ConfirmationModal isOpen={open} onClose={() => setOpen(false)} onConfirm={() => {}} type="danger" title="Delete this post?" message="This removes the post and its comments. You can't undo this." confirmText="Delete" /></section>;
}

function ChatDemo({ group }: { group?: boolean }) {
  const [msgs, setMsgs] = useState(DEMO);
  const { pending, run } = usePendingSend();
  const shown = [...msgs, ...pending];
  const scroll = useChatScroll(shown[0]?.id, shown[shown.length - 1]?.id, !!shown[shown.length - 1]?.mine);
  const send = (text: string) => run(text, async () => {
    await new Promise((r) => setTimeout(r, 900));
    setMsgs((m) => [...m, { id: String(Date.now()), mine: true, content: text, is_system: 0, created_at: new Date().toISOString() }]);
    return true;
  });
  return (
    <div className="flex h-[560px] flex-col overflow-hidden rounded-card border border-line">
      <ThreadHeader avatar={<Avatar name="Riya Sharma" />} title={group ? 'Hostel B wing' : 'Riya Sharma'} subtitle={group ? 'You, Riya, Aman' : '@riya'} actions={<Menu label="Options" items={[{ label: 'Report', onSelect: () => {} }]} />} />
      <ThreadBody scroll={scroll}><MessageList messages={shown} seenAt={ago(10)} group={group} /></ThreadBody>
      <Composer onSend={send} reason={null} desktop />
    </div>
  );
}

// Dev-only component catalogue (route registered only when import.meta.env.DEV).
export function DevUiPage() {
  const [tab, setTab] = useState('top');
  const [seg, setSeg] = useState('new');
  const [chip, setChip] = useState(true);
  const [sheet, setSheet] = useState(false);
  const variants = ['primary', 'secondary', 'ghost', 'danger'] as const;
  const sizes = ['sm', 'md', 'lg'] as const;

  return (
    <div className="mx-auto max-w-3xl space-y-8 bg-surface p-4">
      <ConfirmDemo />
      <section><h2 className="mb-2 font-semibold">Chat</h2><div className="grid gap-4 md:grid-cols-2"><ChatDemo /><ChatDemo group /></div></section>
      <h1 className="text-2xl font-bold text-ink">Genie UI</h1>

      <section className="space-y-3">
        <h2 className="font-semibold">Button</h2>
        {variants.map((v) => (
          <div key={v} className="flex flex-wrap items-center gap-2">
            {sizes.map((s) => <Button key={s} variant={v} size={s}>{v} {s}</Button>)}
            <Button variant={v} loading>Loading</Button>
            <Button variant={v} disabled>Disabled</Button>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">IconButton and Menu</h2>
        <div className="flex items-center gap-2">
          <IconButton label="Like" icon={Heart} />
          <IconButton label="Share" icon={Share2} />
          <Menu label="More actions" items={[{ label: 'Save', onSelect: () => {} }, { label: 'Report', onSelect: () => {} }, { label: 'Delete', onSelect: () => {}, danger: true }]} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Chip</h2>
        <div className="flex flex-wrap gap-2">
          <Chip selected={chip} onToggle={() => setChip((c) => !c)}>Toggle me</Chip>
          <Chip onToggle={() => {}}>Unselected</Chip>
          <Chip selected removable onRemove={() => {}}>Removable</Chip>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Tabs and Segmented</h2>
        <Tabs items={[{ id: 'top', label: 'Top' }, { id: 'new', label: 'New' }, { id: 'following', label: 'Following' }]} value={tab} onChange={setTab} />
        <Segmented options={[{ value: 'new', label: 'New' }, { value: 'hot', label: 'Hot' }, { value: 'top', label: 'Top' }]} value={seg} onChange={setSeg} />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Avatar and Badge</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Avatar name="Asha Rao" size="sm" />
          <Avatar name="Ravi Kumar" />
          <Avatar name="Meera Iyer" size="lg" verified />
          <Badge tone="brand">Brand</Badge>
          <Badge tone="success">Success</Badge>
          <Badge tone="neutral">Neutral</Badge>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Sheet</h2>
        <Button variant="secondary" onClick={() => setSheet(true)}>Open sheet</Button>
        <Sheet open={sheet} onClose={() => setSheet(false)} title="Example sheet">
          <div className="space-y-3 p-4">
            <p className="text-ink-muted">Modal on desktop, bottom sheet on mobile. Esc closes it.</p>
            <input aria-label="Example field" className="w-full rounded-sm border border-line px-3 py-2" />
            <Button onClick={() => setSheet(false)}>Done</Button>
          </div>
        </Sheet>
      </section>

      <section>
        <h2 className="font-semibold">EmptyState</h2>
        <EmptyState title="Nothing here yet" body="Posts you save will show up here." action={<Button>Explore posts</Button>} />
      </section>
    </div>
  );
}
