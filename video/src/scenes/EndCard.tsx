import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { INTER, SERIF, palette } from '../theme';

export const EndCard: React.FC<{ tagline?: string }> = ({ tagline = 'It blocks the search. It calls your brother.' }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = spring({ frame: f, fps, config: { damping: 14 } });
  const a = (from: number) => interpolate(f, [from, from + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const up = (from: number) => ({ opacity: a(from), transform: `translateY(${(1 - a(from)) * 16}px)` });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(60% 40% at 50% 38%, ${palette.accentGlow} 0%, ${palette.bg} 70%)`, alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 80 }}>
      <Img src={staticFile('icon.svg')} style={{ width: 300, height: 300, borderRadius: 68, transform: `scale(${0.7 + 0.3 * logo})`, opacity: logo, boxShadow: '0 20px 80px rgba(52,199,123,0.25)' }} />
      <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 124, letterSpacing: -4, color: palette.text, marginTop: 44, ...up(8) }}>Nikao</div>
      <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 44, color: palette.accent, marginTop: 4, ...up(14) }}>νικάω · I overcome</div>
      <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 40, lineHeight: 1.35, color: palette.textSecondary, marginTop: 56, maxWidth: 860, ...up(24) }}>{tagline}</div>
      <div style={{ marginTop: 64, height: 112, padding: '0 64px', borderRadius: 999, background: palette.accent, display: 'flex', alignItems: 'center', fontFamily: INTER, fontWeight: 600, fontSize: 46, color: palette.onAccent, ...up(34), boxShadow: '0 0 60px rgba(52,199,123,0.35)' }}>
        Download Nikao
      </div>
      <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 32, letterSpacing: 2, color: palette.textMuted, marginTop: 30, ...up(40) }}>Android · iOS · Desktop</div>
    </AbsoluteFill>
  );
};
