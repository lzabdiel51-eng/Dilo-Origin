import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, type ComponentProps, type ComponentRef, type PropsWithChildren } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { categoryName, categoryPictogram, type ProfileCategory } from './profiles';
import { cardImage } from './library';
import { languages, type Language } from './languages';
import { colors, font } from './theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
const categoryWidth = 106;
const categoryGap = 8;

export function Icon({ name, color = colors.primary, size = 24 }: { name: IconName; color?: string; size?: number }) {
  return <MaterialCommunityIcons name={name} color={color} size={size} accessible={false} />;
}

export function Action({ label, icon, kind = 'secondary', large = false, disabled = false, onPress }: {
  label: string; icon: IconName; kind?: 'secondary' | 'primary' | 'focus' | 'outline'; large?: boolean; disabled?: boolean; onPress: () => void;
}) {
  const foreground = kind === 'secondary' || kind === 'outline' || disabled ? colors.primary : colors.white;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, styles[kind], large && styles.large, disabled && styles.disabled, pressed && styles.pressed]}>
      <Icon name={icon} color={foreground} size={large ? 23 : 20} />
      <Text style={[styles.actionText, large && styles.largeText, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

export function CategoryPicker({ categories, value, language, onSelect, onAdd }: {
  categories: ProfileCategory[];
  value: string;
  language: Language;
  onSelect: (category: string) => void;
  onAdd?: () => void;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const metrics = useRef({ width: 0, x: 0 });
  const selectedIndex = categories.findIndex(({ id }) => id === value);

  useEffect(() => {
    function revealSelection() {
      const { width, x } = metrics.current;
      if (selectedIndex < 0 || !width) return;
      const start = selectedIndex * (categoryWidth + categoryGap);
      const end = start + categoryWidth;
      if (start < x) scroll.current?.scrollTo({ x: start, animated: false });
      if (end > x + width) scroll.current?.scrollTo({ x: Math.max(0, end - width), animated: false });
    }
    const frame = requestAnimationFrame(revealSelection);
    return () => cancelAnimationFrame(frame);
  }, [selectedIndex, categories.length]);

  return (
    <View style={styles.categoryStrip}>
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator
        style={[styles.categoryScroll, { width: categories.length * (categoryWidth + categoryGap) - categoryGap }]}
        onLayout={(event) => { metrics.current.width = event.nativeEvent.layout.width; }}
        onScroll={(event) => { metrics.current.x = event.nativeEvent.contentOffset.x; }} scrollEventThrottle={16}
        contentContainerStyle={styles.categories}>
        {categories.map((category) => {
          const { id } = category;
          const selected = id === value;
          const pictogram = categoryPictogram(category);
          const image = pictogram ? cardImage(pictogram) : undefined;
          return (
            <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected }}
              accessibilityLanguage={languages[language].locale}
              style={({ pressed }) => [styles.categoryTile, selected && styles.categorySelected, pressed && styles.pressed]}
              onPress={() => onSelect(id)}>
              <View style={styles.cover}>
                {image ? <Image source={image} style={styles.coverImage} resizeMode="contain" accessible={false} />
                  : <Icon name="folder-outline" size={36} />}
              </View>
              <Text style={styles.categoryLabel} numberOfLines={2}>{categoryName(category, language)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {onAdd && (
        <Pressable accessibilityRole="button" accessibilityLabel="Agregar categoría" onPress={onAdd}
          style={({ pressed }) => [styles.categoryTile, styles.addCategory, pressed && styles.pressed]}>
          <View style={styles.cover}><Icon name="folder-plus-outline" size={36} /></View>
          <Text style={styles.categoryLabel}>Agregar categoría</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Heading({ children }: PropsWithChildren) {
  return <Text accessibilityRole="header" style={shared.heading}>{children}</Text>;
}

export const shared = StyleSheet.create({
  heading: { fontFamily: font.heading, fontSize: 29, color: colors.ink },
  subheading: { fontFamily: font.heading, fontSize: 21, color: colors.ink },
  body: { fontFamily: font.body, fontSize: 17, lineHeight: 25, color: colors.ink },
  muted: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: colors.muted },
  input: {
    backgroundColor: colors.white, fontFamily: font.body, fontSize: 18, color: colors.ink,
    borderWidth: 1, borderColor: colors.outline, borderRadius: 14, paddingHorizontal: 15, paddingVertical: 12, minHeight: 50,
  },
});

const styles = StyleSheet.create({
  action: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14,
  },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  secondary: { backgroundColor: colors.soft },
  focus: { backgroundColor: colors.focus },
  outline: { backgroundColor: colors.white, borderColor: colors.primary, borderWidth: 1 },
  large: { minHeight: 56, paddingHorizontal: 12 },
  largeText: { fontSize: 18 },
  disabled: { opacity: 0.65, backgroundColor: colors.soft },
  pressed: { opacity: 0.78 },
  actionText: { fontFamily: font.heading, fontSize: 16, flexShrink: 1 },
  categoryStrip: { flexDirection: 'row', gap: 8 },
  categoryScroll: { flexGrow: 0, flexShrink: 1, minWidth: 0 },
  categories: { flexDirection: 'row', gap: categoryGap },
  categoryTile: {
    width: categoryWidth, minHeight: 96, alignItems: 'center', justifyContent: 'center', gap: 3, padding: 5,
    borderWidth: 2, backgroundColor: colors.white, borderColor: colors.outline, borderRadius: 14,
  },
  addCategory: { width: 91, backgroundColor: colors.soft, borderColor: colors.primary },
  cover: { width: 64, height: 55, borderRadius: 9, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  coverImage: { width: 60, height: 53 },
  categoryLabel: { fontFamily: font.heading, fontSize: 14, color: colors.ink, textAlign: 'center' },
  categorySelected: { backgroundColor: colors.soft, borderColor: colors.primary, borderWidth: 2 },
});
