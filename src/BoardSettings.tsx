import { useRef, useState, type ReactNode } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors } from './theme';
import { Action, Heading, shared } from './ui';
import { categoryName, categoryPictogram, MAX_CATEGORIES, MAX_PROFILES, nextId, type BoardProfile, type ProfileCategory } from './profiles';
import { cardImage } from './library';
import { CategoryImagePicker } from './CategoryImagePicker';
import type { Language } from './languages';
import type { BoardDocument } from './boardDocument';
import { pickBoardDocument } from './boardTransfer';

export function ProfileSettings({ profiles, active, busy, onSwitch, onCreate, onRename, onDelete, onClose }: {
  profiles: BoardProfile[]; active: BoardProfile; busy: boolean; onSwitch: (id: string) => void;
  onCreate: (name: string) => void; onRename: (name: string) => void; onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(active.name);
  const [newName, setNewName] = useState('');
  return (
    <Settings title="Perfiles" busy={busy} onClose={onClose}>
      <Text style={shared.muted}>{profiles.length} de {MAX_PROFILES} perfiles en este dispositivo</Text>
      {profiles.map((profile) => (
        <View key={profile.id} style={styles.panel}>
          <Text style={shared.subheading}>{profile.name}{profile.id === active.id ? ' · Activo' : ''}</Text>
          <View style={styles.row}>
            {profile.id !== active.id && <Action icon="account-check-outline" label={`Usar ${profile.name}`}
              disabled={busy} onPress={() => onSwitch(profile.id)} />}
            {profiles.length > 1 && <Action icon="trash-can-outline" label={`Eliminar ${profile.name}`} disabled={busy}
              onPress={() => Alert.alert('Eliminar perfil', `Se eliminará el tablero local de «${profile.name}».`, [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Eliminar', style: 'destructive', onPress: () => onDelete(profile.id) },
              ])} />}
          </View>
        </View>
      ))}
      <Text style={shared.subheading}>Nombre del perfil activo</Text>
      <TextInput accessibilityLabel="Nombre del perfil activo" style={shared.input} value={name} editable={!busy}
        onChangeText={setName} maxLength={40} />
      <Action icon="check" label="Guardar nombre" disabled={busy || !name.trim() || name.trim() === active.name}
        onPress={() => onRename(name.trim())} />
      {profiles.length < MAX_PROFILES && (
        <>
          <Text style={shared.subheading}>Nuevo perfil</Text>
          <TextInput accessibilityLabel="Nombre del nuevo perfil" style={shared.input} value={newName} editable={!busy}
            onChangeText={setNewName} maxLength={40} />
          <Action icon="account-plus-outline" label="Crear perfil" kind="primary" disabled={busy || !newName.trim()}
            onPress={() => onCreate(newName.trim())} />
        </>
      )}
    </Settings>
  );
}

export function CategorySettings({ profile, language, busy, onChange, onPictogram, onCards, onClose }: {
  profile: BoardProfile; language: Language; busy: boolean;
  onChange: (next: ProfileCategory[]) => void; onPictogram: (category: string, id: number) => Promise<void>;
  onCards: (category: string) => void; onClose: () => void;
}) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const { categories } = profile;
  const editing = categories.find(({ id }) => id === editingId);
  const visibleCount = categories.filter(({ visible }) => visible).length;
  return (
    <Settings title="Categorías" busy={busy} onClose={onClose}>
      <Text style={shared.muted}>Ordena las categorías de {profile.name}. Las categorías ocultas conservan sus pictogramas.</Text>
      {categories.map((category, index) => (
        <CategoryRow key={category.id} category={category} language={language} busy={busy}
          canHide={!category.visible || visibleCount > 1}
          canDelete={(!category.visible || visibleCount > 1) && !profile.cards.some((card) => card.categoryId === category.id)}
          canMoveUp={index > 0} canMoveDown={index < categories.length - 1}
          onPickPicture={() => setEditingId(category.id)}
          onCards={() => onCards(category.id)}
          onUpdate={(next) => onChange(categories.map((item) => item.id === next.id ? next : item))}
          onRemove={() => onChange(categories.filter(({ id }) => id !== category.id))}
          onMove={(direction) => {
            const next = [...categories];
            [next[index], next[index + direction]] = [next[index + direction], next[index]];
            onChange(next);
          }} />
      ))}
      {categories.length < MAX_CATEGORIES && (
        <>
          <Text style={shared.subheading}>Nueva categoría</Text>
          <TextInput accessibilityLabel="Nombre de la nueva categoría" style={shared.input} value={newName} editable={!busy}
            onChangeText={setNewName} maxLength={60} />
          <Action icon="plus" label="Añadir categoría" kind="primary" disabled={busy || !newName.trim()} onPress={() => {
            onChange([...categories, { id: nextId('categoria', categories), name: newName.trim(), visible: true }]);
            setNewName('');
          }} />
        </>
      )}
      {editing && <CategoryImagePicker name={categoryName(editing, language)} language={language}
        onClose={() => setEditingId(null)} onSelect={(id) => onPictogram(editing.id, id)} />}
    </Settings>
  );
}

