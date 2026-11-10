import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Banner, Body, Button, Card, EmptyState, Header, Screen } from '@/components/ui';
import { fonts, palette, space } from '@/constants/theme';
import { when } from '@/services/format';
import { asAccount } from '@/services/policy';
import type { Suggestion } from '@/services/suggest';

const LABEL = { site: 'Site', keyword: 'Word', app: 'App' };

/**
 * Admin: what users add to their own blocks, counted by distinct accounts (no names).
 * Promote = global block list for every device; dismiss = hide it for good.
 */
export default function AdminSuggestions() {
  const [list, setList] = useState<Suggestion[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const reload = useCallback(() => {
    asAccount<{ suggestions: Suggestion[] }>('account/suggest', { op: 'suggestions' }).then(
      (d) => (setList(d.suggestions), setError('')),
      (e) => setError(e.message),
    );
  }, []);
  useFocusEffect(reload);

  const act = async (op: 'promote' | 'dismiss', item: string) => {
    setBusy(item + op);
    setError('');
    try {
      await asAccount('account/suggest', { op, item });
      setList((l) => l?.filter((s) => s.item !== item) ?? null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <Screen header={<Header title="Block suggestions" />}>
      <Body muted>Sites, words and apps users block for themselves. Promote one to block it on every device.</Body>
      <Banner kind="error">{error}</Banner>
      {list?.length === 0 && <EmptyState icon="checkmark-done-outline" title="No suggestions" detail="New items users block show here." />}
      {!!list?.length && (
        <Card>
          {list.map((s, i) => (
            <View key={s.item} style={[st.item, i < list.length - 1 && st.divider]}>
              <Text style={st.title} selectable>{LABEL[s.type] ?? s.type}: {s.value}</Text>
              <Text style={st.detail}>{s.count} {s.count === 1 ? 'person' : 'people'}{s.firstSeen ? ` · first ${when(s.firstSeen)}` : ''}</Text>
              <View style={st.actions}>
                <View style={{ flex: 1 }}><Button label="Block for everyone" icon="shield-checkmark" loading={busy === s.item + 'promote'} disabled={!!busy} onPress={() => act('promote', s.item)} /></View>
                <View style={{ flex: 1 }}><Button label="Dismiss" kind="secondary" icon="close" loading={busy === s.item + 'dismiss'} disabled={!!busy} onPress={() => act('dismiss', s.item)} /></View>
              </View>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  divider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  item: { padding: space.lg, gap: space.sm },
  title: { fontFamily: fonts.semibold, fontSize: 15, color: palette.text },
  detail: { fontFamily: fonts.regular, fontSize: 13, color: palette.textSecondary },
  actions: { flexDirection: 'row', gap: space.sm },
});
