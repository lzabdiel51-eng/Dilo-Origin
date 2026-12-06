import type { ImageSourcePropType } from 'react-native';
import type { Language } from './languages';

export const categories = [
  { id: 'comunicar', labels: { es: 'Comunicar', en: 'Communication', fr: 'Communiquer', pt: 'Comunicar' }, icon: 'message-text-outline' },
  { id: 'comida', labels: { es: 'Comida y bebida', en: 'Food and drink', fr: 'Boire et manger', pt: 'Comida e bebida' }, icon: 'food-apple-outline' },
  { id: 'rutinas', labels: { es: 'Rutinas', en: 'Routines', fr: 'Routines', pt: 'Rotinas' }, icon: 'home-outline' },
  { id: 'sentimientos', labels: { es: 'Cómo me siento', en: 'How I feel', fr: 'Mes émotions', pt: 'Como me sinto' }, icon: 'emoticon-outline' },
] as const;

export type Category = typeof categories[number]['id'];
export type BoardCard = { id: number; label: string; image: ImageSourcePropType };

export function isCategory(value: unknown): value is Category {
  return categories.some(({ id }) => id === value);
}

type StarterCard = Omit<BoardCard, 'label'> & { labels: Record<Language, string> };

export const starterBoard: Record<Category, StarterCard[]> = {
  comunicar: [
    { id: 2617, labels: { es: 'yo', en: 'I', fr: 'moi', pt: 'eu' }, image: require('../assets/pictograms/2617.png') },
    { id: 5584, labels: { es: 'sí', en: 'yes', fr: 'oui', pt: 'sim' }, image: require('../assets/pictograms/5584.png') },
    { id: 5526, labels: { es: 'no', en: 'no', fr: 'non', pt: 'não' }, image: require('../assets/pictograms/5526.png') },
    { id: 12252, labels: { es: 'ayuda', en: 'help', fr: 'aide', pt: 'ajuda' }, image: require('../assets/pictograms/12252.png') },
    { id: 5508, labels: { es: 'más', en: 'more', fr: 'encore', pt: 'mais' }, image: require('../assets/pictograms/5508.png') },
    { id: 6009, labels: { es: 'hola', en: 'hello', fr: 'bonjour', pt: 'olá' }, image: require('../assets/pictograms/6009.png') },
  ],
  comida: [
    { id: 2248, labels: { es: 'agua', en: 'water', fr: 'eau', pt: 'água' }, image: require('../assets/pictograms/2248.png') },
    { id: 2349, labels: { es: 'comer', en: 'eat', fr: 'manger', pt: 'comer' }, image: require('../assets/pictograms/2349.png') },
    { id: 2276, labels: { es: 'beber', en: 'drink', fr: 'boire', pt: 'beber' }, image: require('../assets/pictograms/2276.png') },
    { id: 2494, labels: { es: 'pan', en: 'bread', fr: 'pain', pt: 'pão' }, image: require('../assets/pictograms/2494.png') },
    { id: 2445, labels: { es: 'leche', en: 'milk', fr: 'lait', pt: 'leite' }, image: require('../assets/pictograms/2445.png') },
    { id: 13645, labels: { es: 'manzana', en: 'apple', fr: 'pomme', pt: 'maçã' }, image: require('../assets/pictograms/13645.png') },
  ],
  rutinas: [
    { id: 6929, labels: { es: 'baño', en: 'bathroom', fr: 'toilettes', pt: 'banheiro' }, image: require('../assets/pictograms/6929.png') },
    { id: 8975, labels: { es: 'lavarse las manos', en: 'wash my hands', fr: 'se laver les mains', pt: 'lavar as mãos' }, image: require('../assets/pictograms/8975.png') },
    { id: 2369, labels: { es: 'dormir', en: 'sleep', fr: 'dormir', pt: 'dormir' }, image: require('../assets/pictograms/2369.png') },
    { id: 2439, labels: { es: 'jugar', en: 'play', fr: 'jouer', pt: 'brincar' }, image: require('../assets/pictograms/2439.png') },
    { id: 2317, labels: { es: 'casa', en: 'home', fr: 'maison', pt: 'casa' }, image: require('../assets/pictograms/2317.png') },
    { id: 8109, labels: { es: 'esperar', en: 'wait', fr: 'attendre', pt: 'esperar' }, image: require('../assets/pictograms/8109.png') },
  ],
  sentimientos: [
    { id: 9907, labels: { es: 'feliz', en: 'happy', fr: 'content', pt: 'feliz' }, image: require('../assets/pictograms/9907.png') },
    { id: 2606, labels: { es: 'triste', en: 'sad', fr: 'triste', pt: 'triste' }, image: require('../assets/pictograms/2606.png') },
    { id: 2374, labels: { es: 'enfadado', en: 'angry', fr: 'en colère', pt: 'bravo' }, image: require('../assets/pictograms/2374.png') },
    { id: 10261, labels: { es: 'miedo', en: 'scared', fr: 'peur', pt: 'medo' }, image: require('../assets/pictograms/10261.png') },
    { id: 2314, labels: { es: 'cansado', en: 'tired', fr: 'fatigué', pt: 'cansado' }, image: require('../assets/pictograms/2314.png') },
    { id: 2367, labels: { es: 'dolor', en: 'pain', fr: 'douleur', pt: 'dor' }, image: require('../assets/pictograms/2367.png') },
  ],
};