function CategoryRow({ category, language, busy, canHide, canDelete, canMoveUp, canMoveDown, onUpdate, onRemove, onMove, onPickPicture, onCards }: {
  category: ProfileCategory; language: Language; busy: boolean; canHide: boolean; canDelete: boolean;
  canMoveUp: boolean; canMoveDown: boolean; onUpdate: (category: ProfileCategory) => void;
  onRemove: () => void; onMove: (direction: -1 | 1) => void; onPickPicture: () => void;
  onCards: () => void;
}) {
  const currentName = categoryName(category, language);
  const [name, setName] = useState(currentName);
  const pictogram = categoryPictogram(category);
  return (
    <View style={styles.panel}>
      <Text style={shared.subheading}>{currentName}</Text>
      <View style={styles.row}>
        {pictogram && <Image source={cardImage(pictogram)} style={styles.categoryImage} accessible={false} resizeMode="contain" />}
        <Action icon="image-search-outline" label="Imagen de categoría" disabled={busy} onPress={onPickPicture} />
        <Action icon="pencil-outline" label="Editar pictogramas" disabled={busy} onPress={onCards} />
      </View>
      <TextInput accessibilityLabel={`Nombre de ${currentName}`} style={shared.input} value={name} editable={!busy}
        maxLength={60} onChangeText={setName} />
      <View style={styles.row}>
        <Action icon="check" label="Guardar nombre" disabled={busy || !name.trim() || name.trim() === currentName}
          onPress={() => onUpdate({ ...category, name: name.trim() })} />
        <View style={styles.row}>
          <Text style={shared.muted}>Mostrar</Text>
          <Switch accessibilityLabel={`Mostrar ${currentName}`} value={category.visible} disabled={busy || !canHide}
            trackColor={{ true: colors.primary }} onValueChange={(visible) => onUpdate({ ...category, visible })} />
        </View>
      </View>
      <View style={styles.row}>
        <Action icon="arrow-up" label="Subir" disabled={busy || !canMoveUp} onPress={() => onMove(-1)} />
        <Action icon="arrow-down" label="Bajar" disabled={busy || !canMoveDown} onPress={() => onMove(1)} />
        {canDelete && <Action icon="trash-can-outline" label="Eliminar categoría vacía" disabled={busy} onPress={onRemove} />}
      </View>
    </View>
  );
}

export function ImportSettings({ profiles, active, busy, onImport, onClose }: {
  profiles: BoardProfile[]; active: BoardProfile; busy: boolean;
  onImport: (doc: BoardDocument, replaceId?: string) => void; onClose: () => void;
}) {
  const [document, setDocument] = useState<BoardDocument | null>(null);
  const [picking, setPicking] = useState(false);
  const pickLock = useRef(false);
  const [error, setError] = useState('');
  const disabled = busy || picking;

  async function pick() {
    if (pickLock.current) return;
    pickLock.current = true;
    setPicking(true);
    setError('');
    try {
      const file = await pickBoardDocument();
      if (file) setDocument(file);
    } catch (failure) {
      setDocument(null);
      setError(failure instanceof Error ? failure.message : 'No se pudo abrir el archivo.');
    } finally {
      pickLock.current = false;
      setPicking(false);
    }
  }

  return (
    <Settings title="Importar tablero" busy={disabled} onClose={onClose}>
      <Action icon="folder-open-outline" label={picking ? 'Abriendo archivo…' : 'Elegir archivo .dilo'}
        disabled={disabled} onPress={() => void pick()} />
      {error ? <Text accessibilityLiveRegion="polite" style={shared.body}>{error}</Text> : null}
      {document && (
        <>
          <View style={styles.panel}>
            <Text style={shared.subheading}>{document.name}</Text>
            <Text style={shared.muted}>{Object.keys(document.images).length} pictogramas · {document.categories.length} categorías</Text>
            {document.categories.map((category) => (
              <Text key={category.id} style={shared.body}>
                {categoryName(category, document.preferences.preferred)}{category.visible ? '' : ' · Oculta'}
              </Text>
            ))}
          </View>
          {profiles.length < MAX_PROFILES ? (
            <Action icon="account-plus-outline" label="Importar como perfil nuevo" kind="primary" disabled={disabled}
              onPress={() => onImport(document)} />
          ) : <Text style={shared.muted}>Ya hay {MAX_PROFILES} perfiles en este dispositivo.</Text>}
          <Text style={shared.subheading}>Reemplazar un tablero existente</Text>
          {[active, ...profiles.filter(({ id }) => id !== active.id)].map((profile) => (
            <Action key={profile.id} icon="file-replace-outline" label={`Reemplazar tablero de ${profile.name}`} disabled={disabled}
              onPress={() => Alert.alert('Reemplazar tablero', `El archivo reemplazará los idiomas, categorías y pictogramas de «${profile.name}».`, [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Reemplazar', style: 'destructive', onPress: () => onImport(document, profile.id) },
              ])} />
          ))}
        </>
      )}
    </Settings>
  );
}

function Settings({ title, busy, onClose, children }: { title: string; busy: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
      <View style={styles.inline}><Action icon="arrow-left" label="Volver" disabled={busy} onPress={onClose} /></View>
      <Heading>{title}</Heading>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  categoryImage: { width: 62, height: 56 },
  page: { width: '100%', maxWidth: 660, alignSelf: 'center', gap: 12, padding: 20 },
  inline: { alignItems: 'flex-start' },
  panel: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
