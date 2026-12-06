export const pictogramSizes = {
  small: { label: 'Pequeño', minWidth: 96, height: 100, image: 56, text: 16, maxColumns: 6 },
  medium: { label: 'Mediano', minWidth: 140, height: 132, image: 77, text: 20, maxColumns: 4 },
  large: { label: 'Grande', minWidth: 180, height: 176, image: 110, text: 23, maxColumns: 4 },
} as const;

export type PictogramSize = keyof typeof pictogramSizes;
export const sizes = Object.keys(pictogramSizes) as PictogramSize[];

export function isPictogramSize(value: unknown): value is PictogramSize {
  return typeof value === 'string' && Object.hasOwn(pictogramSizes, value);
}

export function pictogramGrid(size: PictogramSize, availableWidth: number, fontScale: number) {
  const config = pictogramSizes[size];
  const innerWidth = Math.max(0, Math.min(availableWidth, 1000) - 40);
  const minWidth = config.minWidth * Math.max(1, fontScale / 1.15);
  const columns = Math.max(1, Math.min(config.maxColumns, Math.floor((innerWidth + 10) / (minWidth + 10))));
  return { config, columns, cardWidth: (innerWidth - 10 * (columns - 1)) / columns };
}
