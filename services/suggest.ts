// Block suggestions: new sites, words and apps a user adds to their own blocks are
// shared without their name (relay: account/suggest), so the admin can block them for everyone.
type Blocks = { blocks?: { sites?: string[]; keywords?: string[]; apps?: string[] }[] };
export type SuggestItem = { type: 'site' | 'keyword' | 'app'; value: string };
export type Suggestion = SuggestItem & { item: string; count: number; firstSeen: number };

export const SUGGEST_NOTE = 'New items are shared without your name to help protect others.';

const all = (p: Blocks | null | undefined, k: 'sites' | 'keywords' | 'apps') => new Set((p?.blocks ?? []).flatMap((b) => b[k] ?? []));

/** Block items in `next` that were not in `prev`. Only whole sites (no patterns or pages). */
export function addedItems(prev: Blocks | null | undefined, next: Blocks): SuggestItem[] {
  const out: SuggestItem[] = [];
  for (const [k, type] of [['sites', 'site'], ['keywords', 'keyword'], ['apps', 'app']] as const) {
    const old = all(prev, k);
    for (const v of all(next, k)) if (!old.has(v) && !(type === 'site' && /[*/?#\s]/.test(v.replace(/^https?:\/\//, '')))) out.push({ type, value: v });
  }
  return out.slice(0, 30);
}
