import { Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Button, IconName, Sheet } from '@/components/ui';
import { Tile, grid } from '@/components/tile';
import { space } from '@/constants/theme';
import { CATEGORIES, newBlock } from '@/shared/engine.js';
import type { Block, Policy } from '@/services/policy';
import { HOSTED } from '@/services/hosted';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const cat = (k: keyof typeof CATEGORIES) => ({ sites: [...CATEGORIES[k].domains], apps: [...(CATEGORIES[k].apps ?? [])] });
const merge = (a: { sites: string[]; apps: string[] }, b: { sites: string[]; apps: string[] }) => ({ sites: [...a.sites, ...b.sites], apps: [...a.apps, ...b.apps] });
// The feeds only: Messenger, Telegram and Discord stay out, so messages still work after the hour.
const SOCIAL_HOUR = {
  sites: ['instagram.com', 'tiktok.com', 'x.com', 'twitter.com', 'facebook.com', 'fb.com', 'snapchat.com', 'reddit.com', 'redd.it', 'youtube.com', 'youtu.be'],
  apps: ['com.instagram.android', 'com.instagram.lite', 'com.zhiliaoapp.musically', 'com.ss.android.ugc.trill', 'com.zhiliaoapp.musically.go', 'com.twitter.android', 'com.twitter.android.lite',
    'com.facebook.katana', 'com.facebook.lite', 'com.snapchat.android', 'com.reddit.frontpage', 'com.google.android.youtube'],
};

type Option = { icon: IconName; title: string; detail: string; go: (add: (b: Block) => void) => void };

const freezeLabel = HOSTED ? 'Freeze devices' : Platform.OS === 'web' ? 'Freeze computer' : 'Freeze phone';

/** "Start blocking" sheet: one tile per kind of block; each opens ready to adjust. `detail` is a few words, not a sentence. */
const OPTIONS: Option[] = [
  { icon: 'flash-outline', title: 'Block now', detail: 'Social and video', go: () => router.push('/quick') },
  { icon: 'snow-outline', title: freezeLabel, detail: 'Everything locked', go: () => router.push('/quick?frozen=1') },
  { icon: 'moon-outline', title: 'Every night', detail: '22:00–06:00', go: (add) => add(newBlock('Night', { ...merge(cat('social'), cat('video')), schedule: [{ days: EVERY_DAY, start: '22:00', end: '06:00' }] })) },
  { icon: 'briefcase-outline', title: 'During work', detail: 'Weekdays 09:00–17:00', go: (add) => add(newBlock('Work focus', { ...cat('social'), schedule: [{ days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' }] })) },
  { icon: 'hourglass-outline', title: 'A daily limit', detail: '1 hour of social', go: (add) => add(newBlock('Social media hour', { ...SOCIAL_HOUR, limitMin: 60 })) },
  { icon: 'film-outline', title: 'Less video', detail: '30 minutes a day', go: (add) => add(newBlock('Video allowance', { ...cat('video'), limitMin: 30 })) },
];

/**
 * Adds a block (always a tightening, so it applies at once) and opens it to adjust.
 * `commit` is usePolicy().commit.
 */
export function useAddBlock(policy: Policy | null, commit: (p: Policy) => Promise<any>) {
  return async (b?: Block) => {
    if (!policy) return;
    const block = b ?? newBlock(`Block ${policy.blocks.length + 1}`);
    const r = await commit({ ...policy, blocks: [...policy.blocks, block] });
    if (r) router.push(`/blocks/${block.id}`);
  };
}

export function BlockSheet({ onClose, add, policy, commit }: { onClose: () => void; add: (b?: Block) => void; policy: Policy; commit: (p: Policy) => Promise<any> }) {
  const pick = (o: Option) => {
    onClose();
    o.go(add);
  };
  // Shorts and Reels is a category, not a block: it reads the screens of the video apps, which a block cannot do.
  // Off by default; turning it on is a tightening, so it applies at once.
  const shorts = !!policy.categories?.shorts;
  return (
    <Sheet title="Block something" onClose={onClose}>
      <View style={grid}>
        {OPTIONS.map((o) => <Tile key={o.title} small icons={[o.icon]} title={o.title} lines={[o.detail]} onPress={() => pick(o)} />)}
        <Tile small icons={['play-outline']} tone={shorts ? 'on' : undefined} title="Shorts and Reels" lines={[shorts ? 'On' : 'In apps and browsers']}
          onPress={shorts ? undefined : () => (onClose(), commit({ ...policy, categories: { ...policy.categories, shorts: true } }))} />
      </View>
      <View style={{ marginTop: space.lg }}>
        <Button label="Make my own" icon="add" kind="secondary" onPress={() => (onClose(), add())} />
      </View>
    </Sheet>
  );
}

/** Status chip for a block in a list: Blocking now / Scheduled / Paused / Off. */
export function blockStatus(b: Block, live: boolean, now = Date.now()): { tone: 'on' | 'wait' | 'off' | 'warn'; label: string } {
  if (!b.enabled) return { tone: 'off', label: 'Off' };
  if (b.pausedUntil > now) return { tone: 'warn', label: 'Paused' };
  return live ? { tone: 'on', label: 'Blocking' } : { tone: 'wait', label: 'Waiting' };
}

/** "12 sites · 3 apps" */
export const blockContents = (b: Block) =>
  [
    b.blockAll && 'Whole internet',
    b.frozen && 'Freeze',
    b.sites.length && `${b.sites.length} site${b.sites.length === 1 ? '' : 's'}`,
    b.keywords.length && `${b.keywords.length} word${b.keywords.length === 1 ? '' : 's'}`,
    b.apps.length && `${b.apps.length} app${b.apps.length === 1 ? '' : 's'}`,
  ].filter(Boolean).join(' · ') || 'Empty';
