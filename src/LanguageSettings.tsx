import type { Voice } from 'expo-speech';
import { Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { languageOptions, languages, voiceForLanguage, type Language, type LanguagePreferences } from './languages';
import { colors } from './theme';
import { Action, Heading, shared } from './ui';

type Props = {
  active: Language;
  preferences: LanguagePreferences;
  voices: Voice[] | null;
  busy: boolean;
  saveError: boolean;
  speechError: boolean;
  onChange: (preferences: LanguagePreferences) => void;
  onSelect: (language: Language) => void;
  onTestVoice: (language: Language) => void;
  onClose: () => void;
};

export function LanguageSettings({
  active, preferences, voices, busy, saveError, speechError, onChange, onSelect, onTestVoice, onClose,
}: Props) {
  const { enabled, preferred } = preferences;
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.inline}><Action icon="arrow-left" label="Volver al tablero" disabled={busy} onPress={onClose} /></View>
      <Heading>Idiomas del tablero</Heading>
      <Text style={shared.muted}>El predeterminado se usa al abrir Dilo. El idioma activo cambia las tarjetas, la voz y la búsqueda.</Text>
      {saveError && <Text accessibilityLiveRegion="polite" style={shared.body}>No se guardaron los cambios de idioma. Inténtalo de nuevo.</Text>}
      {speechError && <Text accessibilityLiveRegion="polite" style={shared.body}>No se pudo reproducir la voz. Revisa los ajustes de voz del dispositivo.</Text>}
      {languageOptions.map((id) => {
        const { name } = languages[id];
        const checked = enabled.includes(id);
        const isDefault = preferred === id;
        const isActive = active === id;
        const voiceMissing = voices !== null && !voiceForLanguage(id, voices);
        return (
          <View key={id} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.summary}>
                <Text accessibilityRole="header" style={shared.subheading}>{name}</Text>
                {(isDefault || isActive) && (
                  <Text style={shared.muted}>{[isDefault && 'Predeterminado', isActive && 'Activo'].filter(Boolean).join(' · ')}</Text>
                )}
              </View>
              <Switch accessibilityLabel={`Habilitar ${name}`}
                accessibilityHint={isDefault ? 'Elige otro idioma predeterminado para poder desactivarlo.' : undefined}
                value={checked} disabled={busy || isDefault} trackColor={{ true: colors.primary }}
                onValueChange={(value) => onChange({ preferred, enabled: value ? [...enabled, id] : enabled.filter((item) => item !== id) })} />
            </View>
            {checked && (
              <>
                {voiceMissing && <Text style={shared.muted}>El dispositivo no indicó una voz para este idioma.</Text>}
                <View style={styles.actions}>
                  {!isActive && <Action icon="translate" label="Usar ahora" disabled={busy} onPress={() => onSelect(id)} />}
                  {!isDefault && <Action icon="star-outline" label="Hacer predeterminado" disabled={busy}
                    onPress={() => onChange({ enabled, preferred: id })} />}
                  <Action icon="volume-high" label="Probar voz" disabled={busy} onPress={() => onTestVoice(id)} />
                </View>
              </>
            )}
          </View>
        );
      })}
      <View style={styles.help}>
        <Text accessibilityRole="header" style={shared.subheading}>Instalar voces en el dispositivo</Text>
        <Text style={shared.body}>{Platform.OS === 'ios'
          ? 'En Configuración, abre Accesibilidad y busca Lectura y voz o Contenido leído. En Voces, elige el idioma y descarga una voz disponible.'
          : 'En Ajustes, busca Salida de conversión de texto a voz. Abre los ajustes del motor de voz y elige Instalar datos de voz.'}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 660, alignSelf: 'center', gap: 12, padding: 20 },
  inline: { alignItems: 'flex-start' },
  card: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 48 },
  summary: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  help: { gap: 6, paddingBottom: 6 },
});
