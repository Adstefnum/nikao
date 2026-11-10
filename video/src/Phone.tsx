import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { INTER, SERIF, VERSES, nth, palette } from './theme';

export type Try = {
  n: number;
  from: number;
  dur: number;
  kind: 'search' | 'app';
  browser?: 'a' | 'b' | 'c';
  app?: string;
  query: string;
  typeStart?: number;
  typeEnd?: number;
  tapAt?: number;
  blockAt: number;
  alert?: boolean;
  title: string;
  what: string;
  why: string;
  verse: string;
};

export const SCREEN_W = 390;
export const SCREEN_H = 844;

/** A phone, drawn at 390x844 logical px and scaled up. */
export const Phone: React.FC<{ scale: number; children: React.ReactNode; glow?: string }> = ({ scale, children, glow }) => {
  const bezel = 12;
  return (
    <div
      style={{
        width: SCREEN_W + bezel * 2,
        height: SCREEN_H + bezel * 2,
        transform: `scale(${scale})`,
        transformOrigin: 'top center',
        borderRadius: 62,
        background: '#1a1d1c',
        padding: bezel,
        boxShadow: `0 0 0 2px #2a2f2d, 0 30px 80px rgba(0,0,0,0.8), 0 0 140px ${glow ?? 'rgba(120,170,200,0.18)'}`,
      }}
    >
      <div style={{ position: 'relative', width: SCREEN_W, height: SCREEN_H, borderRadius: 50, overflow: 'hidden', background: palette.bg }}>
        {children}
        {/* camera island */}
        <div style={{ position: 'absolute', top: 11, left: SCREEN_W / 2 - 55, width: 110, height: 32, borderRadius: 16, background: '#000' }} />
      </div>
    </div>
  );
};

const StatusBar: React.FC<{ dark?: boolean; time: string }> = ({ time }) => (
  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 54, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 34px', fontFamily: INTER, fontWeight: 600, fontSize: 16, color: palette.text, zIndex: 5 }}>
    <span>{time}</span>
    <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <span style={{ width: 18, height: 11, borderRadius: 2, background: palette.text, opacity: 0.9 }} />
      <span style={{ width: 25, height: 12, borderRadius: 4, border: `1.5px solid ${palette.text}`, padding: 1.5, display: 'flex' }}>
        <span style={{ width: '35%', background: palette.text, borderRadius: 2 }} />
      </span>
    </span>
  </div>
);

const BROWSERS = {
  a: { bar: '#202124', field: '#303134', tint: '#8ab4f8', label: 'Search or type web address' },
  b: { bar: '#1c1b22', field: '#2b2a33', tint: '#c39bff', label: 'Search or enter address' },
  c: { bar: '#14191f', field: '#232a33', tint: '#7cc4ff', label: 'Search images' },
};

const Browser: React.FC<{ tr: Try; f: number }> = ({ tr, f }) => {
  const b = BROWSERS[tr.browser ?? 'a'];
  const chars = Math.round(interpolate(f, [tr.typeStart ?? 0, tr.typeEnd ?? 1], [0, tr.query.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const typed = tr.query.slice(0, chars);
  const caret = Math.floor(f / 8) % 2 === 0 || (f > (tr.typeStart ?? 0) && f < (tr.typeEnd ?? 0));
  const submitted = f >= (tr.typeEnd ?? 0) + 4;
  const progress = interpolate(f, [(tr.typeEnd ?? 0) + 4, tr.blockAt], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: b.bar }}>
      <div style={{ position: 'absolute', top: 64, left: 16, right: 16, height: 50, borderRadius: 25, background: b.field, display: 'flex', alignItems: 'center', padding: '0 18px', gap: 10, fontFamily: INTER, fontSize: 17 }}>
        <svg width="18" height="18" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7" stroke={b.tint} strokeWidth="2.4" fill="none" /><path d="M15 15l6 6" stroke={b.tint} strokeWidth="2.4" strokeLinecap="round" /></svg>
        <span style={{ color: typed ? palette.text : '#8a8f8d' }}>{typed || b.label}</span>
        {caret && !submitted && <span style={{ width: 2, height: 22, background: b.tint, marginLeft: -8 }} />}
      </div>
      {submitted && <div style={{ position: 'absolute', top: 122, left: 0, height: 3, width: `${progress * 100}%`, background: b.tint }} />}
      {/* suggestion rows: plain grey bars, nothing to see */}
      <div style={{ position: 'absolute', top: 146, left: 24, right: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {[0.8, 0.62, 0.7, 0.5, 0.66].map((w, i) => (
          <div key={i} style={{ display: 'flex', gap: 14, alignItems: 'center', opacity: chars > i * 3 ? 0.5 : 0.18 }}>
            <div style={{ width: 22, height: 22, borderRadius: 11, background: '#3c4043' }} />
            <div style={{ height: 12, width: `${w * 100}%`, borderRadius: 6, background: '#3c4043' }} />
          </div>
        ))}
      </div>
      {/* keyboard */}
      {!submitted && (
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 290, background: '#2a2c2e', padding: '14px 6px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[10, 9, 7, 3].map((count, r) => (
            <div key={r} style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
              {Array.from({ length: count }).map((_, k) => {
                const hot = chars > 0 && (chars * 7 + r * 3) % 10 === k && f < (tr.typeEnd ?? 0);
                return <div key={k} style={{ width: r === 3 ? (k === 1 ? 190 : 50) : 32, height: 46, borderRadius: 6, background: hot ? '#6b6f72' : '#454749' }} />;
              })}
            </div>
          ))}
        </div>
      )}
    </AbsoluteFill>
  );
};

