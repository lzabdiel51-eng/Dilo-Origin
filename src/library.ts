import { Directory, File, Paths } from 'expo-file-system';
import { downloadPictogram, pictogramUrl } from './arasaac';
import { catalogImage, writeCatalogFile } from './catalogStorage';
import { pictogramFileKey } from './pictogramColors';
import { starterImage, type PictogramReference, type Profiles } from './profiles';

const directory = new Directory(Paths.document, 'pictogramas');
const photoDirectory = new Directory(directory, 'fotos');
const previewDirectory = new Directory(Paths.cache, 'arasaac-variantes-500');
let importSequence = 0;

export function imageFile(card: PictogramReference) {
  const name = `${pictogramFileKey(card)}.png`;
  return card.source === 'catalog' || card.source === 'bundled'
    ? new File(directory, name)
    : new File(directory, card.source, name);
}

export function photoFile(photo: string) {
  return new File(photoDirectory, `foto-${photo}.png`);
}

export function copyPictogramPhoto(photo: string, draft: File) {
  const destination = photoFile(photo);
  photoDirectory.create({ idempotent: true, intermediates: true });
  try {
    draft.copy(destination);
    return destination;
  } catch (error) {
    discardFile(destination);
    throw error;
  }
}

export function cardImage(card: PictogramReference & { photo?: string }) {
  if (card.photo) return { uri: photoFile(card.photo).uri };
  return card.source === 'bundled' && !card.skin && !card.hair ? starterImage(card.id) : { uri: imageFile(card).uri };
}

export function catalogPictogramSource(id: number) {
  const bundled = starterImage(id);
  if (bundled) return bundled;
  const catalog = catalogImage(id);
  if (catalog.exists) return { uri: catalog.uri };
  const saved = imageFile({ id, source: 'catalog' });
  return { uri: saved.exists ? saved.uri : pictogramUrl(id) };
}

function previewImage(card: PictogramReference) {
  return new File(previewDirectory, `${pictogramFileKey(card)}.png`);
}

export async function loadVariantPreview(card: PictogramReference, signal: AbortSignal) {
  const saved = imageFile(card);
  if (saved.exists) return { uri: saved.uri };
  const preview = previewImage(card);
  if (!preview.exists) {
    const data = await downloadPictogram(card.id, signal, card);
    if (signal.aborted) throw new Error('Vista previa cancelada');
    previewDirectory.create({ idempotent: true, intermediates: true });
    await writeCatalogFile(preview, data);
  }
  return { uri: preview.uri };
}

export async function ensureCardImage(card: PictogramReference) {
  const variant = !!(card.skin || card.hair);
  if (card.source !== 'catalog' && (card.source !== 'bundled' || !variant)) return;
  const file = imageFile(card);
  if (file.exists) return;
  const local = variant ? previewImage(card) : catalogImage(card.id);
  const data = local.exists ? await local.bytes() : await downloadPictogram(card.id, undefined, card);
  directory.create({ idempotent: true, intermediates: true });
  await writeCatalogFile(file, data);
}

export function createImportDirectory() {
  const source = `import-${Date.now()}-${++importSequence}`;
  const folder = new Directory(directory, source);
  folder.create({ intermediates: true });
  return { source, folder };
}

export function discardFile(file: Directory | File) {
  try {
    if (file.exists) file.delete();
  } catch {
    // La limpieza es opcional una vez guardados los cambios del perfil.
  }
}

export function cleanUnusedImages(before: Profiles, after: Profiles) {
  const getCards = (profiles: Profiles) => profiles.items.flatMap(({ cards, categories }) => [
    ...cards, ...categories.flatMap(({ pictogram }) => pictogram ? [pictogram] : []),
  ]);
  const key = (card: PictogramReference) => `${card.source === 'bundled' ? 'catalog' : card.source}/${pictogramFileKey(card)}`;
  const retained = new Set(getCards(after).map(key));
  const folders = new Set(getCards(after).map(({ source }) => source));
  const photos = new Set(after.items.flatMap(({ cards }) => cards.map(({ photo }) => photo)));
  for (const { cards } of before.items) {
    for (const { photo } of cards) {
      if (photo && !photos.has(photo)) discardFile(photoFile(photo));
    }
  }
  for (const card of getCards(before)) {
    if (card.source === 'bundled' && !card.skin && !card.hair || retained.has(key(card))) continue;
    if (card.source !== 'catalog' && card.source !== 'bundled' && !folders.has(card.source)) {
      discardFile(new Directory(directory, card.source));
    } else {
      discardFile(imageFile(card));
    }
  }
}
