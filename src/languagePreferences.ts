import Storage from 'expo-sqlite/kv-store';
import { initialPreferences, readLanguagePreferences } from './languages';

const storageKey = 'dilo.idiomas.v1';

export async function loadLanguagePreferences() {
  const raw = await Storage.getItem(storageKey);
  if (raw === null) return initialPreferences;
  try {
    return readLanguagePreferences(JSON.parse(raw));
  } catch (error) {
    if (error instanceof SyntaxError) return initialPreferences;
    throw error;
  }
}

