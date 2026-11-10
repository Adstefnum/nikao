import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { INTER, SERIF, palette } from '../theme';

const WORDS = 'Sin shall not have dominion over you.'.split(' ');

export const Verse: React.FC = () => {
  const f = useCurrentFrame();
  const out = interpolate(f, [90, 105], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(70% 50% at 50% 45%, rgba(246,231,193,0.10) 0%, ${palette.bg} 70%)`, alignItems: 'center', justifyContent: 'center', padding: 90, opacity: out }}>
      <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 84, lineHeight: 1.3, color: palette.text, textAlign: 'center' }}>
        {WORDS.map((w, i) => {
          const o = interpolate(f, [6 + i * 5, 18 + i * 5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return (
            <span key={i} style={{ opacity: o, display: 'inline-block', transform: `translateY(${(1 - o) * 14}px)`, marginRight: 22 }}>
              {w}
            </span>
          );
        })}
      </div>
      <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 40, letterSpacing: 2, color: palette.accent, marginTop: 48, opacity: interpolate(f, [50, 64], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
        Romans 6:14
      </div>
    </AbsoluteFill>
  );
};
