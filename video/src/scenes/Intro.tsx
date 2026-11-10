import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { HOLD, Room } from '../Room';
import { INTER, SERIF, palette } from '../theme';

export const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const zoom = interpolate(f, [0, durationInFrames], [1, 1.35], { easing: Easing.in(Easing.cubic) });
  const flicker = (Math.sin(f * 0.9) + Math.sin(f * 2.3)) * 0.25 + 0.25;
  const a = (from: number) => interpolate(f, [from, from + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const out = interpolate(f, [durationInFrames - 18, durationInFrames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: '540px 1100px' }}>
        <Room pose={{ ...HOLD, breathe: Math.sin(f / 18) * 4 }} flicker={flicker} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 250, opacity: out }}>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 40, letterSpacing: 6, color: palette.textSecondary, opacity: a(8) }}>11:47 PM</div>
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 64, color: palette.text, marginTop: 40, opacity: a(48), textAlign: 'center', lineHeight: 1.3 }}>
          “Just one quick look.”
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
