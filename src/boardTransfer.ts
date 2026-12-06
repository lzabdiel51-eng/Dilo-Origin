import { Asset } from 'expo-asset';
import { randomUUID } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { arasaac } from './arasaac';
import { MAX_DOCUMENT_BYTES, readBoardDocument, type BoardDocument } from './boardDocument';
import { copyPictogramPhoto, createImportDirectory, discardFile, imageFile, photoFile } from './library';
import { pictogramFileKey } from './pictogramColors';
import { starterImage, type BoardProfile, type PictogramReference } from './profiles';

export async function pickBoardDocument() {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
  if (result.canceled) return null;
  const file = new File(result.assets[0].uri);
  try {
    if (file.size > MAX_DOCUMENT_BYTES) throw new Error('El archivo supera los 32 MB.');
    let contents: unknown;
    try {
      contents = JSON.parse(await file.text());
    } catch {
      throw new Error('No se pudo leer el archivo. Elige un tablero exportado por Dilo.');
    }
    return readBoardDocument(contents);
  } finally {
    // El selector entrega una copia de caché. El archivo elegido permanece en su ubicación original.
    discardFile(file);
  }
}

async function exportImage(card: PictogramReference) {
  if (card.source !== 'bundled' || card.skin || card.hair) return imageFile(card).base64();
  const moduleId = starterImage(card.id);
  if (typeof moduleId !== 'number') throw new Error('Falta una imagen del tablero inicial.');
  const asset = Asset.fromModule(moduleId);
  // Android puede entregar el nombre de un drawable cuando la app está empaquetada.
  // Una instancia nueva pide a Expo copiar ese recurso a un archivo legible.
  const readableAsset = Platform.OS === 'android' && !asset.uri.includes(':')
    ? new Asset({ name: asset.name, type: asset.type, hash: asset.hash, uri: asset.uri })
    : asset;
  const { localUri } = await readableAsset.downloadAsync();
  if (!localUri) throw new Error('No se pudo abrir una imagen del tablero inicial.');
  return new File(localUri).base64();
}

export async function shareBoardDocument(profile: BoardProfile) {
  if (!await Sharing.isAvailableAsync()) throw new Error('El dispositivo no permite compartir archivos.');

  const images: Record<string, string> = {};
  let imageLength = 0;
  const categoryImages = profile.categories.flatMap(({ pictogram }) => pictogram ? [pictogram] : []);
  async function addImage(key: string, read: () => Promise<string>) {
    if (images[key]) return;
    const data = await read();
    imageLength += data.length;
    if (imageLength >= MAX_DOCUMENT_BYTES) throw new Error('El tablero supera los 32 MB. Reduce el número de pictogramas.');
    images[key] = data;
  }
  for (const card of [...profile.cards, ...categoryImages]) {
    await addImage(pictogramFileKey(card), () => exportImage(card));
  }
  for (const { photo } of profile.cards) {
    if (photo) await addImage(`foto-${photo}`, () => photoFile(photo).base64());
  }
  let version: BoardDocument['version'] = categoryImages.length ? 2 : 1;
  if (profile.cards.some(({ skin, hair }) => skin || hair)) version = 3;
  const pictograms = new Set(profile.cards.map(({ id, language }) => `${language}/${id}`));
  if (pictograms.size !== profile.cards.length || profile.cards.some(({ photo }) => photo)) version = 5;
  const document = {
    format: 'dilo-tablero', version, attribution: arasaac.credit,
    name: profile.name, preferences: profile.preferences, pictogramSize: profile.pictogramSize,
    categories: profile.categories.map(({ pictogram, ...category }) =>
      pictogram ? { ...category, pictogramId: pictogram.id } : category),
    cards: profile.cards.map(({ source: _source, categoryId, ...card }) => ({ ...card, category: categoryId })),
    images,
  };
  readBoardDocument(document);
  const text = JSON.stringify(document);
  const directory = new Directory(Paths.cache, 'tableros-dilo');
  directory.create({ idempotent: true, intermediates: true });
  const file = new File(directory, `tablero-${profile.id}.dilo`);
  await file.write(text);
  if (file.size > MAX_DOCUMENT_BYTES) {
    discardFile(file);
    throw new Error('El tablero supera los 32 MB. Reduce el número de pictogramas.');
  }
  await Sharing.shareAsync(file.uri, {
    dialogTitle: 'Exportar tablero Dilo',
    mimeType: Platform.OS === 'android' ? 'application/octet-stream' : undefined,
  });
}

export async function installBoardDocument(document: BoardDocument, id: string, save: (profile: BoardProfile) => Promise<void>) {
  const imageEntries = Object.entries(document.images);
  const { name, preferences, pictogramSize, categories, cards } = document;
  if (imageEntries.length === 0) {
    await save({ id, name, preferences, pictogramSize, categories, cards: [] });
    return;
  }
  const { source, folder } = createImportDirectory();
  const importedPhotos = new Map<string, string>();
  try {
    for (const [key, data] of imageEntries) {
      const file = new File(folder, `${key}.png`);
      file.write(data, { encoding: 'base64' });
      if (key.startsWith('foto-')) {
        const photo = randomUUID();
        copyPictogramPhoto(photo, file);
        importedPhotos.set(key.slice('foto-'.length), photo);
        discardFile(file);
      }
    }
    await save({ id, name, preferences, pictogramSize,
      categories: categories.map(({ pictogramId, ...category }) =>
        pictogramId === undefined ? category : { ...category, pictogram: { id: pictogramId, source } }),
      cards: cards.map((card) => ({ ...card, source, photo: card.photo && importedPhotos.get(card.photo) })),
    });
  } catch (error) {
    for (const photo of importedPhotos.values()) discardFile(photoFile(photo));
    discardFile(folder);
    throw error;
  }
}
