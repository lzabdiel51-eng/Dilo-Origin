import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Image, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType } from 'react-native';
import { arasaac, pictogramTraits, type SearchResult } from './arasaac';
import { BoardSheet } from './BoardSheet';
import { languages, type Language } from './languages';
import { cardImage, catalogPictogramSource, discardFile, loadVariantPreview } from './library';
import { hairColors, pictogramFileKey, skinTones, type PictogramColors } from './pictogramColors';
import { pictogramSizes, sizes, type PictogramSize } from './pictogramSize';
import { cardKey, categoryName, type ProfileCard, type ProfileCategory } from './profiles';
import { colors, font } from './theme';
import { Action, Heading, Icon, shared } from './ui';

type SaveCard = (card: ProfileCard, original?: ProfileCard, photoDraft?: File) => Promise<void>;
type RemoveCard = (card: ProfileCard) => Promise<void>;

type Props = {
  categories: ProfileCategory[];
  profileName: string;
  size: PictogramSize;
  busy: boolean;
  exporting: boolean;
  onSize: (size: PictogramSize) => void;
  onCategories: () => void;
  onLanguages: () => void;
  onCatalog: () => void;
  onImport: () => void;
  onExport: () => void;
  language: Language;
  library: ProfileCard[];
  onSave: SaveCard;
  onRemove: RemoveCard;
  onClose: () => void;
};

export function Customize({
  categories, profileName, size, busy, exporting, language, library, onSave, onRemove,
  onClose, onSize, onCategories, onLanguages, onCatalog, onImport, onExport,
}: Props) {
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<ProfileCard | null>(null);
  return (
    <>
      <FlatList
        data={library}
        keyExtractor={cardKey}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.stack}>
            <View style={styles.inline}><Action icon="arrow-left" label="Volver al tablero" disabled={busy} onPress={onClose} /></View>
            <Heading>Personalizar tablero</Heading>
            <Text style={shared.body}>{profileName}</Text>
            <View style={styles.tools}>
              <Action icon="view-grid-outline" label="Categorías" disabled={busy} onPress={onCategories} />
              <Action icon="translate" label={`Idioma · ${languages[language].name}`} disabled={busy} onPress={onLanguages} />
              <Action icon="download-outline" label="Catálogo sin conexión" disabled={busy} onPress={onCatalog} />
              <Action icon="file-import-outline" label="Importar tablero" disabled={busy} onPress={onImport} />
              <Action icon="file-export-outline" label={exporting ? 'Preparando archivo…' : 'Exportar tablero'} disabled={busy} onPress={onExport} />
            </View>
            <Text accessibilityRole="header" style={shared.subheading}>Tamaño de pictogramas</Text>
            <View style={styles.tools} accessibilityRole="radiogroup">
              {sizes.map((option) => (
                <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: option === size, disabled: busy }}
                  disabled={busy} onPress={() => onSize(option)}
                  style={[styles.sizeOption, option === size && styles.sizeSelected]}>
                  <Text style={styles.sizeText}>{pictogramSizes[option].label}</Text>
                </Pressable>
              ))}
            </View>
            {notice ? <Text accessibilityLiveRegion="polite" style={[shared.body, styles.notice]}>{notice}</Text> : null}
            <Text accessibilityRole="header" style={shared.subheading}>Pictogramas de este perfil</Text>
          </View>
        }
        ListEmptyComponent={<Text style={shared.muted}>Usa la búsqueda del tablero para añadir pictogramas.</Text>}
        renderItem={({ item }) => <PictogramListRow item={item} saved={item} categories={categories} language={language}
          disabled={busy} onPress={() => { setNotice(''); setEditing(item); }} />}
      />
      {editing && (
        <BoardSheet onClose={() => { if (!busy) setEditing(null); }}>
          <PictogramEditor initial={editing} categories={categories}
            unavailableCategories={new Set(library.filter((card) => card.id === editing.id && card !== editing).map(({ categoryId }) => categoryId))}
            onClose={() => setEditing(null)}
            onSave={async (card, original, photo) => {
              await onSave(card, original, photo);
              setEditing(null);
              setNotice(`«${card.label}» está en el tablero.`);
            }}
            onRemove={async () => {
              await onRemove(editing);
              setEditing(null);
              setNotice(`«${editing.label}» se quitó del tablero.`);
            }} />
        </BoardSheet>
      )}
    </>
  );
}

