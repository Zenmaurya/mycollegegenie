import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Users } from '../../components/icons';
import { DiscoverGroupCard, useDiscoverGroups } from '../../components/inbox/DiscoverGroupCard';
import { NewGroupSheet } from '../../components/inbox/pickers';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/skeleton';

export function DiscoverGroupsPage() {
  const q = useDiscoverGroups('page');
  const [creating, setCreating] = useState(false);
  const newGroup = <Button onClick={() => setCreating(true)}><Users className="h-4 w-4" aria-hidden /> New group</Button>;

  let body;
  if (q.isLoading) body = <div aria-hidden>{[0, 1, 2, 3].map((i) => <div key={i} className="flex items-center gap-3 px-4 py-3"><Skeleton className="h-14 w-14 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-2/5" /><Skeleton className="h-3 w-3/5" /></div></div>)}</div>;
  else if (q.isError) body = <EmptyState title="Could not load groups" body="Check your connection and try again." action={<Button onClick={() => void q.refetch()}>Try again</Button>} />;
  else if (!q.data?.length) body = <EmptyState title="No groups to suggest yet" body="Start one for your class, hostel or society and open it to others." action={newGroup} />;
  else body = <ul className="divide-y divide-line">{q.data.map((g) => <Fragment key={g.id}><DiscoverGroupCard g={g} source="page" /></Fragment>)}</ul>;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center gap-2 px-2 py-3">
        <Link to="/inbox" aria-label="Back to inbox" className="grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand"><ArrowLeft className="h-5 w-5" aria-hidden /></Link>
        <h1 className="text-[20px] font-bold text-ink">Groups for you</h1>
      </div>
      {body}
      {creating && <NewGroupSheet onClose={() => setCreating(false)} />}
    </div>
  );
}
