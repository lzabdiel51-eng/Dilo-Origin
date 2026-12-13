import { Directory, File, Paths } from 'expo-file-system';
import type { Language } from './languages';
import { CATALOG_POLICY_VERSION } from './catalogPolicy';

export type CatalogScope = 'essential' | 'complete';
export type IndexedPictogram = {
  id: number;
  labels: { label: string; normalized: string }[];
  essential?: boolean;
  skin?: boolean;
  hair?: boolean;
};
export type CatalogIndex = { scope: CatalogScope; entries: IndexedPictogram[] };

export const catalogDirectory = new Directory(Paths.document, 'arasaac-500-v1');
export const catalogImages = new Directory(catalogDirectory, 'imagenes');
const localIndexes = new Map<Language, Promise<CatalogIndex | null>>();

export function catalogImage(id: number) {
  return new File(catalogImages, `${id}.png`);
}

export function localCatalog(language: Language) {
  const cached = localIndexes.get(language);
  if (cached) return cached;
  const index = new File(catalogDirectory, `${language}.json`);
  if (!index.exists) return Promise.resolve(null);
  const reading = index.text().then((data) => {
    const saved = JSON.parse(data) as CatalogIndex & { policyVersion?: number };
    return saved.policyVersion === CATALOG_POLICY_VERSION && Array.isArray(saved.entries) ? saved : null;
  }).catch(() => {
    localIndexes.delete(language);
    return null;
  });
  localIndexes.set(language, reading);
  return reading;
}

export async function storeLocalCatalog(language: Language, index: CatalogIndex) {
  const contents = JSON.stringify({ ...index, policyVersion: CATALOG_POLICY_VERSION });
  await writeCatalogFile(new File(catalogDirectory, `${language}.json`), contents);
  localIndexes.set(language, Promise.resolve(index));
}

export function removeLocalCatalog() {
  if (catalogDirectory.exists) catalogDirectory.delete();
  localIndexes.clear();
}

export async function writeCatalogFile(destination: File, data: string | Uint8Array) {
  const pending = new File(`${destination.uri}.part`);
  try {
    await pending.write(data);
    await pending.move(destination, { overwrite: true });
  } catch (error) {
    if (pending.uri !== destination.uri && pending.exists) pending.delete();
    throw error;
  }
}
