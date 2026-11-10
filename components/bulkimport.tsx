import { useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Body, Button, Choice, Section } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';
import { parseBulk } from '@/shared/engine.js';

type Mode = 'auto' | 'keywords' | 'apps';

/**
 * Paste anything (one per line, comma lists, hosts files, adblock lists, Cold
 * Turkey exports, URLs), load a .txt on desktop, or fetch a list from a URL.
 */
export function BulkImport({ onImport, onClose }: { onImport: (r: { sites: string[]; keywords: string[]; apps: string[] }) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<Mode>('auto');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const parsed = useMemo(() => {
    if (mode === 'apps') {
      const apps = [...new Set(text.split(/[\r\n,;]+/).map((x) => x.trim()).filter(Boolean))];
      return { sites: [], keywords: [], apps };
    }
    return { ...parseBulk(text, mode === 'keywords'), apps: [] as string[] };
  }, [text, mode]);

  const fetchUrl = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(url.trim());
      if (!res.ok) throw new Error(`Couldn't load it (${res.status}).`);
      const body = await res.text();
      setText((t) => `${t}\n${body}`.trim());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const pickFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.csv,.list,.hosts,text/plain';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      const body = await f.text();
      setText((t) => `${t}\n${body}`.trim());
    };
    input.click();
  };

  const total = parsed.sites.length + parsed.keywords.length + parsed.apps.length;
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={st.screen}>
        <View style={st.top}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={palette.text} />
          </Pressable>
          <Text style={st.title}>Bulk import</Text>
        </View>
        <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
          <Body muted>Paste a list: one per line or comma separated. Hosts files, adblock lists (||site^) and Cold Turkey patterns work. Comments (#, !) are skipped.</Body>
          <TextInput value={text} onChangeText={setText} multiline placeholder={'pornhub.com\n0.0.0.0 xvideos.com\n*.*/*q=*nsfw*\nonlyfans'} placeholderTextColor={palette.textMuted} style={st.area} autoCapitalize="none" autoCorrect={false} />
          {Platform.OS === 'web' && <Button label="Load a .txt file" kind="secondary" icon="document-outline" onPress={pickFile} />}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <TextInput value={url} onChangeText={setUrl} placeholder="https://…/list.txt" placeholderTextColor={palette.textMuted} style={[st.area, { minHeight: 48, flex: 1 }]} autoCapitalize="none" autoCorrect={false} />
            <Pressable onPress={fetchUrl} style={st.go} accessibilityLabel="Fetch list">
              <Ionicons name={loading ? 'hourglass-outline' : 'download-outline'} size={22} color={palette.onAccent} />
            </Pressable>
          </View>
          <Banner kind="error">{error}</Banner>

          <Section>Treat lines as</Section>
          <Choice title="Auto" detail="Lines with a dot are sites; single words and phrases are keywords." selected={mode === 'auto'} onPress={() => setMode('auto')} />
          <Choice title="Keywords" detail="Everything becomes a keyword." selected={mode === 'keywords'} onPress={() => setMode('keywords')} />
          <Choice title="Apps" detail="Package names (com.example.app) or computer app names." selected={mode === 'apps'} onPress={() => setMode('apps')} />
          <Body muted>
            Found {parsed.sites.length} sites, {parsed.keywords.length} keywords, {parsed.apps.length} apps.
            {parsed.sites.length > 5000 ? ' For lists this big, a subscription (Content filters → Lists) keeps your blocks small and updates itself.' : ''}
          </Body>
        </ScrollView>
        <View style={st.footer}>
          <Button label={`Add ${total}`} disabled={!total} onPress={() => onImport(parsed)} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  title: { fontFamily: fonts.bold, fontSize: 20, color: palette.text },
  body: { padding: space.lg, gap: space.md },
  area: { minHeight: 180, maxHeight: 320, borderRadius: radius.md, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, padding: space.md, color: palette.text, fontFamily: fonts.regular, fontSize: 15, textAlignVertical: 'top' },
  go: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  footer: { padding: space.lg },
});
