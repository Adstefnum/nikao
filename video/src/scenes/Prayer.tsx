import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { DOWN, PRAY, Room, mixPose } from '../Room';
import { SERIF, palette } from '../theme';

export const Prayer: React.FC = () => {
  const f = useCurrentFrame();
  const k = interpolate(f, [0, 60], [0, 1], { extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
  const pose = { ...mixPose(DOWN, PRAY, k), breathe: Math.sin(f / 30) * 3 };
  const a = (from: number) => interpolate(f, [from, from + 24], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const out = interpolate(f, [160, 180], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const zoom = interpolate(f, [0, 180], [1.05, 1.12]);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: '540px 1000px' }}>
        <Room pose={pose} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 200, paddingLeft: 80, paddingRight: 80 }}>
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 58, lineHeight: 1.35, color: palette.text, textAlign: 'center', opacity: a(45), textShadow: '0 4px 30px rgba(0,0,0,0.9)' }}>
          “Lord, I can’t fight this alone.”
        </div>
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 72, color: '#f6e7c1', marginTop: 36, opacity: a(105), textShadow: '0 4px 30px rgba(0,0,0,0.9)' }}>
          “Help me.”
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
