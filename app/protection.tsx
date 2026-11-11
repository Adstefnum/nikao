import { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import NikaoLock from '@/modules/nikao-lock';
import { Banner, Button, Header, Screen, Section } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { LayerTiles, useLayers } from '@/components/layers';
import { IosProtection } from '@/components/iossetup';
import { Tile, grid } from '@/components/tile';
import { palette, space, type } from '@/constants/theme';
import { DeviceOnly } from '@/components/hosted';
import { HOSTED } from '@/services/hosted';

// iOS has its own steps (Screen Time, DNS profile, Safari filter): components/iossetup.tsx.
export default function ProtectionScreen() {
  if (HOSTED) return <DeviceOnly title="Protection setup" />;
  return Platform.OS === 'ios' ? <IosProtection /> : <Protection />;
}

function Protection() {
  const { policy, commit, modal, error } = usePolicy();
  const { s, a11y, start, refresh, on, total, done } = useLayers();
  // All on: lock the door behind us (strict mode) and offer the "Block this" tile once.
  useEffect(() => {
    if (!done || !policy || policy.strict) return;
    commit({ ...policy, strict: true }).then(() => NikaoLock.addTile());
  }, [done, policy?.strict]);
  if (!policy) return null;

  return (
    <Screen header={<Header title="Protection setup" />}>
      <View style={st.hero}>
        <Text style={st.caption}>Protection layers on</Text>
        <Text style={st.count}>{on}<Text style={st.of}> of {total}</Text></Text>
        {!done && <Button label="Turn on protection" onPress={start} />}
      </View>
      <Banner kind="error">{error}</Banner>

      <LayerTiles s={s} a11y={a11y} refresh={refresh} />

      {/* A line and more air: what follows is optional, not one of the five layers. */}
      <View style={st.rule} />
      <Section>Extra hold</Section>
      <View style={grid}>
        {/* Strict mode works through the blocker, so it waits for it: until then the tile says so and a tap starts the blocker step. Turning it off goes through the lock. */}
        <Tile small icons={['lock-closed-outline']} tone={policy.strict ? 'on' : 'off'} title="Strict mode" lines={[!s.a11y ? 'Turn on the Blocker first' : policy.strict ? 'On' : 'Tap to turn on']} onPress={s.a11y ? () => commit({ ...policy, strict: !policy.strict }) : a11y.open} />
        <Tile small icons={['infinite-outline']} title="Always-on VPN" lines={['Set it by hand']} onPress={() => NikaoLock.openVpnSettings()} />
        <Tile small icons={['add-circle-outline']} title="Quick tile" lines={['Add "Block this"']} onPress={() => NikaoLock.addTile()} />
      </View>
      {modal}
      {a11y.modal}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.sm, paddingBottom: space.lg },
  caption: { ...type.detail, fontSize: 15 },
  count: { ...type.display, fontVariant: ['tabular-nums'], marginBottom: space.lg },
  of: { color: palette.textMuted },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: palette.borderStrong, marginTop: space.xl, marginBottom: space.sm },
});
