import React from 'react';
import { AbsoluteFill } from 'remotion';

/**
 * A dark bedroom at night and a man on the edge of the bed, drawn as a flat silhouette.
 * No real people: plain SVG shapes only.
 */
export type Pose = {
  handY: number; // where his hands are
  handGap: number; // half the distance between his hands
  elbowY: number;
  headDrop: number; // px the head bows down
  phone: { x: number; y: number; rot: number; inHand: boolean } | null;
  light: number; // phone light on his face, 0..1
  lightColor: string; // rgb triplet, e.g. "150,190,230"
  warm: number; // warm light from the window (prayer), 0..1
  breathe?: number; // small body move, px
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  handY: lerp(a.handY, b.handY, t),
  handGap: lerp(a.handGap, b.handGap, t),
  elbowY: lerp(a.elbowY, b.elbowY, t),
  headDrop: lerp(a.headDrop, b.headDrop, t),
  phone: a.phone && b.phone ? { x: lerp(a.phone.x, b.phone.x, t), y: lerp(a.phone.y, b.phone.y, t), rot: lerp(a.phone.rot, b.phone.rot, t), inHand: t < 0.5 ? a.phone.inHand : b.phone.inHand } : t < 0.5 ? a.phone : b.phone,
  light: lerp(a.light, b.light, t),
  lightColor: t < 0.5 ? a.lightColor : b.lightColor,
  warm: lerp(a.warm, b.warm, t),
  breathe: lerp(a.breathe ?? 0, b.breathe ?? 0, t),
});

export const HOLD: Pose = { handY: 1185, handGap: 42, elbowY: 1330, headDrop: 12, phone: { x: 540, y: 1135, rot: 0, inHand: true }, light: 1, lightColor: '150,190,230', warm: 0 };
export const LAP: Pose = { handY: 1430, handGap: 46, elbowY: 1360, headDrop: 34, phone: { x: 540, y: 1395, rot: 0, inHand: true }, light: 0.35, lightColor: '52,199,123', warm: 0 };
export const DOWN: Pose = { handY: 1440, handGap: 70, elbowY: 1370, headDrop: 30, phone: { x: 850, y: 1520, rot: 90, inHand: false }, light: 0, lightColor: '52,199,123', warm: 0.15 };
export const PRAY: Pose = { handY: 985, handGap: 0, elbowY: 1240, headDrop: 46, phone: { x: 850, y: 1520, rot: 90, inHand: false }, light: 0, lightColor: '52,199,123', warm: 1 };

const INK = '#020403';

