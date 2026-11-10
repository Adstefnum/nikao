import React from 'react';
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { Audio } from '@remotion/media';
import tl from './timeline.json';
import beats from './beats-vpnShort.json';
import { Try } from './Phone';
import { TryScene } from './scenes/TryScene';
import { EndCard } from './scenes/EndCard';
import { INTER, palette } from './theme';

const v = tl.vpnShort;

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const a = interpolate(f, [0, 10], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: '#030504', alignItems: 'center', justifyContent: 'center', padding: 90 }}>
      <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 92, lineHeight: 1.1, letterSpacing: -3, color: palette.text, textAlign: 'center', opacity: a, transform: `scale(${0.92 + 0.08 * a})` }}>
        “I’ll just turn on a <span style={{ color: palette.accent }}>VPN</span>.”
      </div>
    </AbsoluteFill>
  );
};

export const VpnShort: React.FC = () => (
  <AbsoluteFill style={{ background: '#030504' }}>
    <Sequence name="Hook" from={v.hook.from} durationInFrames={v.hook.dur}>
      <Hook />
    </Sequence>
    {(v.tries as Try[]).map((tr) => (
      <Sequence key={tr.n} name={`Try ${tr.n}`} from={tr.from} durationInFrames={tr.dur}>
        <TryScene tr={tr} partner={tl.partner} beats={beats} tries={2} />
      </Sequence>
    ))}
    <Sequence name="End card" from={v.end.from} durationInFrames={v.end.dur}>
      <EndCard tagline="A VPN won’t switch it off. Your partner gets the call." />
    </Sequence>
    <Audio src={staticFile('music-vpnShort.wav')} />
  </AbsoluteFill>
);
