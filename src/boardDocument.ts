import { toByteArray } from 'base64-js';
import { arasaac } from './arasaac';
import { isLanguage, type LanguagePreferences } from './languages';
import { isPictogramSize, type PictogramSize } from './pictogramSize';
import { isHairColor, isSkinTone, pictogramFileKey } from './pictogramColors';
import { cardKey, isStarterCategory, MAX_CATEGORIES, type ProfileCard, type ProfileCategory } from './profiles';

export const MAX_DOCUMENT_BYTES = 32 * 1024 * 1024;
const MAX_IMAGE_LENGTH = 2 * 1024 * 1024;
const MAX_DOCUMENT_CARDS = 5000;

export type DocumentCard = Omit<ProfileCard, 'source'>;
type DocumentCategory = Omit<ProfileCategory, 'pictogram'> & { pictogramId?: number };
export type BoardDocument = {
  format: 'dilo-tablero';
  version: 1 | 2 | 3 | 4 | 5;
  attribution: string;
  name: string;
  preferences: LanguagePreferences;
  pictogramSize?: PictogramSize;
  categories: DocumentCategory[];
  cards: DocumentCard[];
  images: Record<string, string>;
};

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
}

function invalid() {
  return new Error('El archivo no contiene un tablero Dilo válido.');
}

function readText(value: unknown, limit: number) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) throw invalid();
  return value.trim();
}

function readCategories(value: unknown, version: BoardDocument['version']): DocumentCategory[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_CATEGORIES) throw invalid();
  const categories = value.map((entry) => {
    const { id, name, visible, pictogramId } = record(entry);
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,47}$/.test(id) || typeof visible !== 'boolean') throw invalid();
    const category = { id, name: name === '' && isStarterCategory(id) ? '' : readText(name, 60), visible };
    if (pictogramId === undefined) return category;
    if (version === 1 || typeof pictogramId !== 'number' || !Number.isSafeInteger(pictogramId) || pictogramId <= 0) throw invalid();
    return { ...category, pictogramId };
  });
  if (new Set(categories.map(({ id }) => id)).size !== categories.length || !categories.some(({ visible }) => visible)) {
    throw invalid();
  }
  return categories;
}

function readCards(value: unknown, categories: ProfileCategory[], version: BoardDocument['version']): DocumentCard[] {
  if (!Array.isArray(value) || value.length > MAX_DOCUMENT_CARDS) throw invalid();
  const categoryIds = new Set(categories.map(({ id }) => id));
  const seen = new Set<string>();
  return value.flatMap((entry) => {
    const { id, label, category, categoryIds: memberships, language, skin, hair, photo } = record(entry);
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || !isLanguage(language)) throw invalid();
    const assigned = version === 4 ? memberships : [category];
    if (!Array.isArray(assigned) || assigned.length === 0 || assigned.length > categoryIds.size ||
        !assigned.every((item): item is string => typeof item === 'string' && categoryIds.has(item)) ||
        new Set(assigned).size !== assigned.length) throw invalid();
    const card = { id, label: readText(label, 80), language };
    if (version < 5) {
      const key = `${language}/${id}`;
      if (seen.has(key)) throw invalid();
      seen.add(key);
    }
    if (version >= 3 && (skin !== undefined && !isSkinTone(skin) || hair !== undefined && !isHairColor(hair))) throw invalid();
    if (photo !== undefined && (version !== 5 || typeof photo !== 'string' ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(photo))) throw invalid();
    return assigned.map((categoryId) => {
      const entry = { ...card, categoryId };
      if (version === 5) {
        const key = cardKey(entry);
        if (seen.has(key)) throw invalid();
        seen.add(key);
      }
      return version < 3 ? entry : {
        ...entry, skin: isSkinTone(skin) ? skin : undefined, hair: isHairColor(hair) ? hair : undefined, photo,
      };
    });
  });
}

function readImages(value: unknown, cards: DocumentCard[], categories: DocumentCategory[]): Record<string, string> {
  const files = record(value);
  const ids = new Set(cards.map(pictogramFileKey));
  for (const { photo } of cards) {
    if (photo) ids.add(`foto-${photo}`);
  }
  for (const { pictogramId } of categories) {
    if (pictogramId !== undefined) ids.add(String(pictogramId));
  }
  if (Object.keys(files).length !== ids.size) throw invalid();
  const images: Record<string, string> = {};
  for (const id of ids) {
    const data = files[id];
    if (typeof data !== 'string' || data.length < 60 || data.length > MAX_IMAGE_LENGTH ||
        data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw invalid();

    const header = toByteArray(data.slice(0, 32));
    const view = new DataView(header.buffer);
    if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a ||
        view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) throw invalid();
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    if (width < 1 || height < 1 || width > 1024 || height > 1024) throw invalid();

    const end = toByteArray(data.slice(-20));
    const trailer = new DataView(end.buffer, end.byteLength - 12);
    if (trailer.getUint32(0) !== 0 || trailer.getUint32(4) !== 0x49454e44 ||
        trailer.getUint32(8) !== 0xae426082) throw invalid();
    images[id] = data;
  }
  return images;
}

export function readBoardDocument(value: unknown): BoardDocument {
  const doc = record(value);
  if (doc.format !== 'dilo-tablero') throw invalid();
  if (doc.version !== 1 && doc.version !== 2 && doc.version !== 3 && doc.version !== 4 && doc.version !== 5) {
    throw new Error('Esta versión del archivo requiere actualizar Dilo.');
  }
  const name = readText(doc.name, 40);
  const { enabled, preferred } = record(doc.preferences);
  if (!Array.isArray(enabled) || enabled.length > 4 || !enabled.every(isLanguage) ||
      !isLanguage(preferred) || !enabled.includes(preferred)) throw invalid();
  const pictogramSize = doc.pictogramSize;
  if (pictogramSize !== undefined && !isPictogramSize(pictogramSize)) throw invalid();
  const categories = readCategories(doc.categories, doc.version);
  const cards = readCards(doc.cards, categories, doc.version);
  return {
    format: 'dilo-tablero', version: doc.version, attribution: arasaac.credit, name,
    preferences: { enabled: [...new Set(enabled)], preferred }, pictogramSize, categories, cards,
    images: readImages(doc.images, cards, categories),
  };
}
