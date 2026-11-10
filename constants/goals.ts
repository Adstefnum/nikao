// Onboarding's first question: "What do you want to overcome?". Each goal turns on
// the matching content filter (a tightening, so it applies at once). Adult content
// is always on. Goals with no filter of their own are kept on the account for later.
export const GOALS = [
  { id: 'porn', title: 'Pornography and sexual content', category: 'adult', detail: 'Always blocked on every device' },
  { id: 'social', title: 'Social media', category: 'social', detail: 'Turns on the Social media filter' },
  { id: 'shopping', title: 'Shopping', category: 'shopping', detail: 'Turns on the Shopping filter' },
  { id: 'video', title: 'Movies and series, binge watching', category: 'video', detail: 'Turns on the Video and streaming filter' },
  { id: 'gaming', title: 'Gaming', category: 'gaming', detail: 'Turns on the Gaming filter' },
  { id: 'gambling', title: 'Gambling', category: 'gambling', detail: 'Turns on the Gambling filter' },
  { id: 'other', title: 'Something else', category: null, detail: 'Tell us in a few words' },
] as const;

/** The filters these goals turn on. */
export const goalCategories = (goals: string[] = []) =>
  GOALS.filter((g) => goals.includes(g.id) && g.category).map((g) => g.category as string);