export const Room: React.FC<{ pose: Pose; flicker?: number }> = ({ pose, flicker = 0 }) => {
  const { handY, handGap, elbowY, headDrop, phone, light, lightColor, warm } = pose;
  const b = pose.breathe ?? 0;
  const headY = 770 + headDrop + b;
  const shoulderY = 1010 + b;
  const li = Math.max(0, Math.min(1, light * (1 - flicker * 0.4)));
  return (
    <AbsoluteFill style={{ background: '#030504' }}>
      <svg viewBox="0 0 1080 1920" width="1080" height="1920">
        <defs>
          <radialGradient id="phoneLight" cx={phone?.x ?? 540} cy={(phone?.y ?? 1135) - 120} r="620" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={`rgb(${lightColor})`} stopOpacity={0.55 * li} />
            <stop offset="0.45" stopColor={`rgb(${lightColor})`} stopOpacity={0.14 * li} />
            <stop offset="1" stopColor={`rgb(${lightColor})`} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="face" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={`rgb(${lightColor})`} stopOpacity={0.55 * li} />
            <stop offset="0.6" stopColor={`rgb(${lightColor})`} stopOpacity={0.12 * li} />
            <stop offset="1" stopColor={`rgb(${lightColor})`} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#07100e" />
            <stop offset="1" stopColor="#040706" />
          </linearGradient>
          <radialGradient id="moon" cx="820" cy="420" r="420" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={warm > 0.5 ? '#f6e7c1' : '#b9d3e6'} stopOpacity={0.16 + 0.3 * warm} />
            <stop offset="1" stopColor="#b9d3e6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ray" x1="820" y1="420" x2="540" y2="1300" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#f6e7c1" stopOpacity={0.32 * warm} />
            <stop offset="1" stopColor="#f6e7c1" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="rim" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#f6e7c1" stopOpacity={0.18 + 0.5 * warm} />
            <stop offset="0.5" stopColor="#f6e7c1" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* wall + window */}
        <rect width="1080" height="1920" fill="url(#wall)" />
        <rect x="660" y="230" width="320" height="420" rx="6" fill={warm > 0 ? `rgba(40,48,46,${0.5 + 0.5 * warm})` : '#0b1416'} />
        <circle cx="880" cy="330" r="36" fill="#cfe0e8" opacity={0.35 + 0.3 * warm} />
        <path d="M660 440H980M820 230V650" stroke="#030504" strokeWidth="16" />
        <rect x="660" y="230" width="320" height="420" rx="6" fill="none" stroke="#030504" strokeWidth="18" />
        <rect width="1080" height="1920" fill="url(#moon)" />
        {warm > 0 && <polygon points="660,250 980,250 780,1500 240,1500" fill="url(#ray)" />}

        {/* bed */}
        <rect x="-20" y="1470" width="1120" height="470" fill="#060a09" />
        <rect x="-20" y="1470" width="1120" height="10" fill="#0f1714" />

        {/* phone lying on the bed (face down) */}
        {phone && !phone.inHand && (
          <g transform={`translate(${phone.x} ${phone.y}) rotate(${phone.rot})`}>
            <rect x="-14" y="-60" width="28" height="120" rx="8" fill="#0d1210" stroke="#1e2723" strokeWidth="3" />
          </g>
        )}

        {/* light from the phone on the room */}
        <rect width="1080" height="1920" fill="url(#phoneLight)" />

        {/* the man */}
        <g>
          {/* torso */}
          <path d={`M250 1940 L300 ${1130 + b} Q320 ${shoulderY - 50} 450 ${shoulderY - 70} L630 ${shoulderY - 70} Q760 ${shoulderY - 50} 780 ${1130 + b} L830 1940 Z`} fill={INK} />
          <path d={`M250 1940 L300 ${1130 + b} Q320 ${shoulderY - 50} 450 ${shoulderY - 70} L630 ${shoulderY - 70} Q760 ${shoulderY - 50} 780 ${1130 + b} L830 1940 Z`} fill="url(#rim)" />
          {/* neck */}
          <rect x="500" y={headY + 60} width="80" height={Math.max(40, shoulderY - 60 - headY - 40)} fill={INK} />
          {/* head */}
          <ellipse cx="540" cy={headY} rx="98" ry={118 - headDrop * 0.4} fill={INK} />
          <ellipse cx="540" cy={headY} rx="98" ry={118 - headDrop * 0.4} fill="url(#face)" />
          <ellipse cx="540" cy={headY} rx="98" ry={118 - headDrop * 0.4} fill="url(#rim)" />
          {/* arms */}
          <path d={`M390 ${shoulderY} Q330 ${elbowY - 120} 360 ${elbowY} Q420 ${elbowY + 20} ${540 - handGap} ${handY}`} stroke={INK} strokeWidth="78" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M690 ${shoulderY} Q750 ${elbowY - 120} 720 ${elbowY} Q660 ${elbowY + 20} ${540 + handGap} ${handY}`} stroke={INK} strokeWidth="78" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {/* hands */}
          <ellipse cx={540 - handGap} cy={handY} rx="42" ry="48" fill={INK} />
          <ellipse cx={540 + handGap} cy={handY} rx="42" ry="48" fill={INK} />
          {/* phone in hand: we see its back; the screen faces him */}
          {phone && phone.inHand && (
            <g transform={`translate(${phone.x} ${phone.y}) rotate(${phone.rot})`}>
              <rect x="-50" y="-92" width="100" height="184" rx="18" fill="#0b0f0e" stroke={`rgba(${lightColor},${0.3 + 0.6 * li})`} strokeWidth="4" />
              <circle cx="-24" cy="-64" r="9" fill="#151b19" />
            </g>
          )}
          {/* thumbs over the phone edge */}
          {phone && phone.inHand && (
            <>
              <ellipse cx={540 - handGap - 6} cy={handY - 30} rx="20" ry="34" fill={INK} />
              <ellipse cx={540 + handGap + 6} cy={handY - 30} rx="20" ry="34" fill={INK} />
            </>
          )}
        </g>
      </svg>
    </AbsoluteFill>
  );
};
