// A matte object on a dark desk. Three depths, no hue in the neutrals:
// desk (`base`, behind the tab labels) < panel (`bg`, what every screen sits on) < `card`.
// `well` is pressed into the panel (inputs, quiet buttons). Green is the only colour and it
// means "Nikao is doing its work": the primary action, a running block, the seal's light.
export const palette = {
  base: '#0E0E0F',
  bg: '#1A1A1B',
  well: '#131314',
  card: '#242425',
  cardRaised: '#2E2E30',
  border: 'rgba(255, 255, 255, 0.07)',
  borderStrong: 'rgba(255, 255, 255, 0.14)',
  text: '#F5F5F3',
  textSecondary: '#A6A6A2',
  textMuted: '#868682',
  accent: '#4CC38A',
  accentDeep: '#3BA774',
  accentBright: '#63D69D', // hover on accent
  accentSoft: 'rgba(76, 195, 138, 0.12)',
  accentGlow: 'rgba(76, 195, 138, 0.32)',
  onAccent: '#06140C',
  success: '#4CC38A',
  successSoft: 'rgba(76, 195, 138, 0.12)',
  error: '#E5786D',
  errorSoft: 'rgba(229, 120, 109, 0.12)',
};

export const fonts = {
  light: 'Geist_300Light', // display numerals only
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_600SemiBold', // the heaviest weight in use: hierarchy comes from size, not mass
  // Scripture only.
  serif: 'LibreBaskerville_400Regular',
  serifItalic: 'LibreBaskerville_400Regular_Italic',
};

/** Type roles. Screens pick a role; they do not invent sizes. */
export const type = {
  display: { fontFamily: fonts.light, fontSize: 60, lineHeight: 64, letterSpacing: -2.2, color: palette.text },
  title: { fontFamily: fonts.medium, fontSize: 30, lineHeight: 36, letterSpacing: -0.9, color: palette.text },
  heading: { fontFamily: fonts.medium, fontSize: 21, lineHeight: 27, letterSpacing: -0.4, color: palette.text },
  row: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 23, letterSpacing: -0.2, color: palette.text },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: palette.text },
  detail: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: palette.textSecondary },
  caption: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 18, color: palette.textMuted },
} as const;

// 4pt grid.
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { md: 16, lg: 26, panel: 38, pill: 999 };
