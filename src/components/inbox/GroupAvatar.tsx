import { Users } from 'lucide-react';
import { Avatar } from '../ui/Avatar';

/** A group's picture: its initial on the brand tint, with a small people badge. */
export function GroupAvatar({ name, big }: { name: string; big?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0">
      <Avatar name={name} size={big ? 'lg' : 'md'} />
      <span className="absolute -bottom-0.5 -right-0.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-brand text-white ring-2 ring-surface"><Users className="h-2.5 w-2.5" aria-hidden /></span>
    </span>
  );
}
