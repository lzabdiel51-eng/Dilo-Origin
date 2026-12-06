import type { Language } from './languages';
import { localCatalog, type IndexedPictogram } from './catalogStorage';
import type { PictogramColors } from './pictogramColors';

const api = 'https://api.arasaac.org/v1/pictograms';

export const arasaac = {
  home: 'https://arasaac.org/',
  terms: 'https://arasaac.org/terms-of-use',
  license: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es',
  credit: 'Pictogramas de Sergio Palao · ARASAAC · Gobierno de Aragón · CC BY-NC-SA',
};

export type SearchResult = { id: number; label: string };
export class ArasaacImageError extends Error {
  constructor(readonly status: number) {
    super(`ARASAAC respondió ${status}`);
  }
}

type ApiEntry = {
  _id?: unknown;
  keywords?: { keyword?: unknown }[];
  sex?: boolean;
  violence?: boolean;
  aac?: boolean;
  skin?: boolean;
  hair?: boolean;
};

export function pictogramUrl(id: number) {
  return `https://static.arasaac.org/pictograms/${id}/${id}_500.png`;
}

async function withTimeout<T>(request: (signal: AbortSignal) => Promise<T>, duration = 12000, signal?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort);
  const timer = setTimeout(abort, duration);
  try {
    return await request(controller.signal);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export function normalizePictogramName(value: string, language: Language) {
  return value.trim().toLocaleLowerCase(language).normalize('NFD').replace(/\p{M}/gu, '');
}

const fullCatalogs = new Map<Language, Promise<IndexedPictogram[]>>();

export async function loadRemoteCatalog(language: Language, cancellation?: AbortSignal) {
  return withTimeout(async (signal) => {
    const response = await fetch(`${api}/all/${language}`, { signal });
    if (!response.ok) throw new Error(`ARASAAC respondió ${response.status}`);
    const entries: unknown = await response.json();
    if (!Array.isArray(entries)) throw new Error('Formato inesperado de ARASAAC');

    const index: IndexedPictogram[] = [];
    for (const entry of entries as (ApiEntry | null)[]) {
      const id = entry?._id;
      if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 ||
          entry?.sex === true || entry?.violence === true || !Array.isArray(entry?.keywords)) continue;
      const labels = entry.keywords.flatMap((item) => {
        const label = typeof item?.keyword === 'string' ? item.keyword.trim() : '';
        return label ? [{ label, normalized: normalizePictogramName(label, language) }] : [];
      });
      if (labels.length) index.push({
        id, labels, essential: entry.aac === true, skin: entry.skin === true, hair: entry.hair === true,
      });
    }
    if (!index.length) throw new Error('ARASAAC devolvió un catálogo vacío.');
    return index;
  }, 45000, cancellation);
}

function fullIndex(language: Language) {
  const cached = fullCatalogs.get(language);
  if (cached) return cached;
  // La búsqueda de ARASAAC prioriza coincidencias exactas y puede omitir nombres que contienen el fragmento.
  const pending = loadRemoteCatalog(language).catch((error: unknown) => {
    fullCatalogs.delete(language);
    throw error;
  });
  fullCatalogs.set(language, pending);
  return pending;
}

export async function searchPictograms(query: string, language: Language, online = false): Promise<SearchResult[]> {
  const term = normalizePictogramName(query, language);
  if (!term) return [];
  const installed = online ? null : await localCatalog(language);
  const index = installed?.entries ?? await fullIndex(language);
  const ranked = new Map<number, { id: number; label: string; rank: number }>();
  for (const { id, labels } of index) {
    for (const { label, normalized } of labels) {
      const offset = normalized.indexOf(term);
      if (offset === -1) continue;
      const rank = normalized === term ? 0 : offset === 0 ? 1 : 2;
      const best = ranked.get(id);
      if (!best || rank < best.rank || (rank === best.rank && label.length < best.label.length)) {
        ranked.set(id, { id, label, rank });
      }
    }
  }
  return [...ranked.values()].sort((a, b) => a.rank - b.rank).map(({ id, label }) => ({ id, label }));
}

export async function pictogramTraits(id: number, language: Language, cancellation?: AbortSignal) {
  const local = await localCatalog(language);
  const entry = local?.entries.find((item) => item.id === id);
  if (entry) return { skin: entry.skin === true, hair: entry.hair === true };
  return withTimeout(async (signal) => {
    const response = await fetch(`${api}/${language}/${id}`, { signal });
    if (!response.ok) throw new Error(`ARASAAC respondió ${response.status}`);
    const data = await response.json() as ApiEntry;
    return { skin: data.skin === true, hair: data.hair === true };
  }, 12000, cancellation);
}

export async function downloadPictogram(id: number, cancellation?: AbortSignal, colors?: PictogramColors) {
  const query = new URLSearchParams({ resolution: '500' });
  if (colors?.skin) query.set('skin', colors.skin);
  if (colors?.hair) query.set('hair', colors.hair);
  const url = colors?.skin || colors?.hair ? `${api}/${id}?${query}` : pictogramUrl(id);
  return withTimeout(async (signal) => {
    let response = await fetch(url, { signal });
    if (response.status === 404 && url === pictogramUrl(id)) {
      response = await fetch(`${api}/${id}?resolution=500`, { signal });
    }
    if (!response.ok) throw new ArasaacImageError(response.status);
    const data = new Uint8Array(await response.arrayBuffer());
    const png = [137, 80, 78, 71, 13, 10, 26, 10];
    const pngEnd = [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130];
    if (data.length < 45 || !png.every((byte, index) => byte === data[index]) ||
        !pngEnd.every((byte, index) => byte === data[data.length - pngEnd.length + index])) {
      throw new Error('ARASAAC no devolvió un PNG');
    }
    return data;
  }, 12000, cancellation);
}
