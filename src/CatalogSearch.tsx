import { useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, StyleSheet, Text, View } from 'react-native';
import { arasaac, normalizePictogramName } from './arasaac';
import { BoardSheet } from './BoardSheet';
import { PictogramEditor, PictogramListRow } from './Customize';
import type { Language } from './languages';
import { cardImage } from './library';
import { starterImage, type ProfileCard, type ProfileCategory } from './profiles';
import { colors } from './theme';
import { Action, shared } from './ui';
import { usePictogramSearch } from './usePictogramSearch';

type Props = {
  query: string;
  language: Language;
  library: ProfileCard[];
  categories: ProfileCategory[];
  category: string;
  busy: boolean;
  onAdd: (card: ProfileCard) => Promise<void>;
};

export function CatalogSearch({ query, language, library, categories, category, busy, onAdd }: Props) {
  const { term, results: matches, status, retry } = usePictogramSearch(query, language);
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState<ProfileCard | null>(null);
  const local = term ? library.filter(({ label }) => normalizePictogramName(label, language).includes(term)) : [];
  const localIds = new Set(local.map(({ id }) => id));
  const localResults = [...new Map(local.map((item) => [item.id, item])).values()];
  const results = [...localResults, ...matches.filter(({ id }) => !localIds.has(id))];
  const addedCategories = new Set(library.filter(({ id }) => id === adding?.id).map(({ categoryId }) => categoryId));

  return (
    <>
      <FlatList data={results} keyExtractor={({ id }) => String(id)} style={styles.results}
        keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            {status === 'loading' && <View style={styles.status} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.primary} />
              <Text style={shared.muted}>Buscando pictogramas…</Text>
            </View>}
            {status === 'error' && <View style={styles.status}>
              <Text accessibilityLiveRegion="polite" style={[shared.muted, styles.error]}>No se pudo consultar ARASAAC.</Text>
              <Action label="Reintentar" icon="refresh" onPress={retry} />
            </View>}
            {notice ? <Text style={[shared.body, styles.notice]} accessibilityLiveRegion="polite">{notice}</Text> : null}
          </>
        }
        ListEmptyComponent={status === 'ready' ? <Text style={shared.muted}>No se encontraron pictogramas.</Text> : undefined}
        ListFooterComponent={results.length ? <Text style={shared.muted}>{arasaac.credit}</Text> : undefined}
        renderItem={({ item }) => {
          const existing = library.find(({ id, skin, hair }) => id === item.id && !skin && !hair);
          return (
            <PictogramListRow item={item} language={language} disabled={busy}
              image={existing && cardImage({ ...existing, photo: undefined })} onPress={() => {
              Keyboard.dismiss();
              setNotice('');
              setAdding({ id: item.id, label: item.label, language, categoryId: category,
                source: existing?.source ?? (starterImage(item.id) ? 'bundled' : 'catalog') });
            }} />
          );
        }} />
      {adding && (
        <BoardSheet onClose={() => { if (!busy) setAdding(null); }}>
          <PictogramEditor initial={adding} categories={categories} unavailableCategories={addedCategories}
            onClose={() => setAdding(null)}
            onSave={async (card) => {
              await onAdd(card);
              setAdding(null);
              setNotice(`«${card.label}» se añadió al tablero.`);
            }} />
        </BoardSheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  results: { flex: 1 },
  list: { width: '100%', maxWidth: 960, alignSelf: 'center', gap: 8, padding: 16 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  error: { flex: 1 },
  notice: { color: colors.success },
});
