import { useRef, useState } from 'react';
import { Image, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { catalogPictogramSource } from './library';
import { BoardSheet } from './BoardSheet';
import { CategoryImagePicker } from './CategoryImagePicker';
import type { Language } from './languages';
import { colors } from './theme';
import { Action, Heading, Icon, shared } from './ui';

export function NewCategory({ language, onSave, onClose }: {
  language: Language;
  onSave: (name: string, picture?: number) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [picture, setPicture] = useState<number>();
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  function close() {
    if (lock.current) return;
    if (choosing) setChoosing(false);
    else onClose();
  }

  async function save() {
    if (lock.current || !name.trim()) return;
    lock.current = true;
    Keyboard.dismiss();
    setError('');
    setSaving(true);
    try {
      await onSave(name.trim(), picture);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo agregar la categoría.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <BoardSheet onClose={close}>
      {choosing ? (
        <CategoryImagePicker embedded name={name.trim() || 'Nueva categoría'} language={language}
          onSelect={async (id) => setPicture(id)} onClose={() => setChoosing(false)} />
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
          <View style={styles.inline}><Action icon="close" label="Cancelar" disabled={saving} onPress={close} /></View>
          <Heading>Agregar categoría</Heading>
          <TextInput style={shared.input} accessibilityLabel="Nombre de la categoría"
            placeholder="Nombre de la categoría" placeholderTextColor={colors.muted}
            value={name} onChangeText={setName} editable={!saving} maxLength={60} />
          <View style={styles.row}>
            <View style={styles.cover}>
              {picture
                ? <Image source={catalogPictogramSource(picture)} style={styles.image} resizeMode="contain" accessible={false} />
                : <Icon name="folder-outline" size={36} />}
            </View>
            <Action label={picture ? 'Cambiar pictograma' : 'Elegir pictograma'} icon="image-search-outline"
              disabled={saving} onPress={() => { Keyboard.dismiss(); setChoosing(true); }} />
          </View>
          <Action label={saving ? 'Guardando…' : 'Guardar categoría'} icon="check" kind="primary"
            disabled={saving || !name.trim()} onPress={() => void save()} />
          {error ? <Text style={shared.body} accessibilityLiveRegion="polite">{error}</Text> : null}
        </ScrollView>
      )}
    </BoardSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12, padding: 18 },
  inline: { alignItems: 'flex-start' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  cover: { width: 64, height: 60, borderRadius: 10, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  image: { width: 58, height: 54 },
});
