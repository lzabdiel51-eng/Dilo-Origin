import { randomUUID } from 'expo-crypto';
import type { File } from 'expo-file-system';
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { useFonts } from 'expo-font';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, AppState, BackHandler, FlatList, Image, Keyboard, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { arasaac } from './src/arasaac';
import type { BoardCard } from './src/board';
import { CategorySettings, ImportSettings, ProfileSettings } from './src/BoardSettings';
import { boardOrientations } from './src/BoardSheet';
import type { BoardDocument } from './src/boardDocument';
import { installBoardDocument, shareBoardDocument } from './src/boardTransfer';
import { CategoryCards, Customize } from './src/Customize';
import { CatalogSearch } from './src/CatalogSearch';
import { CatalogSettings, useCatalogSettings } from './src/CatalogSettings';
import { NewCategory } from './src/NewCategory';
import { LanguageSettings } from './src/LanguageSettings';
import { initialLanguage, languages, voiceForLanguage, type Language, type LanguagePreferences } from './src/languages';
import { cardImage, cleanUnusedImages, copyPictogramPhoto, discardFile, ensureCardImage } from './src/library';
import { LocalSpeech, prepareLocalAudio } from './src/localAudio';
import { MAX_PHRASE_PICTOGRAMS, PhraseBar } from './src/PhraseBar';
import { isPictogramSize, pictogramGrid } from './src/pictogramSize';
import {
  cardKey, categoryName, loadProfiles, MAX_CATEGORIES, MAX_PROFILES, newProfile, nextId, saveProfiles, starterImage,
  type BoardProfile, type ProfileCard, type Profiles,
} from './src/profiles';
import { colors, font } from './src/theme';
import { Action, CategoryPicker, Heading, Icon, shared } from './src/ui';

type Screen = 'board' | 'customize' | 'languages' | 'profiles' | 'categories' | 'import';
const fallbackProfile = newProfile('perfil-1', 'Principal');
const emptyPhrase = { items: [] as BoardCard[], selectedIndex: -1 };

async function localCategoryPicture(profile: BoardProfile, id: number) {
  const existing = profile.cards.find((card) => card.id === id && !card.skin && !card.hair);
  const pictogram = { id, source: existing?.source ?? (starterImage(id) ? 'bundled' : 'catalog') };
  await ensureCardImage(pictogram);
  return pictogram;
}

export default function App() {
  return <SafeAreaProvider><Dilo /></SafeAreaProvider>;
}

