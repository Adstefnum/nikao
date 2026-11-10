import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { IconName, Sheet } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';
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

/** Jomo/AppBlock "Start blocking" sheet: one tap per kind of block; each opens ready to adjust. */
const OPTIONS: Option[] = [
  { icon: 'flash', title: 'Block now', detail: 'Social media and video for a set time', go: () => router.push('/quick') },
  { icon: 'snow', title: freezeLabel, detail: 'Everything locked for a set time', go: () => router.push('/quick?frozen=1') },
  { icon: 'moon', title: 'Every night', detail: 'Social media and video, 22:00–06:00', go: (add) => add(newBlock('Night', { ...merge(cat('social'), cat('video')), schedule: [{ days: EVERY_DAY, start: '22:00', end: '06:00' }] })) },
  { icon: 'briefcase', title: 'During work', detail: 'Social media, weekdays 09:00–17:00', go: (add) => add(newBlock('Work focus', { ...cat('social'), schedule: [{ days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' }] })) },
  { icon: 'hourglass', title: 'A daily limit', detail: '1 hour of social media a day, then blocked', go: (add) => add(newBlock('Social media hour', { ...SOCIAL_HOUR, limitMin: 60 })) },
  { icon: 'film', title: 'Less video', detail: '30 minutes of YouTube, Netflix, Twitch a day', go: (add) => add(newBlock('Video allowance', { ...cat('video'), limitMin: 30 })) },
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

export function BlockSheet({ onClose, add }: { onClose: () => void; add: (b?: Block) => void }) {
  const pick = (o: Option) => {
    onClose();
    o.go(add);
  };
  return (
    <Sheet title="Block something" onClose={onClose}>
      <View style={st.list}>
        {OPTIONS.map((o) => (
          <Pressable key={o.title} onPress={() => pick(o)} accessibilityRole="button"
            style={({ pressed, hovered }: any) => [st.row, (pressed || hovered) && { backgroundColor: palette.cardRaised }]}>
            <View style={st.icon}><Ionicons name={o.icon} size={20} color={palette.accent} /></View>
            <View style={{ flex: 1 }}>
              <Text style={st.title}>{o.title}</Text>
              <Text style={st.detail}>{o.detail}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </Pressable>
        ))}
        <Pressable onPress={() => (onClose(), add())} accessibilityRole="button"
          style={({ pressed, hovered }: any) => [st.custom, (pressed || hovered) && { borderColor: palette.borderStrong }]}>
          <Ionicons name="add" size={20} color={palette.text} />
          <Text style={st.customText}>Make my own block</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const st = StyleSheet.create({
  list: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.sm, borderRadius: radius.md },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.semibold, fontSize: 16, color: palette.text, letterSpacing: -0.2 },
  detail: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: palette.textSecondary, marginTop: 2 },
  custom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, height: 52, marginTop: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: palette.border, borderStyle: 'dashed' },
  customText: { fontFamily: fonts.semibold, fontSize: 15, color: palette.text },
});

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
