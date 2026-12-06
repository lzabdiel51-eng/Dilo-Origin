import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { arasaac } from './arasaac';
import { catalogPictogramSource } from './library';
import { languages, type Language } from './languages';
import { colors } from './theme';
import { Action, Heading, shared } from './ui';
import { BoardSheet } from './BoardSheet';
import { usePictogramSearch } from './usePictogramSearch';

export function CategoryImagePicker({ name, language, embedded = false, onClose, onSelect }: {
  name: string;
  language: Language;
  embedded?: boolean;
  onClose: () => void;
  onSelect: (id: number) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const { results, status, retry } = usePictogramSearch(query, language);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function select(id: number) {
    if (lock.current) return;
    lock.current = true;
    Keyboard.dismiss();
    setBusy(true);
    setError('');
    try {
      await onSelect(id);
      onClose();
    } catch {
      setError('No se pudo guardar el pictograma. Revisa la conexión y el espacio disponible.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const content = (
    <View style={styles.content}>
      <View style={styles.stack}>
        <View style={styles.inline}><Action label="Cancelar" icon="arrow-left" disabled={busy} onPress={onClose} /></View>
        <Heading>Pictograma de la categoría</Heading>
        <Text style={shared.body}>{name}</Text>
        <TextInput style={shared.input} accessibilityLabel="Buscar pictogramas para la categoría" maxLength={80} value={query}
          onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} editable={!busy}
          placeholder={`Por ejemplo, ${languages[language].example}`} placeholderTextColor={colors.muted}
          returnKeyType="done" clearButtonMode="while-editing" />
        {error ? <Text accessibilityLiveRegion="polite" style={shared.body}>{error}</Text> : null}
        {status === 'loading' && <View style={styles.status} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={shared.muted}>Buscando pictogramas…</Text>
        </View>}
        {status === 'error' && <View style={styles.status}>
          <Text accessibilityLiveRegion="polite" style={styles.word}>No se pudo consultar ARASAAC.</Text>
          <Action label="Reintentar" icon="refresh" disabled={busy} onPress={retry} />
        </View>}
      </View>
      <FlatList data={results} keyboardShouldPersistTaps="handled" keyExtractor={({ id }) => String(id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={status === 'ready' ? <Text style={shared.muted}>No se encontraron pictogramas.</Text> : undefined}
        ListFooterComponent={<Text style={shared.muted}>{arasaac.credit}</Text>}
        renderItem={({ item }) => (
          <View style={styles.result}>
            <Image source={catalogPictogramSource(item.id)} style={styles.image} resizeMode="contain" accessible={false} />
            <Text style={[shared.body, styles.word]} accessibilityLanguage={languages[language].locale}>{item.label}</Text>
            <Action label="Usar" icon="check" disabled={busy} onPress={() => void select(item.id)} />
          </View>
        )} />
    </View>
  );
  return embedded ? content : <BoardSheet onClose={() => { if (!lock.current) onClose(); }}>{content}</BoardSheet>;
}

const styles = StyleSheet.create({
  content: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, gap: 10 },
  list: { gap: 10, paddingBottom: 20 },
  stack: { gap: 8 },
  inline: { alignItems: 'flex-start' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 12, backgroundColor: colors.white },
  image: { width: 59, height: 55 },
  word: { flex: 1 },
});
