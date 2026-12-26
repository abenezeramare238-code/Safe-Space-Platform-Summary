import type { Language } from './api';

const ENGLISH = new Set(('a about am and are at be beat because been but can do does for from had has have he help her him his hit how i if in is '
  + 'it me my no not of on or our please say she should tell that the they this to us was we what when where who why will with you your').split(' '));

/** The language of something she typed. When in doubt it is the one she chose for the app. */
export function detectText(text: string, chosen: Language): Language {
  const ethiopic = (text.match(/[\u1200-\u137F]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  if (ethiopic > latin) return 'am';
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.length && words.filter((w) => ENGLISH.has(w)).length / words.length >= 0.34) return 'en';
  return chosen;
}
