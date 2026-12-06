import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { arasaac } from './arasaac';
import { BoardSheet } from './BoardSheet';
import {
  catalogPromptSeen, clearCatalogDownload, downloadCatalog, hasDownloadedCatalogFiles, installedCatalogs, pendingCatalogDownload,
  rememberCatalogPrompt, saveCatalogDownload, type CatalogProgress, type CatalogSelection,
} from './catalogDownload';
import { removeLocalCatalog, type CatalogScope } from './catalogStorage';
import { languageOptions, languages, type Language } from './languages';
import { colors, font } from './theme';
import { Action, Heading, Icon, shared } from './ui';

const scopeLabels = { essential: 'Vocabulario esencial', complete: 'Catálogo completo' };

export function useCatalogSettings(ready: boolean) {
  const [open, setOpen] = useState(false);
  const [firstOpen, setFirstOpen] = useState(false);
  const [pending, setPending] = useState<CatalogSelection | null>(null);
  const [installed, setInstalled] = useState<Partial<Record<Language, CatalogScope>>>({});
  const [progress, setProgress] = useState<CatalogProgress | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const running = useRef<AbortController | null>(null);
  const changing = useRef(false);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    void catalogPromptSeen().then(async (seen) => {
      if (!active || seen) return;
      const [saved, packages] = await Promise.all([pendingCatalogDownload(), installedCatalogs()]);
      if (!active) return;
      setInstalled(packages);
      setPending(saved);
      setFirstOpen(true);
      setOpen(true);
    }).catch(() => {
      if (active) setNotice('No se pudo leer el estado del catálogo.');
    });
    return () => { active = false; };
  }, [ready]);

  async function show() {
    if (!running.current && !changing.current) {
      try {
        const [saved, packages] = await Promise.all([pendingCatalogDownload(), installedCatalogs()]);
        setPending(saved);
        setInstalled(packages);
      } catch {
        setNotice('No se pudo leer el estado del catálogo.');
      }
    }
    setOpen(true);
  }

  async function close() {
    try {
      if (firstOpen) await rememberCatalogPrompt();
      setFirstOpen(false);
      setOpen(false);
      return true;
    } catch {
      setNotice('No se pudo guardar la elección. Inténtalo de nuevo.');
      return false;
    }
  }

  async function start(selection: CatalogSelection) {
    if (running.current || changing.current) return;
    const request = new AbortController();
    running.current = request;
    setBusy(true);
    setNotice('');
    setProgress(null);
    try {
      await saveCatalogDownload(selection);
      setPending(selection);
      await rememberCatalogPrompt();
      setFirstOpen(false);
      await downloadCatalog(selection, request.signal, setProgress);
      if (request.signal.aborted) {
        setNotice('Descarga en pausa. Puedes continuar cuando quieras.');
      } else {
        await clearCatalogDownload();
        setPending(null);
        setNotice('El catálogo seleccionado ya está disponible sin conexión.');
      }
    } catch (error) {
      setNotice(request.signal.aborted ? 'Descarga en pausa. Puedes continuar cuando quieras.'
        : error instanceof Error && (error.message.startsWith('Falta espacio') || error.message.includes('almacenamiento'))
          ? error.message
          : 'La descarga se interrumpió. Revisa la conexión y el espacio disponible. Puedes retomarla.');
    } finally {
      try {
        setInstalled(await installedCatalogs());
      } finally {
        running.current = null;
        setBusy(false);
      }
    }
  }

  async function remove() {
    if (running.current || changing.current) return;
    changing.current = true;
    setBusy(true);
    try {
      removeLocalCatalog();
      setInstalled({});
      await clearCatalogDownload();
      setPending(null);
      setProgress(null);
      setNotice('Se eliminaron las descargas del catálogo.');
    } catch {
      setNotice('No se pudieron eliminar las descargas. Inténtalo de nuevo.');
    } finally {
      changing.current = false;
      setBusy(false);
    }
  }

  return {
    open, firstOpen, pending, installed, progress, busy, notice, close, start, remove, show,
    downloading: running.current !== null,
    pause: () => running.current?.abort(),
  };
}

type CatalogSettingsState = ReturnType<typeof useCatalogSettings>;

