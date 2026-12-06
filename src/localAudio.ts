import { requireOptionalNativeModule } from 'expo';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { languages, type Language } from './languages';
import { discardFile } from './library';

type NativeSpeech = {
  synthesize(text: string, locale: string, uri: string): Promise<void>;
  play(uri: string): Promise<void>;
  stop(): Promise<void>;
};

export const LocalSpeech = requireOptionalNativeModule<NativeSpeech>('DiloSpeech');
const directory = new Directory(Paths.document, 'voces');
let synthesis: Promise<unknown> = Promise.resolve();

export async function prepareLocalAudio(text: string, language: Language): Promise<string | null> {
  const native = LocalSpeech;
  if (!native) return null;
  const locale = languages[language].locale;
  const hash = await digestStringAsync(CryptoDigestAlgorithm.SHA256, `${locale}\n${text}`);
  const extension = Platform.OS === 'android' ? 'wav' : 'caf';
  const file = new File(directory, `${hash}.${extension}`);
  if (file.exists) return file.uri;

  const next = synthesis.catch(() => {}).then(async () => {
    if (file.exists) return file.uri;
    directory.create({ idempotent: true, intermediates: true });
    const pendingName = `${hash}.part.${extension}`;
    const pending = new File(directory, pendingName);
    discardFile(pending);
    try {
      await native.synthesize(text, locale, pending.uri);
      if (!pending.size) throw new Error('La voz no generó audio.');
      await pending.move(file);
      return file.uri;
    } catch (error) {
      discardFile(new File(directory, pendingName));
      throw error;
    }
  });
  synthesis = next;
  return next;
}
