// Night palette: the app is opened at night, in the hard moment. Green-black,
// cards a step lighter (depth without shadows), one green accent: success, "overcome".
export const palette = {
  bg: '#0A0D0B',
  card: '#131815',
  cardRaised: '#1B221E',
  border: 'rgba(220, 255, 235, 0.08)',
  borderStrong: 'rgba(220, 255, 235, 0.16)',
  text: '#EEF5F0',
  textSecondary: '#94A49B',
  textMuted: '#5F6C65',
  accent: '#34C77B',
  accentDeep: '#23A464',
  accentBright: '#4FDA92', // hover on accent
  accentSoft: 'rgba(52, 199, 123, 0.12)',
  accentGlow: 'rgba(52, 199, 123, 0.28)',
  onAccent: '#04140B',
  success: '#34C77B',
  successSoft: 'rgba(52, 199, 123, 0.12)',
  error: '#E57A6E',
  errorSoft: 'rgba(229, 122, 110, 0.12)',
};

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  // Scripture only.
  serif: 'LibreBaskerville_400Regular',
  serifItalic: 'LibreBaskerville_400Regular_Italic',
};

// 4pt grid.
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { md: 14, lg: 20, pill: 999 };
