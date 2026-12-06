export const skinTones = {
  white: { label: 'Piel clara', hex: '#F5E5DE' },
  assian: { label: 'Piel beige', hex: '#F4ECAD' },
  mulatto: { label: 'Piel media', hex: '#E3AB72' },
  aztec: { label: 'Piel cobriza', hex: '#CF9D7C' },
  black: { label: 'Piel oscura', hex: '#A65C17' },
};

export const hairColors = {
  blonde: { label: 'Rubio', hex: '#FDD700' },
  brown: { label: 'Castaño', hex: '#A65E26' },
  darkBrown: { label: 'Castaño oscuro', hex: '#6A2703' },
  gray: { label: 'Gris claro', hex: '#EFEFEF' },
  darkGray: { label: 'Gris oscuro', hex: '#AAABAB' },
  red: { label: 'Pelirrojo', hex: '#ED4120' },
  black: { label: 'Negro', hex: '#020100' },
};

export type PictogramColors = { skin?: keyof typeof skinTones; hair?: keyof typeof hairColors };

export function pictogramFileKey({ id, skin, hair }: { id: number } & PictogramColors) {
  return skin || hair ? `${id}-${skin ?? 'original'}-${hair ?? 'original'}` : String(id);
}

export function isSkinTone(value: unknown): value is keyof typeof skinTones {
  return typeof value === 'string' && Object.hasOwn(skinTones, value);
}

export function isHairColor(value: unknown): value is keyof typeof hairColors {
  return typeof value === 'string' && Object.hasOwn(hairColors, value);
}