export function PictogramListRow({ item, saved, categories = [], language, image, disabled, onPress }: {
  item: SearchResult; saved?: ProfileCard; categories?: ProfileCategory[]; language: Language;
  image?: ImageSourcePropType; disabled?: boolean; onPress: () => void;
}) {
  const categoryLabels = saved ? categories.filter(({ id }) => saved.categoryId === id)
    .map((category) => `${categoryName(category, language)}${category.visible ? '' : ' (oculta)'}`) : [];
  return (
    <View style={styles.result}>
      <Image style={styles.thumbnail} resizeMode="contain" accessible={false}
        source={image ?? (saved ? cardImage(saved) : catalogPictogramSource(item.id))} />
      <View style={styles.resultText}>
        <Text style={shared.body} accessibilityLanguage={languages[language].locale}>{item.label}</Text>
        {categoryLabels.length > 0 && <Text style={shared.muted}>{categoryLabels.join(' · ')}</Text>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${saved ? 'Editar' : 'Añadir'} ${item.label}`}
        disabled={disabled} accessibilityState={{ disabled }} onPress={onPress} style={styles.resultAction}>
        <Icon name={saved ? 'pencil-outline' : 'plus'} size={20} />
        <Text style={styles.resultButton}>{saved ? 'Editar' : 'Añadir'}</Text>
      </Pressable>
    </View>
  );
}

export function CategoryCards({ category, categories, cards, language, busy, onClose, onSave, onRemove }: {
  category: ProfileCategory; categories: ProfileCategory[]; cards: ProfileCard[]; language: Language; busy: boolean;
  onClose: () => void; onSave: SaveCard; onRemove: RemoveCard;
}) {
  const [editing, setEditing] = useState<ProfileCard | null>(null);
  function close() {
    if (busy) return;
    if (editing) setEditing(null);
    else onClose();
  }

  return (
    <BoardSheet onClose={close}>
      {editing ? (
        <PictogramEditor initial={editing} categories={[category]}
          onClose={close} onSave={async (card, original, photo) => { await onSave(card, original, photo); setEditing(null); }}
          onRemove={async () => { await onRemove(editing); setEditing(null); }} />
      ) : (
        <FlatList data={cards} keyExtractor={cardKey} contentContainerStyle={styles.list}
          ListHeaderComponent={<View style={styles.stack}>
            <View style={styles.inline}><Action label="Cerrar" icon="close" onPress={close} /></View>
            <Heading>{categoryName(category, language)}</Heading>
          </View>}
          ListEmptyComponent={<Text style={shared.muted}>Esta categoría está vacía en {languages[language].name}.</Text>}
          renderItem={({ item }) => <PictogramListRow item={item} saved={item} categories={categories} language={language}
            disabled={busy} onPress={() => setEditing(item)} />} />
      )}
    </BoardSheet>
  );
}

export function PictogramEditor({ initial, categories, unavailableCategories, onClose, onSave, onRemove }: {
  initial: ProfileCard; categories: ProfileCategory[]; unavailableCategories?: Set<string>;
  onClose: () => void; onSave: SaveCard; onRemove?: () => Promise<void>;
}) {
  const saved = !!onRemove;
  const [label, setLabel] = useState(initial.label);
  const [categoryId, setCategoryId] = useState(
    unavailableCategories?.has(initial.categoryId) ? '' : initial.categoryId,
  );
  const [photo, setPhoto] = useState(initial.photo);
  const [photoDraft, setPhotoDraft] = useState<File>();
  const pendingPhoto = useRef<File | undefined>(undefined);
  const mounted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [skin, setSkin] = useState(initial.skin);
  const [hair, setHair] = useState(initial.hair);
  const [traits, setTraits] = useState({ skin: !!initial.skin, hair: !!initial.hair });
  const [variant, setVariant] = useState<{ key: string; source: { uri: string } } | null>(null);
  const [variantState, setVariantState] = useState<'loading' | 'ready' | 'error'>('ready');
  const [variantAttempt, setVariantAttempt] = useState(0);
  const lock = useRef(false);
  const changedColors = skin !== initial.skin || hair !== initial.hair;
  const fromArasaac = saved && (initial.source === 'catalog' || initial.source === 'bundled');
  const original = { ...initial, photo: undefined };
  const baseImage = initial.source !== 'catalog' && initial.source !== 'bundled' || saved && !initial.skin && !initial.hair
    ? cardImage(original) : catalogPictogramSource(initial.id);
  const variantKey = pictogramFileKey({ id: initial.id, skin, hair });
  const previewVariant = variant?.key === variantKey ? variant.source : null;
  const pictogram = !changedColors && saved ? cardImage(original) : previewVariant ?? baseImage;
  const usesPhoto = !!(photo || photoDraft);
  const preview = photoDraft ? { uri: photoDraft.uri } : photo ? cardImage(initial) : pictogram;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (pendingPhoto.current) discardFile(pendingPhoto.current);
    };
  }, []);

  function replacePhoto(file?: File) {
    if (pendingPhoto.current) discardFile(pendingPhoto.current);
    pendingPhoto.current = file;
    setPhotoDraft(file);
    setPhoto(undefined);
  }

  async function choosePhoto(camera: boolean) {
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      setError('Activa el acceso a la cámara para Dilo en los ajustes del dispositivo.');
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 };
    const result = await (camera ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
    if (result.canceled || !mounted.current) return;
    const { uri, width, height } = result.assets[0];
    const context = ImageManipulator.manipulate(uri);
    try {
      if (Math.max(width, height) > 500) {
        context.resize(width >= height ? { width: 500 } : { height: 500 });
      }
      const image = await context.renderAsync();
      try {
        const output = new File((await image.saveAsync({ format: SaveFormat.PNG })).uri);
        if (mounted.current) replacePhoto(output);
        else discardFile(output);
      } finally {
        image.release();
      }
    } finally {
      context.release();
    }
  }

  useEffect(() => {
    if (!fromArasaac) return;
    const request = new AbortController();
    void pictogramTraits(initial.id, initial.language, request.signal).then((options) => {
      if (!request.signal.aborted) setTraits(options);
    }).catch(() => {});
    return () => request.abort();
  }, [fromArasaac, initial.id, initial.language]);

  useEffect(() => {
    setVariant(null);
    if (!changedColors || !skin && !hair) {
      setVariantState('ready');
      return;
    }
    const request = new AbortController();
    setVariantState('loading');
    void loadVariantPreview({ id: initial.id, source: initial.source, skin, hair }, request.signal).then((source) => {
      if (request.signal.aborted) return;
      setVariant({ key: variantKey, source });
      setVariantState('ready');
    }).catch(() => {
      if (!request.signal.aborted) setVariantState('error');
    });
    return () => request.abort();
  }, [changedColors, hair, initial.id, initial.source, skin, variantAttempt, variantKey]);

  async function update(action: () => Promise<void>, failure: string) {
    if (lock.current) return;
    lock.current = true;
    Keyboard.dismiss();
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      if (mounted.current) setError(failure);
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.list, styles.editor]}>
      <View style={styles.inline}><Action label="Cancelar" icon="arrow-left" disabled={busy} onPress={onClose} /></View>
      <Heading>{saved ? 'Editar pictograma' : 'Añadir pictograma'}</Heading>
      <Image accessible={false} style={styles.preview} resizeMode="contain" source={preview} />
      <Text style={shared.subheading}>Palabra que dirá Dilo</Text>
      <TextInput style={shared.input} accessibilityLabel="Palabra que dirá Dilo" value={label}
        editable={!busy} onChangeText={setLabel} maxLength={80} autoCapitalize="none" />
      {saved && <>
        <Text style={shared.subheading}>Foto del pictograma</Text>
        <View style={styles.tools}>
          <Action label="Elegir de la fototeca" icon="image-outline" disabled={busy}
            onPress={() => void update(() => choosePhoto(false), 'No se pudo abrir o preparar la foto de la fototeca.')} />
          <Action label="Tomar foto" icon="camera-outline" disabled={busy}
            onPress={() => void update(() => choosePhoto(true), 'No se pudo tomar o preparar la foto.')} />
          {(photo || photoDraft) && <Action label="Restaurar pictograma" icon="undo" disabled={busy}
            onPress={() => { if (!lock.current) replacePhoto(); }} />}
        </View>
      </>}
      {!usesPhoto && fromArasaac && (traits.skin || traits.hair) && (
        <View style={styles.stack}>
          {traits.skin && <ColorOptions label="Tono de piel" values={skinTones} value={skin} busy={busy} onChange={setSkin} />}
          {traits.hair && <ColorOptions label="Color de pelo" values={hairColors} value={hair} busy={busy} onChange={setHair} />}
          <Text style={shared.muted}>Las variantes de 500 px requieren conexión la primera vez. Una vez guardadas, puedes usarlas sin internet.</Text>
        </View>
      )}
      {!usesPhoto && variantState !== 'ready' && (
        <Text style={shared.body} accessibilityLiveRegion="polite">{variantState === 'loading'
          ? 'Cargando vista previa…'
          : 'Esta variante necesita conexión. Elige otra opción o vuelve al color original.'}</Text>
      )}
      {!usesPhoto && variantState === 'error' && <View style={styles.inline}>
        <Action label="Reintentar vista previa" icon="refresh" disabled={busy} onPress={() => setVariantAttempt((value) => value + 1)} />
      </View>}
      <Text style={shared.subheading}>Categoría del tablero</Text>
      <View style={styles.tools} accessibilityRole="radiogroup">
        {categories.map((category) => {
          const checked = categoryId === category.id;
          const occupied = unavailableCategories?.has(category.id);
          const disabled = busy || !!occupied;
          return (
            <Pressable key={category.id} accessibilityRole="radio" accessibilityState={{ checked, disabled }}
              disabled={disabled} onPress={() => { if (!lock.current) setCategoryId(category.id); }}
              style={[styles.categoryOption, checked && styles.sizeSelected, occupied && styles.occupied]}>
              <Icon name={checked ? 'radiobox-marked' : 'radiobox-blank'} size={22} />
              <Text style={[styles.sizeText, styles.categoryLabel]}>
                {categoryName(category, initial.language)}{category.visible ? '' : ' (oculta)'}{occupied ? ' · Ya añadido' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Action label={busy ? 'Guardando…' : saved ? 'Guardar' : 'Añadir'} icon="check" kind="primary"
        disabled={busy || !label.trim() || !categoryId || !usesPhoto && changedColors && !!(skin || hair) && !previewVariant}
        onPress={() => void update(() => onSave({
          ...initial, label: label.trim(), categoryId, photo,
          skin: usesPhoto ? initial.skin : skin, hair: usesPhoto ? initial.hair : hair,
        },
          saved ? initial : undefined, photoDraft),
          'No se pudo guardar. Revisa la conexión y el espacio del dispositivo e inténtalo de nuevo.')} />
      {onRemove && <Action icon="trash-can-outline" label="Quitar de esta categoría" disabled={busy} onPress={() => {
        const category = categories.find(({ id }) => id === initial.categoryId);
        if (!category) return;
        Alert.alert('Quitar pictograma',
          `¿Quieres quitar «${initial.label}» de «${categoryName(category, initial.language)}»?`, [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Quitar', style: 'destructive', onPress: () => void update(onRemove, 'No se pudo quitar el pictograma.') },
          ]);
      }} />}
      {error ? <Text accessibilityLiveRegion="polite" style={shared.body}>{error}</Text> : null}
      <Text style={shared.muted}>{arasaac.credit}</Text>
    </ScrollView>
  );
}

function ColorOptions<T extends NonNullable<PictogramColors['skin'] | PictogramColors['hair']>>({ label, values, value, busy, onChange }: {
  label: string;
  values: Record<T, { label: string; hex: string }>;
  value?: T;
  busy: boolean;
  onChange: (value?: T) => void;
}) {
  return (
    <View style={styles.stack}>
      <Text style={shared.subheading}>{label}</Text>
      <View style={styles.tools} accessibilityRole="radiogroup" accessibilityLabel={label}>
        <Pressable accessibilityRole="radio" accessibilityState={{ checked: !value, disabled: busy }} disabled={busy}
          onPress={() => onChange()} style={[styles.sizeOption, !value && styles.sizeSelected]}>
          <Text style={styles.sizeText}>Original</Text>
        </Pressable>
        {(Object.keys(values) as T[]).map((key) => (
          <Pressable key={key} accessibilityRole="radio" accessibilityLabel={values[key].label}
            accessibilityState={{ checked: value === key, disabled: busy }} disabled={busy} onPress={() => onChange(key)}
            style={[styles.colorOption, value === key && styles.sizeSelected]}>
            <View style={[styles.swatch, { backgroundColor: values[key].hex }]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 22, gap: 12, width: '100%', maxWidth: 760, alignSelf: 'center' },
  stack: { gap: 12 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sizeOption: { borderRadius: 12, borderWidth: 2, borderColor: colors.outline, minHeight: 48, padding: 10, justifyContent: 'center' },
  categoryOption: { borderRadius: 12, borderWidth: 2, borderColor: colors.outline, minHeight: 48, padding: 10,
    flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  categoryLabel: { flexShrink: 1 },
  occupied: { opacity: 0.65 },
  sizeSelected: { backgroundColor: colors.soft, borderColor: colors.primary },
  colorOption: { width: 48, height: 48, borderWidth: 2, borderColor: colors.outline, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: colors.outline },
  sizeText: { fontFamily: font.heading, color: colors.ink, fontSize: 16 },
  inline: { alignItems: 'flex-start' },
  result: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10,
    borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.white,
  },
  resultText: { flex: 1 },
  thumbnail: { width: 58, height: 58 },
  resultAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 3, padding: 6 },
  resultButton: { fontFamily: font.heading, fontSize: 15, color: colors.primary },
  notice: { color: colors.success },
  editor: { maxWidth: 560 },
  preview: { width: 128, height: 128, backgroundColor: colors.white, borderRadius: 18, alignSelf: 'center' },
});
