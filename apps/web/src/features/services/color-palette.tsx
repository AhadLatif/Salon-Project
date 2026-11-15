export interface PaletteColor {
  id: string;
  label: string;
  bgClass: string;
  borderClass: string;
}

export const PALETTE_COLORS: PaletteColor[] = [
  {
    id: 'service-1',
    label: 'Rose Red',
    bgClass: 'bg-service-1',
    borderClass: 'border-l-service-1',
  },
  {
    id: 'service-2',
    label: 'Sunset Orange',
    bgClass: 'bg-service-2',
    borderClass: 'border-l-service-2',
  },
  {
    id: 'service-3',
    label: 'Warm Amber',
    bgClass: 'bg-service-3',
    borderClass: 'border-l-service-3',
  },
  {
    id: 'service-4',
    label: 'Emerald Green',
    bgClass: 'bg-service-4',
    borderClass: 'border-l-service-4',
  },
  {
    id: 'service-5',
    label: 'Cyan Ocean',
    bgClass: 'bg-service-5',
    borderClass: 'border-l-service-5',
  },
  {
    id: 'service-6',
    label: 'Royal Blue',
    bgClass: 'bg-service-6',
    borderClass: 'border-l-service-6',
  },
  {
    id: 'service-7',
    label: 'Purple Orchid',
    bgClass: 'bg-service-7',
    borderClass: 'border-l-service-7',
  },
  {
    id: 'service-8',
    label: 'Pink Blush',
    bgClass: 'bg-service-8',
    borderClass: 'border-l-service-8',
  },
  {
    id: 'service-9',
    label: 'Slate Charcoal',
    bgClass: 'bg-service-9',
    borderClass: 'border-l-service-9',
  },
];

export function getServicePalette(colorValue?: string | null): PaletteColor {
  if (!colorValue) return PALETTE_COLORS[1]; // default Sunset Orange
  if (colorValue.startsWith('service-')) {
    const found = PALETTE_COLORS.find((p) => p.id === colorValue);
    if (found) return found;
  }
  // Stable fallback for legacy arbitrary strings (e.g. legacy DB hexes)
  let hash = 0;
  for (let i = 0; i < colorValue.length; i++) {
    hash = (hash << 5) - hash + colorValue.charCodeAt(i);
    hash |= 0;
  }
  const idx = Math.abs(hash) % PALETTE_COLORS.length;
  return PALETTE_COLORS[idx] ?? PALETTE_COLORS[1];
}

export function ColorDot({ color, className = '' }: { color?: string | null; className?: string }) {
  const palette = getServicePalette(color);
  return <span className={`inline-block rounded-full shrink-0 ${palette.bgClass} ${className}`} />;
}
