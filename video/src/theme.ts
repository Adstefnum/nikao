import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';

// Same values as constants/theme.ts in the app.
export const palette = {
  bg: '#0A0D0B',
  card: '#131815',
  cardRaised: '#1B221E',
  border: 'rgba(220, 255, 235, 0.08)',
  text: '#EEF5F0',
  textSecondary: '#94A49B',
  textMuted: '#5F6C65',
  accent: '#34C77B',
  accentSoft: 'rgba(52, 199, 123, 0.12)',
  accentGlow: 'rgba(52, 199, 123, 0.28)',
  onAccent: '#04140B',
};

export const INTER = 'Inter';
export const SERIF = 'Libre Baskerville';

const faces: [string, string, string, 'normal' | 'italic'][] = [
  [INTER, 'Inter_400Regular.ttf', '400', 'normal'],
  [INTER, 'Inter_500Medium.ttf', '500', 'normal'],
  [INTER, 'Inter_600SemiBold.ttf', '600', 'normal'],
  [INTER, 'Inter_700Bold.ttf', '700', 'normal'],
  [SERIF, 'LibreBaskerville_400Regular.ttf', '400', 'normal'],
  [SERIF, 'LibreBaskerville_400Regular_Italic.ttf', '400', 'italic'],
];
for (const [family, file, weight, style] of faces) {
  loadFont({ family, url: staticFile(`fonts/${file}`), weight, style });
}

// KJV, from constants/confessions.ts.
export const VERSES: Record<string, { ref: string; verse: string }> = {
  'gal5-16': { ref: 'Galatians 5:16', verse: 'Walk in the Spirit, and ye shall not fulfil the lust of the flesh.' },
  '1co10-13': { ref: '1 Corinthians 10:13', verse: 'God is faithful, who will not suffer you to be tempted above that ye are able.' },
  'jas4-7': { ref: 'James 4:7', verse: 'Submit yourselves therefore to God. Resist the devil, and he will flee from you.' },
  '2ti2-22': { ref: '2 Timothy 2:22', verse: 'Flee also youthful lusts: but follow righteousness, faith, charity, peace.' },
  '1jn5-4': { ref: '1 John 5:4', verse: 'For whatsoever is born of God overcometh the world.' },
};

export const nth = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);
