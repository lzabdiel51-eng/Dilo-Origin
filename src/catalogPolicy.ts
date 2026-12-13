import type { Language } from './languages';
import { approvedId, reviewedThrough } from './catalogApproved';

// Applies to the external provider only, not personally authored boards or photos.
export const CATALOG_POLICY_VERSION = 2;
const blockedTopics = new Set([
  'drugs', 'drug addiction', 'addiction', 'alcohol', 'alcoholism',
  'smoking', 'gambling', 'weapon', 'war', 'sexual practice',
]);
const offensiveWords: Record<Language, string> = {
  es: 'mierda joder gilipollas imbecil idiota puta putas puto putos cabron cabrona pendejo pendeja chingar pinche carajo culero culera verga maricon',
  en: 'shit shits shitty fuck fucks fucking fucked bitch bitches bastard bastards asshole assholes cunt cunts piss pissed damn crap whore whores slut sluts faggot retard retarded idiot moron ass asses arse arses dumb dumbass dumbasses imbecile imbeciles goddamn goddammit damned hell bloody wanker wankers bollocks twat twats dick dickhead douche douchebag jackass',
  fr: 'merde putain pute putes salope salopes connard connards connasse chier enfoire',
  pt: 'merda porra caralho foda puta putas puto putos buceta cu cuzao',
};
const blockedWords = Object.fromEntries(Object.entries(offensiveWords).map(([locale, words]) =>
  [locale, new Set(words.split(' '))])) as Record<Language, Set<string>>;

export type ApiEntry = {
  _id?: unknown;
  keywords?: { keyword?: unknown }[];
  sex?: boolean;
  violence?: boolean;
  aac?: boolean;
  skin?: boolean;
  hair?: boolean;
  tags?: unknown;
  categories?: unknown;
  lastUpdated?: unknown;
};

export function normalizedLabel(value: string, language: Language) {
  return value.trim().toLocaleLowerCase(language).normalize('NFD').replace(/\p{M}/gu, '');
}

export function isAllowedLabel(label: string, language: Language) {
  if (language === 'en' && normalizedLabel(label, language) === 'prick') return false;
  return !((normalizedLabel(label, language).match(/[\p{L}\p{N}]+/gu) ?? [])
    .some(word => blockedWords[language].has(word)));
}

export function isAllowedEntry(entry: ApiEntry | null) {
  if (!entry || typeof entry._id !== 'number' || !Number.isSafeInteger(entry._id) ||
      !approvedId(entry._id) || entry.sex !== false || entry.violence !== false ||
      typeof entry.lastUpdated !== 'string' || !Number.isFinite(Date.parse(entry.lastUpdated)) ||
      Date.parse(entry.lastUpdated) > Date.parse(reviewedThrough)) return false;
  const metadata = [entry.tags, entry.categories].filter(Array.isArray).flat();
  return metadata.length > 0 && metadata.every(topic => typeof topic === 'string' &&
    !blockedTopics.has(topic.trim().toLowerCase()));
}
