import React from 'react';
import { AbsoluteFill, interpolate, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Phone, Try, TryScreen } from '../Phone';
import { pulseAt } from '../pulse';
import { INTER, palette } from '../theme';

const HEADLINES: Record<string, string> = {
  search: 'Blocked.',
  vpn: 'A VPN? Blocked.',
  vpn2: 'Another VPN? Blocked.',
  telegram: 'Telegram? Blocked.',
};

export const TryScene: React.FC<{ tr: Try; partner: string; beats: number[]; headline?: string; tries?: number }> = ({ tr, partner, beats, headline, tries = 5 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (tr.from + f) / fps;
  const pulse = pulseAt(beats, t);
  const tension = (tr.n - 1) / Math.max(1, tries - 1); // 0 .. 1
  const blocked = f >= tr.blockAt;
  const shake = 1.5 + 9 * tension;
  const dx = (random(`x${tr.n}-${f}`) - 0.5) * shake * (blocked ? 0.4 : 1);
  const dy = (random(`y${tr.n}-${f}`) - 0.5) * shake * (blocked ? 0.4 : 1);
  const counter = spring({ frame: f, fps, config: { damping: 9, stiffness: 220 } });
  const head = spring({ frame: f - tr.blockAt - 4, fps, config: { damping: 14 } });
  const flash = interpolate(f, [0, 5], [0.45, 0], { extrapolateRight: 'clamp' });
  const text = headline ?? (tr.alert ? `${partner} is alerted.` : tr.n === 2 ? 'Blocked again.' : HEADLINES[tr.kind === 'app' ? tr.app! : 'search']);
  const glow = blocked ? `rgba(52,199,123,${0.22 + 0.25 * pulse})` : `rgba(120,170,220,${0.18 + 0.12 * pulse})`;
  const time = `11:${String(48 + tr.n * 2).padStart(2, '0')}`;
  return (
    <AbsoluteFill style={{ background: '#030504' }}>
      <AbsoluteFill style={{ background: `radial-gradient(60% 45% at 50% 58%, ${glow} 0%, rgba(0,0,0,0) 70%)` }} />
      {/* header */}
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 120 }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, letterSpacing: 8, color: palette.textSecondary, transform: `scale(${0.6 + 0.4 * counter})` }}>
          TRY {tr.n}
        </div>
        <div style={{ height: 96, marginTop: 6, fontFamily: INTER, fontWeight: 700, fontSize: 76, letterSpacing: -2, color: blocked ? palette.accent : palette.text, opacity: blocked ? head : 0, transform: `translateY(${(1 - head) * 20}px)` }}>
          {text}
        </div>
      </AbsoluteFill>
      {/* phone */}
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 300, transform: `translate(${dx}px, ${dy}px) scale(${1 + 0.008 * pulse * (1 + tension * 2)})` }}>
        <Phone scale={1.66} glow={glow}>
          <TryScreen tr={tr} partner={partner} time={time} pulse={pulse} />
        </Phone>
      </AbsoluteFill>
      {/* heartbeat vignette */}
      <AbsoluteFill style={{ background: `radial-gradient(75% 60% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,${0.55 + 0.3 * pulse * tension}) 100%)` }} />
      <AbsoluteFill style={{ background: '#dfeee6', opacity: tr.n > 1 ? flash : 0 }} />
    </AbsoluteFill>
  );
};