export function CatalogSettings({ state, language, onLanguages }: { state: CatalogSettingsState; language: Language; onLanguages: () => void }) {
  const { firstOpen, pending, installed, progress, busy, downloading, notice, close, start, pause, remove } = state;
  const [scope, setScope] = useState<CatalogScope>(pending?.scope ?? 'essential');
  const [selected, setSelected] = useState<Language[]>(pending?.languages ?? [language]);
  const currentSelection = { scope, languages: selected };
  const needsDownload = selected.some((item) => !installed[item] || scope === 'complete' && installed[item] !== 'complete');
  const hasDownloads = !!pending || Object.keys(installed).length > 0 || hasDownloadedCatalogFiles();
  const resumingSelection = pending?.scope === scope && pending.languages.length === selected.length &&
    pending.languages.every((item) => selected.includes(item));

  return (
    <BoardSheet onClose={() => void close()}>
      <ScrollView contentContainerStyle={styles.content}>
        <Heading>Catálogo sin conexión</Heading>
        <Text style={shared.body}>{firstOpen
          ? '¿Quieres descargar pictogramas para buscarlos y añadirlos al tablero sin internet? Ya puedes usar el tablero básico.'
          : 'Elige qué pictogramas de ARASAAC quieres guardar en este dispositivo.'}</Text>

        <Text accessibilityRole="header" style={shared.subheading}>Tamaño del paquete</Text>
        <View accessibilityRole="radiogroup" style={styles.options}>
          <Option label={scopeLabels.essential} hint="Alrededor de 20–30 MB" selected={scope === 'essential'}
            role="radio" disabled={busy} onPress={() => setScope('essential')} />
          <Option label={scopeLabels.complete} hint="Alrededor de 330 MB" selected={scope === 'complete'}
            role="radio" disabled={busy} onPress={() => setScope('complete')} />
        </View>

        <Text accessibilityRole="header" style={shared.subheading}>Idiomas de búsqueda</Text>
        <View style={styles.options}>
          {languageOptions.map((item) => (
            <Option key={item} label={languages[item].name} selected={selected.includes(item)}
              hint={installed[item] ? `${scopeLabels[installed[item]]} disponible` : undefined}
              role="checkbox" disabled={busy} onPress={() => setSelected((current) => current.includes(item)
                ? current.filter((value) => value !== item) : [...current, item])} />
          ))}
        </View>
        <Text style={shared.muted}>Las imágenes de 500 px se comparten entre idiomas.</Text>

        {busy && <View style={styles.progress} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={shared.body}>{!downloading ? 'Eliminando descargas…'
            : progress ? `${progress.done} de ${progress.total} pictogramas` : 'Preparando el catálogo…'}</Text>
        </View>}
        {notice ? <Text style={shared.body} accessibilityLiveRegion="polite">{notice}</Text> : null}
        <View style={styles.actions}>
          {downloading && <Action label="Pausar descarga" icon="pause" onPress={pause} />}
          {!busy && (
            <>
              {!!pending && <Action label="Continuar descarga" icon="download-outline" kind="primary" onPress={() => void start(pending)} />}
              {!resumingSelection && <Action label={pending ? 'Descargar esta selección' : 'Descargar catálogo'} icon="download-outline"
                kind={pending ? 'outline' : 'primary'} disabled={!needsDownload} onPress={() => void start(currentSelection)} />}
            </>
          )}
          <Action label={firstOpen ? 'Ahora no' : 'Cerrar'} icon="close" onPress={() => void close()} />
        </View>
        {hasDownloads && !busy && <View style={styles.actions}>
          <Action label="Idiomas del tablero" icon="translate" onPress={() => void close().then((closed) => {
            if (closed) onLanguages();
          })} />
          <Action label="Eliminar descargas" icon="trash-can-outline" onPress={() => Alert.alert('Eliminar descargas',
            'Se liberará espacio del catálogo. Los pictogramas que agregaste al tablero seguirán disponibles.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Eliminar', style: 'destructive', onPress: () => void remove() },
            ])} />
        </View>}
        <Text style={shared.muted}>{arasaac.credit}</Text>
      </ScrollView>
    </BoardSheet>
  );
}

function Option({ label, hint, selected, role, disabled, onPress }: {
  label: string; hint?: string; selected: boolean; role: 'checkbox' | 'radio'; disabled: boolean; onPress: () => void;
}) {
  const icon = role === 'radio'
    ? selected ? 'radiobox-marked' : 'radiobox-blank'
    : selected ? 'checkbox-marked' : 'checkbox-blank-outline';
  return (
    <Pressable accessibilityRole={role} accessibilityState={{ checked: selected, disabled }} disabled={disabled}
      onPress={onPress} style={[styles.option, selected && styles.selected, disabled && styles.disabled]}>
      <Icon name={icon} size={22} />
      <View style={styles.optionText}>
        <Text style={styles.label}>{label}</Text>
        {hint && <Text style={shared.muted}>{hint}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', gap: 12, padding: 20 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, padding: 9, borderRadius: 12, borderWidth: 2, borderColor: colors.outline },
  optionText: { flexShrink: 1 },
  selected: { backgroundColor: colors.soft, borderColor: colors.primary },
  disabled: { opacity: 0.7 },
  label: { color: colors.ink, fontFamily: font.heading, fontSize: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