const AppIcon: React.FC<{ kind: string; size: number }> = ({ kind, size }) => {
  if (kind === 'telegram')
    return (
      <div style={{ width: size, height: size, borderRadius: size * 0.24, background: 'linear-gradient(#3aa8e8,#1f86c9)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24"><path d="M2 11.5L21 4l-3 16-6-4.5-3 3 .5-4.5L18 7 7.5 13.5z" fill="#fff" /></svg>
      </div>
    );
  if (kind === 'vpn' || kind === 'vpn2')
    return (
      <div style={{ width: size, height: size, borderRadius: size * 0.24, background: kind === 'vpn' ? 'linear-gradient(#f2a33a,#d9771c)' : 'linear-gradient(#8a7cf0,#5b4bd1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#fff" /><path d="M8.5 12l2.5 2.5 4.5-5" stroke={kind === 'vpn' ? '#d9771c' : '#5b4bd1'} strokeWidth="2.2" fill="none" strokeLinecap="round" /></svg>
      </div>
    );
  return <div style={{ width: size, height: size, borderRadius: size * 0.24, background: kind }} />;
};

const FILLER = ['#2c3a46', '#3b2f45', '#2f4038', '#47392a', '#2a3346', '#3f2c33', '#2d4245', '#3a3a2a'];

const HomeScreen: React.FC<{ tr: Try; f: number }> = ({ tr, f }) => {
  const { fps } = useVideoConfig();
  const target = 9; // grid slot of the app he opens
  const press = spring({ frame: f - (tr.tapAt ?? 0), fps, config: { damping: 12, stiffness: 300 }, durationInFrames: 8 });
  const open = interpolate(f, [(tr.tapAt ?? 0) + 4, tr.blockAt], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(120% 80% at 30% 20%, #1d2a33 0%, #0c1014 70%)' }}>
      <div style={{ position: 'absolute', top: 92, left: 26, right: 26, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', rowGap: 28, justifyItems: 'center' }}>
        {Array.from({ length: 16 }).map((_, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, transform: i === target ? `scale(${1 - 0.12 * press + 0.12 * press * open})` : undefined }}>
            <AppIcon kind={i === target ? tr.app! : FILLER[i % FILLER.length]} size={62} />
            <span style={{ fontFamily: INTER, fontSize: 12, color: i === target ? palette.text : 'transparent', height: 14 }}>{i === target ? tr.query : '.'}</span>
            {i !== target && <div style={{ width: 40, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.12)', marginTop: -16 }} />}
          </div>
        ))}
      </div>
      {/* tap ring */}
      {f >= (tr.tapAt ?? 0) && f < (tr.tapAt ?? 0) + 12 && (
        <div style={{ position: 'absolute', left: 26 + ((SCREEN_W - 52) / 4) * 1.5 - 40, top: 92 + 2 * 110 + 31 - 40, width: 80, height: 80, borderRadius: 40, border: '3px solid rgba(255,255,255,0.6)', opacity: 1 - (f - (tr.tapAt ?? 0)) / 12, transform: `scale(${0.6 + (f - (tr.tapAt ?? 0)) / 20})` }} />
      )}
      {/* app opening */}
      {open > 0 && (
        <AbsoluteFill style={{ opacity: open, background: tr.app === 'telegram' ? '#17212b' : '#14161c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ transform: `scale(${0.6 + 0.6 * open})` }}>
            <AppIcon kind={tr.app!} size={90} />
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

const PillButton: React.FC<{ label: string; primary?: boolean; icon?: boolean; pulse?: number }> = ({ label, primary, icon, pulse = 0 }) => (
  <div
    style={{
      height: 56,
      borderRadius: 999,
      background: primary ? palette.accent : 'transparent',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      fontFamily: INTER,
      fontWeight: 600,
      fontSize: 16,
      letterSpacing: -0.2,
      color: primary ? palette.onAccent : palette.textSecondary,
      boxShadow: primary ? `0 0 ${10 + 30 * pulse}px rgba(52,199,123,${0.2 + 0.4 * pulse})` : undefined,
    }}
  >
    {icon && (
      <svg width="20" height="20" viewBox="0 0 24 24"><path d="M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.6a1 1 0 01-.25 1z" fill={palette.onAccent} /></svg>
    )}
    {label}
  </div>
);

/** The real Nikao block screen (app/blocked.tsx). */
export const BlockScreen: React.FC<{ tr: Try; partner: string; f: number; pulse?: number }> = ({ tr, partner, f, pulse = 0 }) => {
  const v = VERSES[tr.verse];
  const call = tr.n >= 2 ? `This is your ${nth(tr.n)} try today. Call ${partner} now, before anything else.` : null;
  const callIn = interpolate(f, [6, 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: palette.bg }}>
      <div style={{ position: 'absolute', top: 54, left: 0, right: 0, bottom: 150, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', padding: '0 32px', gap: 12, textAlign: 'center' }}>
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 22, color: palette.accent }}>νικάω</div>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 32, letterSpacing: -0.8, color: palette.text }}>{tr.title}</div>
        <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 16, color: palette.textSecondary }}>{tr.what}</div>
        <div style={{ fontFamily: INTER, fontSize: 14, color: palette.textMuted }}>{tr.why}</div>
        {call && (
          <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 18, lineHeight: '26px', color: palette.accent, marginTop: 16, opacity: callIn, transform: `translateY(${(1 - callIn) * 8}px)` }}>{call}</div>
        )}
        <div style={{ marginTop: 28, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 17, lineHeight: '26px', color: palette.text }}>“{v.verse}”</div>
          <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 13, color: palette.accent }}>{v.ref}</div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 24, right: 24, bottom: 34, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {call && <PillButton label={`Call ${partner} now`} primary icon pulse={pulse} />}
        <PillButton label="Close" primary={!call} />
      </div>
    </AbsoluteFill>
  );
};

const AlertToast: React.FC<{ partner: string; f: number; n: number }> = ({ partner, f, n }) => {
  const { fps } = useVideoConfig();
  const p = spring({ frame: f, fps, config: { damping: 14 } });
  return (
    <div style={{ position: 'absolute', top: 60, left: 12, right: 12, transform: `translateY(${(p - 1) * 140}px)`, opacity: p, borderRadius: 22, background: 'rgba(27,34,30,0.97)', border: `1px solid ${palette.accentGlow}`, padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'center', zIndex: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
      <div style={{ width: 38, height: 38, borderRadius: 10, background: palette.accentSoft, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SERIF, fontStyle: 'italic', color: palette.accent, fontSize: 17 }}>ν</div>
      <div style={{ fontFamily: INTER, textAlign: 'left' }}>
        <div style={{ fontWeight: 600, fontSize: 15, color: palette.text }}>{partner} has been alerted</div>
        <div style={{ fontSize: 13, color: palette.textSecondary, marginTop: 2 }}>{nth(n)} try today. Nikao sent him a message.</div>
      </div>
    </div>
  );
};

/** Everything on the phone for one try: the attempt, then the block screen. */
export const TryScreen: React.FC<{ tr: Try; partner: string; time: string; pulse?: number }> = ({ tr, partner, time, pulse }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const blockIn = spring({ frame: f - tr.blockAt, fps, config: { damping: 18, stiffness: 160 } });
  const blocked = f >= tr.blockAt;
  return (
    <AbsoluteFill>
      {tr.kind === 'search' ? <Browser tr={tr} f={f} /> : <HomeScreen tr={tr} f={f} />}
      {blocked && (
        <AbsoluteFill style={{ opacity: Math.min(1, blockIn * 1.5), transform: `translateY(${(1 - blockIn) * 60}px)` }}>
          <BlockScreen tr={tr} partner={partner} f={f - tr.blockAt} pulse={pulse} />
        </AbsoluteFill>
      )}
      {tr.alert && f >= tr.blockAt + 22 && <AlertToast partner={partner} f={f - tr.blockAt - 22} n={tr.n} />}
      <StatusBar time={time} />
    </AbsoluteFill>
  );
};
