import { GROUP_CATEGORIES, MAX_GROUP_DESC, type GroupInput, type PolicyOptions } from '../../lib/groupDiscovery';

type Choice = { key: string; text: string; hint?: string; disabled?: boolean; set: Pick<GroupInput, 'joinPolicy' | 'communityId'> };
const label = 'mb-1 block text-[13px] font-semibold text-ink';
const field = 'w-full rounded-lg border border-line bg-surface px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand';

/** Description, category and "Who can join" for the new-group and group-info sheets. No photo upload in P1. */
export function GroupSettingsFields({ value, onChange, options }: { value: GroupInput; onChange: (v: GroupInput) => void; options?: PolicyOptions }) {
  const policy = value.joinPolicy ?? 'private';
  const communities = [...(options?.communities ?? [])];
  // a society chosen by another admin stays selectable even if I don't run it
  if (policy === 'community' && value.communityId && !communities.some((k) => k.id === value.communityId)) communities.push({ id: value.communityId, name: 'this society' });
  const choices: Choice[] = [
    { key: 'private', text: 'Only people I add', hint: 'Hidden from suggestions', set: { joinPolicy: 'private', communityId: undefined } },
    { key: 'open', text: 'Anyone on MCG', hint: 'Suggested to everyone', set: { joinPolicy: 'open', communityId: undefined } },
    { key: 'college', text: options?.college ? `Students of ${options.college.name}` : 'Students of my college', hint: options?.college ? undefined : 'Set your college in your profile first',
      disabled: !options?.college, set: { joinPolicy: 'college', communityId: undefined } },
    ...communities.map((k): Choice => ({ key: `community:${k.id}`, text: `Members of ${k.name}`, hint: undefined, set: { joinPolicy: 'community', communityId: k.id } })),
  ];
  const current = policy === 'community' ? `community:${value.communityId}` : policy;
  const desc = value.description ?? '';
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="group-desc" className={label}>Description <span className="font-normal text-ink-muted">(optional)</span></label>
        <textarea id="group-desc" rows={2} value={desc} maxLength={MAX_GROUP_DESC} onChange={(e) => onChange({ ...value, description: e.target.value })} className={`${field} py-2`} />
        <p className="mt-0.5 text-right text-[12px] text-ink-muted">{desc.length}/{MAX_GROUP_DESC}</p>
      </div>
      <div>
        <label htmlFor="group-category" className={label}>Category</label>
        <select id="group-category" value={value.category ?? ''} onChange={(e) => onChange({ ...value, category: e.target.value })} className={`${field} min-h-11`}>
          <option value="">None</option>
          {GROUP_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <fieldset>
        <legend className={label}>Who can join</legend>
        <div className="space-y-1">
          {choices.map((c) => (
            <label key={c.key} className={`flex items-start gap-3 rounded-lg px-2 py-2 ${c.disabled ? 'opacity-50' : 'cursor-pointer hover:bg-canvas'}`}>
              <input type="radio" name="join-policy" className="mt-1 accent-brand" checked={current === c.key} disabled={c.disabled} onChange={() => onChange({ ...value, ...c.set })} />
              <span className="min-w-0"><span className="block text-[15px] text-ink">{c.text}</span>{c.hint && <span className="block text-[12px] text-ink-muted">{c.hint}</span>}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
