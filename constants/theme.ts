// Night palette: the app is opened at night, in the hard moment. Warm near-black,
// cards a step lighter (depth without shadows), one gold accent for "overcome".
export const palette = {
  bg: '#0D0B09',
  card: '#181512',
  cardRaised: '#221E19',
  border: 'rgba(255, 240, 220, 0.08)',
  borderStrong: 'rgba(255, 240, 220, 0.16)',
  text: '#F6EFE6',
  textSecondary: '#A89C8E',
  textMuted: '#6E655B',
  gold: '#E6B15A',
  goldDeep: '#C8913A',
  goldSoft: 'rgba(230, 177, 90, 0.12)',
  goldGlow: 'rgba(230, 177, 90, 0.28)',
  onGold: '#1A1209',
  success: '#7FBF8E',
  successSoft: 'rgba(127, 191, 142, 0.12)',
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
