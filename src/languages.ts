export const languages = {
  es: { name: 'Español', locale: 'es-MX', example: 'pelota', greeting: 'hola' },
  en: { name: 'Inglés', locale: 'en-US', example: 'ball', greeting: 'hello' },
  fr: { name: 'Francés', locale: 'fr-FR', example: 'ballon', greeting: 'bonjour' },
  pt: { name: 'Portugués', locale: 'pt-BR', example: 'bola', greeting: 'olá' },
} as const;

export type Language = keyof typeof languages;
export const languageOptions = Object.keys(languages) as Language[];
export const initialLanguage: Language = 'es';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.hasOwn(languages, value);
}

export type LanguagePreferences = {
  enabled: Language[];
  preferred: Language;
};

export const initialPreferences: LanguagePreferences = {
  enabled: [initialLanguage],
  preferred: initialLanguage,
};

export function readLanguagePreferences(value: unknown): LanguagePreferences {
  if (typeof value !== 'object' || value === null) return initialPreferences;
  const stored = value as { enabled?: unknown; preferred?: unknown };
  const enabled = Array.isArray(stored.enabled) ? [...new Set(stored.enabled.filter(isLanguage))] : [];
  if (enabled.length === 0) return initialPreferences;
  const preferred = isLanguage(stored.preferred) && enabled.includes(stored.preferred)
    ? stored.preferred : enabled[0];
  return { enabled, preferred };
}

export function voiceForLanguage<T extends { language: string }>(language: Language, available: readonly T[]) {
  const preferred = languages[language].locale.toLowerCase();
  const matches = available.filter((voice) => voice.language.toLowerCase().split(/[-_]/)[0] === language);
  return matches.find((voice) => voice.language.toLowerCase().replaceAll('_', '-') === preferred) ?? matches[0];
}
