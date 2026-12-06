import Storage from 'expo-sqlite/kv-store';
import { categories, isCategory, starterBoard, type Category } from './board';
import { loadLanguagePreferences } from './languagePreferences';
import type { PictogramSize } from './pictogramSize';
import type { PictogramColors } from './pictogramColors';
import { initialLanguage, initialPreferences, isLanguage, languageOptions, type Language, type LanguagePreferences } from './languages';

export const MAX_PROFILES = 5;
export const MAX_CATEGORIES = 40;

export type PictogramReference = { id: number; source: string } & PictogramColors;
export type ProfileCategory = { id: string; name: string; visible: boolean; pictogram?: PictogramReference };
export type ProfileCard = {
  label: string;
  categoryId: string;
  photo?: string;
  language: Language;
} & PictogramReference;
export type BoardProfile = {
  id: string;
  name: string;
  preferences: LanguagePreferences;
  pictogramSize?: PictogramSize;
  categories: ProfileCategory[];
  cards: ProfileCard[];
};
export type Profiles = { activeId: string; items: BoardProfile[] };

const storageKey = 'dilo.perfiles.v1';
const legacyStorageKey = 'dilo.pictogramas.v1';
type StoredCard = Omit<ProfileCard, 'categoryId'> & { categoryId?: string; categoryIds?: string[]; category?: string };

export function nextId(prefix: string, entries: readonly { id: string }[]) {
  let index = 1;
  while (entries.some(({ id }) => id === `${prefix}-${index}`)) index += 1;
  return `${prefix}-${index}`;
}

export function categoryName(category: ProfileCategory, language: Language) {
  return category.name || categories.find(({ id }) => id === category.id)?.labels[language] || category.id;
}

export function cardKey({ language, id, categoryId }: Pick<ProfileCard, 'language' | 'id' | 'categoryId'>) {
  return `${language}/${id}/${categoryId}`;
}

export function newProfile(id: string, name: string): BoardProfile {
  return {
    id, name, preferences: initialPreferences,
    categories: categories.map((category) => ({ id: category.id, name: '', visible: true })),
    cards: categories.flatMap(({ id: category }) => starterBoard[category].flatMap(({ id, labels }) =>
      languageOptions.map((language) => ({ id, label: labels[language], categoryId: category, language, source: 'bundled' })))),
  };
}

export function starterImage(id: number) {
  return starterImages.get(id);
}

const starterCategoryPictures: Record<Category, number> = {
  comunicar: 6009, comida: 13645, rutinas: 2317, sentimientos: 9907,
};

export function categoryPictogram(category: ProfileCategory): PictogramReference | undefined {
  if (category.pictogram) return category.pictogram;
  if (isStarterCategory(category.id)) return { id: starterCategoryPictures[category.id], source: 'bundled' };
}

const starterImages = new Map(Object.values(starterBoard).flat().map(({ id, image }) => [id, image]));

export function isStarterCategory(id: string): id is Category {
  return categories.some((category) => category.id === id);
}

export async function loadProfiles(): Promise<Profiles> {
  const raw = await Storage.getItem(storageKey);
  if (raw !== null) {
    const saved = JSON.parse(raw) as Omit<Profiles, 'items'> & {
      items: (Omit<BoardProfile, 'cards'> & { cards: StoredCard[] })[];
    };
    return {
      ...saved,
      items: saved.items.map((profile) => ({
        ...profile,
        cards: profile.cards.flatMap(({ category, categoryId, categoryIds, ...card }) =>
          (categoryId ? [categoryId] : categoryIds ?? (category ? [category] : []))
            .map((membership) => ({ ...card, categoryId: membership }))),
      })),
    };
  }

  const [library, preferences] = await Promise.all([loadLibrary(), loadLanguagePreferences()]);
  const profile = newProfile('perfil-1', 'Principal');
  profile.preferences = preferences;
  profile.cards = [...new Map([...profile.cards, ...library].map((card) => [cardKey(card), card])).values()];
  const profiles = { activeId: profile.id, items: [profile] };
  await saveProfiles(profiles);
  return profiles;
}

export async function saveProfiles(profiles: Profiles) {
  await Storage.setItem(storageKey, JSON.stringify(profiles));
}

async function loadLibrary(): Promise<ProfileCard[]> {
  const raw = await Storage.getItem(legacyStorageKey);
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new Error('Biblioteca local inválida');
  return value.flatMap((card) => {
    if (!Number.isSafeInteger(card?.id) || card.id <= 0 || typeof card.label !== 'string' ||
        card.label.trim().length === 0 || !isCategory(card.category)) return [];
    const language: unknown = card.language ?? initialLanguage;
    return isLanguage(language) ? [{ id: card.id, label: card.label, categoryId: card.category, language, source: 'catalog' }] : [];
  });
}

