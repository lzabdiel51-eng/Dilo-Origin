import { Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';
import { ArasaacImageError, downloadPictogram, loadRemoteCatalog } from './arasaac';
import {
  catalogDirectory, catalogImage, catalogImages, localCatalog, storeLocalCatalog, writeCatalogFile,
  type CatalogScope, type IndexedPictogram,
} from './catalogStorage';
import { isLanguage, languageOptions, type Language } from './languages';
import { starterImage } from './profiles';

export type CatalogSelection = { scope: CatalogScope; languages: Language[] };
export type CatalogProgress = { done: number; total: number };
const promptedKey = 'dilo.catalogo.presentado.v1';
const pendingKey = 'dilo.catalogo.descarga.v1';

export async function catalogPromptSeen() {
  return await Storage.getItem(promptedKey) === 'yes';
}

export function rememberCatalogPrompt() {
  return Storage.setItem(promptedKey, 'yes');
}

export async function pendingCatalogDownload(): Promise<CatalogSelection | null> {
  const raw = await Storage.getItem(pendingKey);
  if (!raw) return null;
  const { scope, languages } = JSON.parse(raw) as CatalogSelection;
  if (scope !== 'essential' && scope !== 'complete' || !Array.isArray(languages) || !languages.every(isLanguage)) return null;
  const selected = languageOptions.filter((language) => languages.includes(language));
  return selected.length ? { scope, languages: selected } : null;
}

export function saveCatalogDownload(selection: CatalogSelection) {
  return Storage.setItem(pendingKey, JSON.stringify(selection));
}

export function clearCatalogDownload() {
  return Storage.removeItem(pendingKey);
}

export async function installedCatalogs() {
  const catalogs = await Promise.all(languageOptions.map(async (language) => [language, (await localCatalog(language))?.scope] as const));
  return Object.fromEntries(catalogs.filter(([, scope]) => scope !== undefined)) as Partial<Record<Language, CatalogScope>>;
}

async function downloadCatalogImage(id: number, signal: AbortSignal) {
  for (const delay of [250, 1000]) {
    try {
      return await downloadPictogram(id, signal);
    } catch (error) {
      if (signal.aborted || error instanceof ArasaacImageError && error.status < 500) throw error;
      await new Promise<void>((resolve) => setTimeout(resolve, delay));
    }
  }
  return downloadPictogram(id, signal);
}

export async function downloadCatalog(selection: CatalogSelection, signal: AbortSignal, report: (progress: CatalogProgress | null) => void) {
  report(null);
  if (signal.aborted) return;
  const indexes = new Map<Language, IndexedPictogram[]>();
  for (const language of selection.languages) {
    const installed = await localCatalog(language);
    if (installed?.scope === 'complete' || installed?.scope === selection.scope) continue;
    const entries = await loadRemoteCatalog(language, signal);
    const byScope = selection.scope === 'essential'
      ? entries.filter(({ essential, id }) => essential || starterImage(id) !== undefined)
      : entries;
    if (!byScope.length) throw new Error('ARASAAC no devolvió pictogramas para esta selección.');
    indexes.set(language, byScope);
  }
  if (signal.aborted || !indexes.size) return;
  catalogImages.create({ intermediates: true, idempotent: true });
  const existing = new Set(catalogImages.list().map((item) => item.name));
  const ids = [...new Set([...indexes.values()].flatMap((entries) => entries.map(({ id }) => id)))];
  const missing = ids.filter((id) => !existing.has(`${id}.png`));
  const available = Paths.availableDiskSpace;
  if (available > 0 && available < missing.length * 27_000 + 5_000_000) {
    throw new Error('Falta espacio para descargar este paquete. Libera espacio o elige el vocabulario esencial.');
  }

  let done = ids.length - missing.length;
  let next = 0;
  report({ done, total: ids.length });
  const workers = new AbortController();
  const abort = () => workers.abort();
  signal.addEventListener('abort', abort);
  if (signal.aborted) abort();
  let failure: unknown;
  async function downloadImages() {
    while (!workers.signal.aborted && next < missing.length) {
      const id = missing[next++];
      try {
        const image = await downloadCatalogImage(id, workers.signal);
        if (workers.signal.aborted) return;
        await writeCatalogFile(catalogImage(id), image);
        done += 1;
        if (done % 20 === 0 || done === ids.length) report({ done, total: ids.length });
      } catch (error) {
        if (!workers.signal.aborted) failure = error;
        abort();
      }
    }
  }

  try {
    await Promise.all(Array.from({ length: Math.min(5, missing.length) }, downloadImages));
    if (signal.aborted) return;
    if (failure) throw failure;
    for (const [language, entries] of indexes) {
      if (signal.aborted) return;
      await storeLocalCatalog(language, { scope: selection.scope, entries });
    }
  } finally {
    signal.removeEventListener('abort', abort);
  }
}

export function hasDownloadedCatalogFiles() {
  return catalogDirectory.exists;
}
