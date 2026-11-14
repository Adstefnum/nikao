import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import NikaoLock from '@/modules/nikao-lock';
import { Banner, Button, Header, Screen, type IconName } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { AppPicker } from '@/components/apppicker';
import { BlockSheet, useAddBlock } from '@/components/blocksheet';
import { fonts, palette, radius, space } from '@/constants/theme';
import { MY_LIST, addToMyList, blockSuggestions } from '@/shared/engine.js';
import { HOSTED } from '@/services/hosted';

type Entry = ReturnType<typeof blockSuggestions>[number];
const HINT = { app: 'App and website', site: 'Website', word: 'Word' } as const;
const ICON: Record<Entry['kind'], IconName> = { app: 'apps-outline', site: 'globe-outline', word: 'text-outline' };

/**
 * "Block something" on one page: type a name, a website or a word, tap the row, and it is blocked.
 * Everything goes into one list (the block MY_LIST); adding never asks for the lock. Schedules,
 * limits and places are behind "More ways to block".
 */
export default function Add() {
  const { policy, commit, modal, busy, error } = usePolicy();
  const [q, setQ] = useState('');
  const [done, setDone] = useState('');
  const [picker, setPicker] = useState(false);
  const [sheet, setSheet] = useState(false);
  const addBlock = useAddBlock(policy, commit);
  if (!policy) return null;

  const mine = policy.blocks.find((b) => b.id === MY_LIST);
  const has = (e: Entry) => !!mine && [[e.apps, mine.apps], [e.sites, mine.sites], [e.keywords, mine.keywords]].every(([want, got]) => want.every((x) => got.includes(x)));
  const add = async (e: Pick<Entry, 'apps' | 'sites' | 'keywords'>, name: string) => {
    setDone('');
    const r = await commit(addToMyList(policy, e));
    if (r?.status !== 'applied') return;
    setQ('');
    // iPhone: iOS blocks an app only when the person picks it in Apple's own list, so the list opens for the app itself.
    if (Platform.OS === 'ios' && e.apps.length) return NikaoLock.pickApps().then((n) => setDone(n ? `${name} is blocked.` : `The ${name} website is blocked. Choose the app in Apple's list to block it too.`));
    setDone(`${name} is blocked.`);
  };
  // iPhone: Apple's own picker (it gives no app names to Nikao). Android and the computer: the installed apps, with their icons.
  const installed = () => (Platform.OS === 'ios' ? NikaoLock.pickApps().then((n) => setDone(n ? 'The apps you chose are blocked.' : '')) : setPicker(true));

  return (
    <Screen header={<Header title="Block something" />}>
      {/* Screen already scrolls; at most the known apps and one more row, so a plain list. */}
      <TextInput value={q} onChangeText={(t) => (setQ(t), setDone(''))} autoFocus autoCapitalize="none" autoCorrect={false} placeholder="An app, a website or a word"
        placeholderTextColor={palette.textMuted} accessibilityLabel="What to block" style={st.input} />
      <Banner kind="error">{error}</Banner>
      <Banner kind="success">{done}</Banner>
      {blockSuggestions(q).map((e) => <Row key={`${e.kind}:${e.name}`} entry={e} on={has(e)} busy={busy} onPress={() => add(e, e.name)} />)}
      <View style={st.footer}>
        {!HOSTED && <Button label={Platform.OS === 'web' ? 'Choose from apps on this computer' : 'Choose from apps on this phone'} icon="apps-outline" kind="secondary" onPress={installed} />}
        <Button label="More ways to block" icon="time-outline" kind="ghost" onPress={() => setSheet(true)} />
      </View>
      {picker && <AppPicker selected={mine?.apps ?? []} onClose={() => setPicker(false)} onDone={(apps) => (setPicker(false), add({ apps, sites: [], keywords: [] }, 'Your choice'))} />}
      {sheet && <BlockSheet onClose={() => setSheet(false)} add={addBlock} policy={policy} commit={commit} />}
      {modal}
    </Screen>
  );
}

function Row({ entry, on, busy, onPress }: { entry: Entry; on: boolean; busy: boolean; onPress: () => void }) {
  const [broken, setBroken] = useState(false);
  // ponytail: the logo is the site icon from Google's icon service; a table of our own images if it ever goes away.
  const logo = entry.kind !== 'word' && !broken ? `https://www.google.com/s2/favicons?sz=128&domain=${entry.sites[0].split('/')[0]}` : '';
  return (
    <Pressable onPress={onPress} disabled={on || busy} accessibilityRole="button" accessibilityLabel={`Block ${entry.name}`} accessibilityState={{ disabled: on }}
      style={({ pressed }) => [st.row, pressed && { backgroundColor: palette.card }]}>
      {logo
        ? <Image source={{ uri: logo }} onError={() => setBroken(true)} style={st.logo} />
        : <View style={[st.logo, st.logoBlank]}><Ionicons name={ICON[entry.kind]} size={20} color={palette.textMuted} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={st.name} numberOfLines={1}>{entry.name}</Text>
        <Text style={st.hint}>{on ? 'Blocked' : HINT[entry.kind]}</Text>
      </View>
      <Ionicons name={on ? 'checkmark-circle' : 'add-circle-outline'} size={26} color={on ? palette.success : palette.textSecondary} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  input: { height: 52, borderRadius: radius.md, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, paddingHorizontal: space.lg, color: palette.text, fontFamily: fonts.regular, fontSize: 17, marginBottom: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2, borderRadius: radius.md },
  logo: { width: 40, height: 40, borderRadius: 10 },
  logoBlank: { backgroundColor: palette.card, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.medium, fontSize: 16, color: palette.text },
  hint: { fontFamily: fonts.regular, fontSize: 12, color: palette.textSecondary, marginTop: 2 },
  footer: { gap: space.sm, marginTop: space.lg, alignItems: 'center' },
});
