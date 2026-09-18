export interface ColorPreset {
  name: string;
  hex: string;
}

export const POPULAR_COLORS: ColorPreset[] = [
  { name: 'Black', hex: '#111827' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Heather Gray', hex: '#6B7280' },
  { name: 'Charcoal', hex: '#374151' },
  { name: 'Navy Blue', hex: '#1E3A8A' },
  { name: 'Royal Blue', hex: '#2563EB' },
  { name: 'Crimson Red', hex: '#DC2626' },
  { name: 'Burgundy', hex: '#831843' },
  { name: 'Olive Green', hex: '#3F6212' },
  { name: 'Army Green', hex: '#4D5D53' },
  { name: 'Desert Sand', hex: '#D4B996' },
  { name: 'Burnt Orange', hex: '#EA580C' },
  { name: 'Forest Green', hex: '#14532D' },
  { name: 'Slate Blue', hex: '#475569' }
];

export function getColorHex(colorName: string): string {
  if (!colorName) return '#111827';
  
  // Exact match from presets
  const exact = POPULAR_COLORS.find(c => c.name.toLowerCase() === colorName.toLowerCase().trim());
  if (exact) return exact.hex;

  // If user provided a raw hex code or rgb
  if (colorName.startsWith('#') || colorName.startsWith('rgb')) {
    return colorName;
  }

  const clean = colorName.toLowerCase();
  if (clean.includes('black') || clean.includes('noir') || clean.includes('stealth') || clean.includes('onyx')) return '#111827';
  if (clean.includes('white') || clean.includes('snow') || clean.includes('ivory')) return '#FFFFFF';
  if (clean.includes('charcoal') || clean.includes('graphite')) return '#374151';
  if (clean.includes('gray') || clean.includes('grey') || clean.includes('silver')) return '#6B7280';
  if (clean.includes('navy')) return '#1E3A8A';
  if (clean.includes('royal')) return '#2563EB';
  if (clean.includes('blue') || clean.includes('cyan') || clean.includes('sky')) return '#3B82F6';
  if (clean.includes('burgundy') || clean.includes('maroon') || clean.includes('wine')) return '#831843';
  if (clean.includes('red') || clean.includes('crimson') || clean.includes('scarlet')) return '#DC2626';
  if (clean.includes('olive')) return '#3F6212';
  if (clean.includes('army') || clean.includes('sage') || clean.includes('khaki')) return '#4D5D53';
  if (clean.includes('green') || clean.includes('emerald')) return '#16A34A';
  if (clean.includes('sand') || clean.includes('beige') || clean.includes('tan') || clean.includes('cream')) return '#D4B996';
  if (clean.includes('orange') || clean.includes('amber')) return '#EA580C';
  if (clean.includes('yellow') || clean.includes('gold')) return '#EAB308';
  if (clean.includes('purple') || clean.includes('violet')) return '#7E22CE';
  if (clean.includes('pink') || clean.includes('rose')) return '#EC4899';
  if (clean.includes('brown') || clean.includes('mocha') || clean.includes('chocolate')) return '#78350F';

  return '#4B5563';
}

export function isLightColor(hexColor: string): boolean {
  if (!hexColor || hexColor === '#FFFFFF' || hexColor.toLowerCase() === '#fff') return true;
  // Simple brightness check
  const hex = hexColor.replace('#', '');
  if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness > 180;
  }
  return false;
}
