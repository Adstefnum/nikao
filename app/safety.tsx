import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import NikaoLock from '@/modules/nikao-lock';
import { Body, Button, Card, Header, Screen, Section } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { fonts, palette, radius, space } from '@/constants/theme';
import { DeviceOnly } from '@/components/hosted';
import { HOSTED } from '@/services/hosted';

type Finding = { ok: boolean; title: string; detail: string; fix: string };
const android = Platform.OS === 'android';

const ASKS = [
  'How safe am I? Run a safety check and explain what failed.',
  'Pentest my filter: find obscure adult sites and proxies that still get through, then lock them down.',
  'Search for new web proxies and DNS-over-HTTPS sites and block any that are open.',
  'Test misspelled searches for adult terms and block the ones that work.',
];

/** Phone: the checks this device can answer itself. */
function phoneFindings(policy: any): Finding[] {
  const f = (ok: boolean, title: string, detail: string, fix: string) => ({ ok, title, detail, fix });
  return [
    f(NikaoLock.isServiceEnabled(), 'Blocker is on', 'Checks apps, pages, searches and typed text.', 'Protection setup → Blocker.'),
    f(NikaoLock.isVpnOn(), 'DNS filter is on', 'Adult sites, SafeSearch and YouTube Restricted Mode for every app.', 'Protection setup → DNS filter.'),
    f(NikaoLock.isBatteryUnrestricted(), 'Android can’t stop Nikao', 'Battery optimisation is off for Nikao.', 'Protection setup → Always on.'),
    f(NikaoLock.isAdminOn(), 'Nikao can’t be uninstalled', 'Android refuses to uninstall Nikao.', 'Protection setup → Uninstall protection.'),
    f(NikaoLock.isNotifAccessOn(), 'Notifications are filtered', 'Explicit notification text is removed.', 'Protection setup → Notifications.'),
    f(!!policy?.strict, 'Strict mode', 'Settings, uninstall and other ways to switch Nikao off are blocked.', 'Turn on every protection step; strict mode follows.'),
    f(policy?.lock?.type === 'partner' || (policy?.lock?.type === 'delay' && policy.lock.minutes >= 1440), 'Strong lock', 'Loosening waits a day or needs your partner.', 'Lock → a day or more, or partner.'),
  ];
}

/** Safety: a fixed audit, plus the AI safety agent (Claude over MCP) for pentests. */
// Hosted web app: no device here (services/hosted.ts).
export default function SafetyRoute() {
  return HOSTED ? <DeviceOnly title="Safety agent" /> : <Safety />;
}

function Safety() {
  const { policy } = usePolicy();
  const [data, setData] = useState<{ findings: Finding[]; mcp?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async () => {
    setBusy(true);
    try {
      if (android) setData({ findings: phoneFindings(policy) });
      else {
        const res = await fetch('/local/audit', { method: 'POST' }).catch(() => null);
        setData(res?.ok ? await res.json() : { findings: [{ ok: false, title: 'Nikao daemon not reachable', detail: 'Open this dashboard from the computer that runs Nikao.', fix: 'sudo node desktop/install.js' }] });
      }
    } finally {
      setBusy(false);
    }
  }, [policy]);
  useFocusEffect(useCallback(() => void run(), [run]));

  const findings = data?.findings ?? [];
  const failed = findings.filter((x) => !x.ok);
  const score = findings.length ? Math.round(((findings.length - failed.length) / findings.length) * 100) : 0;

  return (
    <Screen header={<Header title="Safety" />}>
      <View style={st.hero}>
        {busy && !data ? <ActivityIndicator color={palette.accent} /> : (
          <>
            <Text style={[st.score, { color: failed.length ? palette.error : palette.success }]}>{score}%</Text>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={st.heroTitle}>{failed.length ? `${failed.length} gap${failed.length === 1 ? '' : 's'} to close` : 'No gaps found'}</Text>
              <Text style={st.meta}>{findings.length} checks on this {android ? 'phone' : 'computer'}</Text>
            </View>
            <Pressable onPress={run} accessibilityRole="button" accessibilityLabel="Run again" hitSlop={8} style={({ hovered }: any) => [st.iconBtn, hovered && { backgroundColor: palette.cardRaised }]}>
              <Ionicons name="refresh" size={18} color={palette.textSecondary} />
            </Pressable>
          </>
        )}
      </View>

      {findings.length > 0 && (
        <Card>
          {[...failed, ...findings.filter((x) => x.ok)].map((x, i, all) => (
            <View key={x.title} style={[st.row, i < all.length - 1 && st.divider]}>
              <Ionicons name={x.ok ? 'checkmark-circle' : 'close-circle'} size={20} color={x.ok ? palette.success : palette.error} style={{ marginTop: 1 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={st.title}>{x.title}</Text>
                <Text style={st.meta}>{x.detail}</Text>
                {!x.ok && !!x.fix && <Text style={st.fix} selectable>{x.fix}</Text>}
              </View>
            </View>
          ))}
        </Card>
      )}
      {android && failed.length > 0 && <Button label="Fix on this phone" icon="construct" onPress={() => router.push('/protection')} />}

      <Section>Safety agent</Section>
      <Card style={{ padding: space.lg, gap: space.md }}>
        <View style={st.agentHead}>
          <View style={st.agentIcon}><Ionicons name="sparkles" size={18} color={palette.accent} /></View>
          <View style={{ flex: 1 }}>
            <Text style={st.title}>Ask Claude to test and lock down</Text>
            <Text style={st.meta}>Claude connects to Nikao over MCP. It audits, pentests with web search, and adds blocks. It can never loosen anything.</Text>
          </View>
        </View>
        {android ? (
          <Body muted>The agent runs on your computer. Install Nikao there, then connect Claude from the Safety page of the computer dashboard.</Body>
        ) : (
          <>
            <Text style={st.step}>Claude Code</Text>
            <Text style={st.code} selectable>claude mcp add nikao -- node {data?.mcp ?? '/path/to/nikao/desktop/mcp.js'}</Text>
            <Text style={st.step}>Claude Desktop → Settings → Developer → Edit config</Text>
            <Text style={st.code} selectable>{`"mcpServers": { "nikao": { "command": "node", "args": ["${data?.mcp ?? '/path/to/nikao/desktop/mcp.js'}"] } }`}</Text>
          </>
        )}
        <Text style={st.step}>Then ask</Text>
        {ASKS.map((a) => (
          <View key={a} style={st.ask}>
            <Ionicons name="chatbubble-ellipses-outline" size={16} color={palette.textSecondary} />
            <Text style={st.askText} selectable>{a}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, minHeight: 88 },
  score: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -1 },
  heroTitle: { fontFamily: fonts.semibold, fontSize: 17, color: palette.text },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  title: { fontFamily: fonts.medium, fontSize: 15, color: palette.text },
  meta: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: palette.textSecondary },
  fix: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: palette.accent, marginTop: 2 },
  agentHead: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  agentIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  step: { fontFamily: fonts.semibold, fontSize: 12, color: palette.textMuted, marginTop: space.xs },
  code: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, monospace' }), fontSize: 12.5, lineHeight: 18, color: palette.text, backgroundColor: palette.bg, borderRadius: 10, padding: space.md, borderWidth: 1, borderColor: palette.border },
  ask: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', padding: space.md, borderRadius: 12, backgroundColor: palette.cardRaised },
  askText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: palette.text },
});