function Dilo() {
  const [fontsLoaded, fontError] = useFonts({ AtkinsonHyperlegible_400Regular, Nunito_800ExtraBold });
  const [screen, setScreen] = useState<Screen>('board');
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [categoryCardsId, setCategoryCardsId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState(false);
  const [category, setCategory] = useState('comunicar');
  const [profiles, setProfiles] = useState<Profiles | null>(null);
  const catalogSettings = useCatalogSettings(!!profiles);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selected, setSelected] = useState<BoardCard | null>(null);
  const [phraseMode, setPhraseMode] = useState(false);
  const [phrase, setPhrase] = useState(emptyPhrase);
  const [speechError, setSpeechError] = useState(false);
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [languageSaveError, setLanguageSaveError] = useState(false);
  const [voices, setVoices] = useState<Speech.Voice[] | null>(null);
  const operationLock = useRef(false);
  const storedProfiles = useRef<Profiles | null>(null);
  const speechRequest = useRef(0);
  const list = useRef<FlatList<BoardCard>>(null);
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const availableWidth = width - insets.left - insets.right;
  const profile = profiles?.items.find(({ id }) => id === profiles.activeId) ?? fallbackProfile;
  const size = isPictogramSize(profile.pictogramSize) ? profile.pictogramSize : 'medium';
  const { config: tile, columns, cardWidth } = pictogramGrid(size, availableWidth, fontScale);
  const visibleCategories = profile.categories.filter(({ visible }) => visible);
  const activeCategory = visibleCategories.find(({ id }) => id === category) ?? visibleCategories[0];
  const categoryCards = profile.categories.find(({ id }) => id === categoryCardsId);
  const searching = screen === 'board' && !!query.trim();

  useEffect(() => {
    let active = true;
    loadProfiles().then((state) => {
      if (!active) return;
      const initial = state.items.find(({ id }) => id === state.activeId);
      if (!initial?.categories.some(({ visible }) => visible)) throw new Error('Perfil local inválido');
      storedProfiles.current = state;
      setProfiles(state);
      setLanguage(initial.preferences.preferred);
      setCategory(initial.categories.find(({ visible }) => visible)!.id);
    }).catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [loadAttempt]);

  useEffect(() => {
    if (screen === 'board') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!operationLock.current) navigate(screen === 'categories' || screen === 'import' || screen === 'languages' ? 'customize' : 'board');
      return true;
    });
    return () => back.remove();
  }, [screen]);

  useEffect(() => {
    let request = 0;
    const refresh = () => {
      const current = ++request;
      Speech.getAvailableVoicesAsync().then((available) => {
        if (current === request) setVoices(available);
      }).catch(() => {
        if (current === request) setVoices(null);
      });
    };
    refresh();
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => { request += 1; listener.remove(); };
  }, []);

  async function say(words: string[], requestedLanguage: Language) {
    const request = ++speechRequest.current;
    const reportError = () => { if (request === speechRequest.current) setSpeechError(true); };
    setSpeechError(false);
    try {
      if (LocalSpeech) {
        await LocalSpeech.stop();
        for (const word of words) {
          if (request !== speechRequest.current) return;
          const file = await prepareLocalAudio(word, requestedLanguage);
          if (request !== speechRequest.current) return;
          if (file) await LocalSpeech.play(file);
        }
        return;
      }
      await Speech.stop();
      const available = voices ?? await Speech.getAvailableVoicesAsync();
      if (request !== speechRequest.current) return;
      const voice = voiceForLanguage(requestedLanguage, available);
      if (!voice) {
        reportError();
        return;
      }
      for (const word of words) {
        if (request !== speechRequest.current) return;
        await new Promise<void>((resolve, reject) => Speech.speak(word, {
          language: Platform.OS === 'android' ? requestedLanguage : voice.language.replaceAll('_', '-'),
          voice: voice.identifier,
          rate: 0.85, useApplicationAudioSession: false, onDone: resolve, onStopped: resolve, onError: reject,
        }));
      }
    } catch {
      reportError();
    }
  }

  function tapCard(card: BoardCard) {
    if (phraseMode) {
      setPhrase((current) => current.items.length >= MAX_PHRASE_PICTOGRAMS ? current : {
        items: [...current.items, card], selectedIndex: current.items.length,
      });
      void say([card.label], language);
      return;
    }
    setSelected(card);
    void say([card.label], language);
  }

  function selectLanguage(next: Language) {
    stopSpeech();
    setSelected(null);
    setPhrase(emptyPhrase);
    setLanguage(next);
    setQuery('');
  }

  async function runOperation(action: (current: Profiles) => Promise<void>) {
    const current = storedProfiles.current;
    if (!current || operationLock.current) throw new Error('Hay otro cambio en curso.');
    operationLock.current = true;
    setBusy(true);
    try {
      await action(current);
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }

  async function commit(current: Profiles, next: Profiles) {
    await saveProfiles(next);
    storedProfiles.current = next;
    setProfiles(next);
    cleanUnusedImages(current, next);
  }

  function updateProfile(change: (active: BoardProfile) => BoardProfile | Promise<BoardProfile>) {
    return runOperation(async (current) => {
      const active = current.items.find(({ id }) => id === current.activeId);
      if (!active) throw new Error('No se encontró el perfil activo.');
      const updated = await change(active);
      await commit(current, { ...current, items: current.items.map((item) => item.id === active.id ? updated : item) });
    });
  }

  function showError(error: unknown) {
    Alert.alert('No se pudo completar', error instanceof Error ? error.message : 'Inténtalo de nuevo.');
  }

  function activateBoard(next: BoardProfile) {
    selectLanguage(next.preferences.preferred);
    setCategory(next.categories.find(({ visible }) => visible)!.id);
    setLanguageSaveError(false);
  }

  function switchProfile(id: string) {
    void runOperation(async (current) => {
      const next = current.items.find((item) => item.id === id);
      if (!next) throw new Error('El perfil ya no está disponible.');
      await commit(current, { ...current, activeId: id });
      activateBoard(next);
      navigate('board');
    }).catch(showError);
  }

  function createProfile(name: string) {
    void runOperation(async (current) => {
      if (current.items.length >= MAX_PROFILES) throw new Error('Ya hay cinco perfiles.');
      const next = newProfile(nextId('perfil', current.items), name);
      await commit(current, { items: [...current.items, next], activeId: next.id });
      activateBoard(next);
      navigate('board');
    }).catch(showError);
  }

  function deleteProfile(id: string) {
    void runOperation(async (current) => {
      if (current.items.length <= 1) throw new Error('Conserva al menos un perfil.');
      const items = current.items.filter((item) => item.id !== id);
      const active = items.find((item) => item.id === current.activeId) ?? items[0];
      await commit(current, { items, activeId: active.id });
      if (active.id !== current.activeId) activateBoard(active);
    }).catch(showError);
  }

  function importBoard(document: BoardDocument, replaceId?: string) {
    void runOperation(async (current) => {
      const target = current.items.find(({ id }) => id === replaceId);
      if (replaceId && !target) throw new Error('El perfil ya no está disponible.');
      if (!target && current.items.length >= MAX_PROFILES) throw new Error('Ya hay cinco perfiles.');
      await installBoardDocument(document, target?.id ?? nextId('perfil', current.items), async (imported) => {
        const next = target ? { ...imported, name: target.name } : imported;
        const items = target ? current.items.map((item) => item.id === next.id ? next : item) : [...current.items, next];
        await commit(current, { items, activeId: next.id });
        activateBoard(next);
        navigate('board');
      });
    }).catch(showError);
  }

  async function updateLanguages(next: LanguagePreferences) {
    setLanguageSaveError(false);
    try {
      await updateProfile((active) => ({ ...active, preferences: next }));
      if (next.preferred !== profile.preferences.preferred || !next.enabled.includes(language)) {
        selectLanguage(next.preferred);
      }
    } catch {
      setLanguageSaveError(true);
    }
  }

  async function saveCard(card: ProfileCard, original?: ProfileCard, photoDraft?: File) {
    let copiedPhoto: File | undefined;
    try {
      await updateProfile(async (active) => {
        if (!active.categories.some(({ id }) => id === card.categoryId)) {
          throw new Error('Elige una categoría del tablero.');
        }
        const originalKey = original && cardKey(original);
        const newKey = cardKey(card);
        if (newKey !== originalKey && active.cards.some((item) => cardKey(item) === newKey)) {
          throw new Error('Este pictograma ya está en esa categoría. Puedes editarlo en Personalizar.');
        }
        const existing = !original && active.cards.find(({ id, skin, hair }) => id === card.id && !skin && !hair);
        const saved = { ...card, source: existing ? existing.source : card.source };
        await ensureCardImage(saved);
        if (photoDraft) {
          saved.photo = randomUUID();
          copiedPhoto = copyPictogramPhoto(saved.photo, photoDraft);
        }
        const cards = originalKey
          ? active.cards.map((item) => cardKey(item) === originalKey ? saved : item)
          : [...active.cards, saved];
        return { ...active, cards };
      });
    } catch (error) {
      if (copiedPhoto) discardFile(copiedPhoto);
      throw error;
    }
    void prepareLocalAudio(card.label, card.language).catch(() => {});
    setSelected(null);
    setPhrase(emptyPhrase);
  }

  function assignCategoryPicture(categoryId: string, id: number) {
    return updateProfile(async (active) => {
      const pictogram = await localCategoryPicture(active, id);
      return { ...active, categories: active.categories.map((item) => item.id === categoryId ? { ...item, pictogram } : item) };
    });
  }

  async function createCategory(name: string, picture?: number) {
    let createdId = '';
    await updateProfile(async (active) => {
      if (active.categories.length >= MAX_CATEGORIES) throw new Error('El perfil alcanzó el máximo de categorías.');
      const pictogram = picture === undefined ? undefined : await localCategoryPicture(active, picture);
      createdId = nextId('categoria', active.categories);
      return { ...active, categories: [...active.categories, { id: createdId, name, visible: true, pictogram }] };
    });
    setCategory(createdId);
  }

  async function removeCard(card: ProfileCard) {
    await updateProfile((active) => ({
      ...active, cards: active.cards.filter((item) => cardKey(item) !== cardKey(card)),
    }));
    if (selected?.id === card.id) setSelected(null);
    setPhrase(emptyPhrase);
  }

  function exitSearch() {
    Keyboard.dismiss();
    setQuery('');
  }

  function navigate(target: Screen) {
    Keyboard.dismiss();
    stopSpeech();
    setQuery('');
    setScreen(target);
  }

  function stopSpeech() {
    speechRequest.current += 1;
    setSpeechError(false);
    void (LocalSpeech ? LocalSpeech.stop() : Speech.stop()).catch(() => {});
  }

  if ((!profiles && !loadError) || (!fontsLoaded && !fontError)) {
    return <SafeAreaView style={[styles.page, styles.loading]}><ActivityIndicator color={colors.primary} /><StatusBar style="dark" /></SafeAreaView>;
  }

  const languageLibrary = profile.cards.filter((card) => card.language === language);
  const cards: BoardCard[] = languageLibrary.filter((card) => card.categoryId === activeCategory.id).flatMap((card) => {
    const image = cardImage(card);
    return image ? [{ id: card.id, label: card.label, image }] : [];
  });
  const categoryLabel = categoryName(activeCategory, language);

  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="dark" />
      {screen === 'board' ? (
        <>
          <View style={styles.header}>
            <View style={styles.headerInner}>
              <Pressable style={styles.brand} accessibilityRole={query ? 'button' : 'header'}
                accessibilityLabel={query ? 'Dilo, salir de la búsqueda' : 'Dilo'}
                onPress={exitSearch}>
                <Image source={require('./assets/icons/dilo.png')} style={styles.mark} accessible={false} />
                <Text style={styles.wordmark}>Dilo</Text>
              </Pressable>
              <Action label="Personalizar" icon="tune-variant" disabled={!profiles} onPress={() => navigate('customize')} />
            </View>
          </View>
          <View style={styles.search}>
            <TextInput style={[shared.input, styles.searchInput]} accessibilityLabel="Buscar pictogramas por nombre"
              placeholder="Buscar pictogramas" placeholderTextColor={colors.muted}
              value={query} editable={!!profiles} onChangeText={setQuery} maxLength={80} autoCapitalize="none"
              autoCorrect={false} returnKeyType="done" />
            {query.length > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" style={styles.clearSearch}
                onPress={() => setQuery('')}><Icon name="close-thick" size={32} /></Pressable>
            )}
          </View>
          {searching && (
            <CatalogSearch query={query} language={language} categories={profile.categories}
              category={activeCategory.id} library={languageLibrary} busy={busy} onAdd={saveCard} />
          )}
          {!searching && <FlatList ref={list} key={columns} numColumns={columns} data={cards} keyExtractor={(card) => String(card.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.board} columnWrapperStyle={columns > 1 ? styles.row : undefined}
            ListHeaderComponent={
              <View style={styles.boardHeader}>
                <View style={styles.intro}>
                  <Heading>Mi tablero</Heading>
                  <Text style={shared.muted}>{phraseMode
                    ? 'Toca un pictograma para añadirlo a tu frase.'
                    : 'Toca un pictograma para decir su palabra.'}</Text>
                  <View style={styles.boardActions}>
                    <Action label={`Perfil · ${profile.name}`} icon="account-outline" disabled={!profiles} onPress={() => navigate('profiles')} />
                  </View>
                </View>
                <PhraseBar size={size} enabled={phraseMode} items={phrase.items} selectedIndex={phrase.selectedIndex}
                  word={selected} language={language} onToggle={(enabled) => { stopSpeech(); setPhraseMode(enabled); }}
                  onSelect={(index, card) => {
                    setPhrase((current) => ({ ...current, selectedIndex: index }));
                    void say([card.label], language);
                  }}
                  onRemove={() => {
                    stopSpeech();
                    setPhrase(({ items, selectedIndex }) => {
                      if (selectedIndex < 0) return { items, selectedIndex };
                      const remaining = items.filter((_, index) => index !== selectedIndex);
                      return { items: remaining, selectedIndex: Math.min(selectedIndex, remaining.length - 1) };
                    });
                  }}
                  onPlayWord={() => { if (selected) void say([selected.label], language); }}
                  onPlayPhrase={() => { if (phrase.items.length) void say(phrase.items.map(({ label }) => label), language); }} />
                <CategoryPicker categories={visibleCategories} value={activeCategory.id} language={language}
                  onAdd={profiles && profile.categories.length < MAX_CATEGORIES ? () => {
                    Keyboard.dismiss();
                    stopSpeech();
                    setCategoryForm(true);
                  } : undefined}
                  onSelect={(value) => {
                  setCategory(value);
                  list.current?.scrollToOffset({ offset: 0, animated: false });
                }} />
                {speechError && <Text accessibilityLiveRegion="polite" style={shared.muted}>No se pudo reproducir la voz. Revisa el idioma del dispositivo en los ajustes de síntesis de voz.</Text>}
                {loadError && (
                  <View style={styles.intro}>
                    <Text style={shared.muted}>No se pudieron cargar los perfiles.</Text>
                    <Action label="Reintentar" icon="refresh" onPress={() => {
                      setLoadError(false);
                      setLoadAttempt((attempt) => attempt + 1);
                    }} />
                  </View>
                )}
                <View style={styles.categoryHeader}>
                  <Text accessibilityRole="header" style={shared.subheading}>{categoryLabel}</Text>
                  {!!cards.length && <Action icon="pencil-outline" label="Editar pictogramas" disabled={!profiles}
                    onPress={() => setCategoryCardsId(activeCategory.id)} />}
                </View>
              </View>
            }
            ListEmptyComponent={<Text style={shared.muted}>Esta categoría está vacía. Usa la búsqueda para añadir pictogramas.</Text>}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" accessibilityLabel={item.label}
                accessibilityLanguage={languages[language].locale}
                accessibilityHint={phraseMode ? 'Añade a la frase' : 'Dice la palabra'}
                accessibilityState={{ selected: !phraseMode && item.id === selected?.id }}
                onPress={() => tapCard(item)} style={({ pressed }) => [
                  styles.card, { width: cardWidth, minHeight: tile.height },
                  !phraseMode && selected?.id === item.id && styles.selectedCard, pressed && styles.pressed,
                ]}>
                <Image accessible={false} style={[styles.pictogram, { maxWidth: tile.image * 1.2, height: tile.image }]}
                  resizeMode="contain" source={item.image} />
                <Text style={[styles.label, { fontSize: tile.text }]}>{item.label}</Text>
              </Pressable>
            )} />}
        </>
      ) : screen === 'languages' ? (
        <LanguageSettings active={language} preferences={profile.preferences} voices={voices}
          busy={busy} saveError={languageSaveError} speechError={speechError}
          onChange={(next) => void updateLanguages(next)} onSelect={(next) => { selectLanguage(next); setScreen('board'); }}
          onTestVoice={(requested) => void say([languages[requested].greeting], requested)}
          onClose={() => navigate('customize')} />
      ) : screen === 'profiles' && profiles ? (
        <ProfileSettings key={profile.id} profiles={profiles.items} active={profile} busy={busy}
          onSwitch={switchProfile} onCreate={createProfile} onDelete={deleteProfile}
          onRename={(name) => { void updateProfile((active) => ({ ...active, name })).catch(showError); }}
          onClose={() => navigate('board')} />
      ) : screen === 'categories' ? (
        <CategorySettings profile={profile} language={language} busy={busy} onClose={() => navigate('customize')}
          onPictogram={assignCategoryPicture} onCards={setCategoryCardsId}
          onChange={(categories) => {
            void updateProfile((active) => ({ ...active, categories })).then(() => {
              if (categories.some(({ id, visible }) => id === activeCategory.id && visible)) return;
              setCategory(categories.find(({ visible }) => visible)!.id);
              setSelected(null);
            }).catch(showError);
          }} />
      ) : screen === 'import' && profiles ? (
        <ImportSettings profiles={profiles.items} active={profile} busy={busy}
          onImport={importBoard} onClose={() => navigate('customize')} />
      ) : (
        <Customize categories={profile.categories} profileName={profile.name} size={size} busy={busy}
          language={language} library={languageLibrary} exporting={exporting} onClose={() => navigate('board')}
          onSize={(pictogramSize) => {
            if (pictogramSize !== size) void updateProfile((active) => ({ ...active, pictogramSize })).catch(showError);
          }}
          onCategories={() => navigate('categories')} onImport={() => navigate('import')} onLanguages={() => navigate('languages')}
          onCatalog={catalogSettings.show}
          onExport={() => {
            if (operationLock.current) return;
            setExporting(true);
            void runOperation(() => shareBoardDocument(profile)).catch(showError).finally(() => setExporting(false));
          }}
          onSave={saveCard} onRemove={removeCard} />
      )}
      {categoryCards && (
        <CategoryCards category={categoryCards} categories={profile.categories} language={language}
          cards={languageLibrary.filter((card) => card.categoryId === categoryCards.id)}
          busy={busy} onClose={() => setCategoryCardsId(null)} onSave={saveCard}
          onRemove={removeCard} />
      )}
      {categoryForm && <NewCategory language={language} onSave={createCategory} onClose={() => setCategoryForm(false)} />}
      {catalogSettings.open && <CatalogSettings state={catalogSettings} language={language} onLanguages={() => navigate('languages')} />}
      {!searching && <View style={styles.footer}>
        <Pressable accessibilityRole="button" accessibilityHint="Abre los créditos, la licencia y el aviso de privacidad"
          onPress={() => { stopSpeech(); setCreditsOpen(true); }} style={styles.creditButton}>
          <Icon name="information-outline" size={19} />
          <Text style={styles.footerText}>{arasaac.credit}</Text>
        </Pressable>
      </View>}
      {creditsOpen && (
        <Modal visible animationType="none" supportedOrientations={[...boardOrientations]} onRequestClose={() => setCreditsOpen(false)}>
          <SafeAreaView accessibilityViewIsModal style={styles.page}>
            <Credits onClose={() => setCreditsOpen(false)} />
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
}

function Credits({ onClose }: { onClose: () => void }) {
  const [linkError, setLinkError] = useState(false);
  const open = (url: string) => {
    setLinkError(false);
    void Linking.openURL(url).catch(() => setLinkError(true));
  };

  return (
    <ScrollView contentContainerStyle={styles.credits}>
      <View style={{ alignItems: 'flex-start' }}><Action label="Volver" icon="arrow-left" onPress={onClose} /></View>
      <Heading>Créditos y licencia</Heading>
      <View style={styles.creditPanel}>
        <Text accessibilityRole="header" style={shared.subheading}>Pictogramas de ARASAAC</Text>
        <Text style={shared.body}>Autor de los pictogramas: Sergio Palao</Text>
        <Text style={shared.body}>Propiedad: Gobierno de Aragón</Text>
        <Text style={shared.body}>Procedencia: ARASAAC</Text>
        <Text style={shared.body}>Licencia: Creative Commons BY-NC-SA</Text>
      </View>
      <Text style={shared.body}>Dilo es un proyecto sin fines de lucro. El tablero inicial se comparte bajo la misma licencia que los pictogramas. Los PNG conservan sus ilustraciones originales.</Text>
      <Action icon="open-in-new" label="Visitar ARASAAC" onPress={() => open(arasaac.home)} />
      <Action icon="open-in-new" label="Condiciones de uso de ARASAAC" onPress={() => open(arasaac.terms)} />
      <Action icon="open-in-new" label="Licencia Creative Commons BY-NC-SA" onPress={() => open(arasaac.license)} />
      <Action icon="open-in-new" label="Aviso de privacidad de Dilo" onPress={() => open('https://diloapp.com.mx/aviso-de-privacidad/')} />
      {linkError && <Text accessibilityLiveRegion="polite" style={shared.muted}>No se pudo abrir el enlace.</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  loading: { justifyContent: 'center', alignItems: 'center' },
  header: { borderBottomWidth: 1, borderColor: colors.line },
  headerInner: {
    alignSelf: 'center', width: '100%', maxWidth: 760, minHeight: 68, paddingHorizontal: 20, paddingVertical: 8,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  },
  brand: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9 },
  mark: { borderRadius: 9, width: 37, height: 37 },
  wordmark: { fontFamily: font.heading, fontSize: 30, color: colors.primary },
  board: { width: '100%', maxWidth: 1000, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 18, gap: 10 },
  boardHeader: { gap: 14, paddingBottom: 2 },
  intro: { gap: 5 },
  boardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 3 },
  search: { width: '100%', maxWidth: 1000, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 10,
    flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, minWidth: 0 },
  clearSearch: { width: 52, height: 52, borderRadius: 12, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  categoryHeader: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  row: { gap: 10, alignItems: 'stretch' },
  card: {
    flexGrow: 0, flexShrink: 1, borderRadius: 19, borderWidth: 3, borderColor: colors.outline,
    backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10,
  },
  selectedCard: { borderColor: colors.primary, backgroundColor: colors.soft },
  pressed: { opacity: 0.8 },
  pictogram: { width: '100%' },
  label: { fontFamily: font.heading, color: colors.ink, textAlign: 'center' },
  footer: { borderTopWidth: 1, borderColor: colors.line },
  creditButton: {
    alignSelf: 'center', maxWidth: 760, minHeight: 48, paddingVertical: 7, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  footerText: { flexShrink: 1, fontFamily: font.body, fontSize: 14, lineHeight: 19, color: colors.primary },
  credits: { width: '100%', maxWidth: 620, alignSelf: 'center', gap: 14, padding: 20 },
  creditPanel: { padding: 16, gap: 5, borderRadius: 16, backgroundColor: colors.soft },
});
