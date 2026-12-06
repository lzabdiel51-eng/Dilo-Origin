import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import type { BoardCard } from './board';
import { languages, type Language } from './languages';
import type { PictogramSize } from './pictogramSize';
import { colors, font } from './theme';
import { Action, Icon, shared } from './ui';

export const MAX_PHRASE_PICTOGRAMS = 10;

type Props = {
  size: PictogramSize;
  enabled: boolean;
  items: BoardCard[];
  selectedIndex: number;
  word: BoardCard | null;
  language: Language;
  onToggle: (enabled: boolean) => void;
  onSelect: (index: number, card: BoardCard) => void;
  onRemove: () => void;
  onPlayWord: () => void;
  onPlayPhrase: () => void;
};

const slotsBySize = {
  small: { width: 76, height: 88, image: 48 },
  medium: { width: 88, height: 100, image: 60 },
  large: { width: 104, height: 118, image: 74 },
};

export function PhraseBar({
  size, enabled, items, selectedIndex, word, language, onToggle, onSelect, onRemove, onPlayWord, onPlayPhrase,
}: Props) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const previousCount = useRef(items.length);
  const [viewport, setViewport] = useState(0);
  const [width, setWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const selected = items[selectedIndex];
  const slot = slotsBySize[size];
  const dimensions = { width: slot.width, minHeight: slot.height };
  const overflow = Math.max(0, width - viewport);
  const thumb = width > 0 ? Math.min(viewport, Math.max(18, viewport * viewport / width)) : 0;
  const position = overflow > 0 ? Math.min(1, Math.max(0, offset / overflow)) : 0;

  useEffect(() => {
    if (!enabled || items.length !== MAX_PHRASE_PICTOGRAMS) return;
    const frame = requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: false }));
    return () => cancelAnimationFrame(frame);
  }, [enabled, items.length]);

  function scrollTo(horizontal: number) {
    scroll.current?.scrollTo({ x: Math.min(overflow, Math.max(0, horizontal)), animated: false });
  }

  return (
    <View style={styles.panel}>
      {enabled && <View style={styles.header}>
        <Text accessibilityRole="header" style={shared.subheading}>Mi frase</Text>
        <Action label="Quitar" icon="backspace-outline" kind="outline" disabled={!selected} onPress={onRemove} />
      </View>}
      <View style={styles.strip}>
        {enabled ? (
          <View style={styles.slots}>
            <ScrollView horizontal ref={scroll} showsHorizontalScrollIndicator={false}
              onLayout={(event) => setViewport(event.nativeEvent.layout.width)}
              onScroll={(event) => setOffset(event.nativeEvent.contentOffset.x)} scrollEventThrottle={16}
              onContentSizeChange={(size) => {
                setWidth(size);
                if (items.length > previousCount.current) scroll.current?.scrollToEnd({ animated: false });
                previousCount.current = items.length;
              }}
              contentContainerStyle={styles.slotContents}>
              {items.map((card, index) => (
                <Pressable key={index} accessibilityRole="button" accessibilityLabel={card.label}
                  accessibilityHint="Escucha la palabra y selecciona el pictograma"
                  accessibilityLanguage={languages[language].locale} accessibilityState={{ selected: index === selectedIndex }}
                  onPress={() => onSelect(index, card)}
                  style={[styles.slot, dimensions, index === selectedIndex && styles.selected]}>
                  <Image style={{ width: slot.image, height: slot.image }} source={card.image} resizeMode="contain" accessible={false} />
                  <Text style={styles.slotLabel} numberOfLines={2}>{card.label}</Text>
                </Pressable>
              ))}
              {items.length < MAX_PHRASE_PICTOGRAMS && (
                <View style={[styles.slot, dimensions, styles.emptySlot]} accessible={false}><Icon name="plus" size={20} /></View>
              )}
            </ScrollView>
            {viewport > 0 && overflow > 1 &&
              <Pressable accessibilityRole="adjustable" accessibilityLabel="Desplazar la frase"
                accessibilityValue={{ min: 0, max: 100, now: Math.round(position * 100) }}
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={(event) => {
                  scrollTo(offset + (event.nativeEvent.actionName === 'increment' ? viewport : -viewport));
                }}
                hitSlop={5} style={styles.trackTouch}
                onPress={(event) => scrollTo((event.nativeEvent.locationX / viewport) * overflow)}>
                <View style={styles.track} pointerEvents="none">
                  <View style={[styles.thumb, { width: thumb, left: position * (viewport - thumb) }]} />
                </View>
              </Pressable>}
          </View>
        ) : (
          <View style={styles.word}>
            {word
              ? <Image style={styles.wordImage} source={word.image} resizeMode="contain" accessible={false} />
              : <Icon name="volume-high" size={25} />}
            <Text style={[shared.subheading, styles.wordLabel]}
              accessibilityLanguage={word ? languages[language].locale : undefined}>{word?.label ?? 'Elige un pictograma'}</Text>
          </View>
        )}
        <View style={[styles.toggle, enabled && styles.phraseControls]}>
          <Switch accessibilityLabel="Modo Frases" accessibilityHint="Desactiva para escuchar una palabra al tocarla"
            trackColor={{ true: colors.primary }} value={enabled} onValueChange={onToggle} />
          <Text style={styles.toggleLabel}>{enabled ? 'Frases' : 'Palabra'}</Text>
          {enabled && <View style={styles.playPhrase}>
            <Action label="Decir frase" icon="play" kind="focus" large disabled={!items.length} onPress={onPlayPhrase} />
          </View>}
        </View>
      </View>
      {!enabled && word && <View style={styles.actions}>
        <Action label="Repetir" icon="volume-high" kind="focus" onPress={onPlayWord} />
      </View>}
      {enabled && items.length === MAX_PHRASE_PICTOGRAMS &&
        <Text style={shared.muted} accessibilityLiveRegion="polite">10 de 10 pictogramas. Quita uno para añadir otro.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.soft, borderRadius: 18, gap: 9, padding: 12 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  slots: { flex: 1, minWidth: 0, gap: 5 },
  slotContents: { gap: 7, padding: 2 },
  slot: {
    padding: 4, gap: 2, borderWidth: 1, borderColor: colors.outline,
    borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center',
  },
  selected: { borderWidth: 3, borderColor: colors.primary },
  emptySlot: { backgroundColor: 'transparent', borderColor: colors.primary, borderStyle: 'dashed' },
  slotLabel: { fontFamily: font.heading, color: colors.ink, fontSize: 14, textAlign: 'center' },
  track: { height: 4, backgroundColor: colors.white, borderRadius: 3 },
  trackTouch: { minHeight: 12, justifyContent: 'center' },
  thumb: { position: 'absolute', height: 4, backgroundColor: colors.primary, borderRadius: 3 },
  toggle: { borderLeftWidth: 1, borderLeftColor: colors.outline, paddingLeft: 8, alignItems: 'center', gap: 2 },
  phraseControls: { width: '48%', maxWidth: 158 },
  playPhrase: { alignSelf: 'stretch', marginTop: 6 },
  toggleLabel: { fontFamily: font.heading, color: colors.primary, fontSize: 14 },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  word: { flexDirection: 'row', gap: 7, alignItems: 'center', flex: 1 },
  wordLabel: { flexShrink: 1 },
  wordImage: { width: 40, height: 40, backgroundColor: colors.white, borderRadius: 9 },
});
