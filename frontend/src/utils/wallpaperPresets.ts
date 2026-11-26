export interface WallpaperPreset {
  id: string;
  name: string;
  category: 'wood' | 'fabric' | 'stone' | 'geometric' | 'botanical' | 'concrete';
  description: string;
  thumbnailUrl: string;
  patternUrl: string;
  defaultScale: number;
}

export interface PaintColorPreset {
  id: string;
  name: string;
  hex: string;
  finish: string;
  family: 'warm' | 'cool' | 'neutral' | 'accent';
}

export const DESIGNER_PAINT_PRESETS: PaintColorPreset[] = [
  {
    id: 'alabaster',
    name: 'Warm Alabaster',
    hex: '#F4F0EA',
    finish: 'Eggshell',
    family: 'neutral',
  },
  {
    id: 'scandi_beige',
    name: 'Scandinavian Beige',
    hex: '#E3DAC9',
    finish: 'Matte',
    family: 'warm',
  },
  {
    id: 'sage_serenity',
    name: 'Sage Serenity',
    hex: '#9BAA95',
    finish: 'Matte',
    family: 'neutral',
  },
  {
    id: 'terracotta',
    name: 'Muted Terracotta',
    hex: '#C27D60',
    finish: 'Satin',
    family: 'accent',
  },
  {
    id: 'greige',
    name: 'Parisian Greige',
    hex: '#A8A39D',
    finish: 'Eggshell',
    family: 'neutral',
  },
  {
    id: 'forest_green',
    name: 'Deep Forest',
    hex: '#2C3B2D',
    finish: 'Matte',
    family: 'accent',
  },
  {
    id: 'midnight_navy',
    name: 'Midnight Navy',
    hex: '#232F3E',
    finish: 'Eggshell',
    family: 'accent',
  },
  {
    id: 'warm_charcoal',
    name: 'Warm Charcoal',
    hex: '#3A3A3C',
    finish: 'Matte',
    family: 'accent',
  },
  {
    id: 'blush_crema',
    name: 'Blush Crema',
    hex: '#EED9CE',
    finish: 'Eggshell',
    family: 'warm',
  },
  {
    id: 'ochre_sunset',
    name: 'Sunset Ochre',
    hex: '#D4A373',
    finish: 'Satin',
    family: 'warm',
  },
];

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'japandi_wood_slats',
    name: 'Japandi Wood Slats',
    category: 'wood',
    description: 'Natural vertical fluted acoustic oak slats with dark acoustic backing',
    defaultScale: 140,
    thumbnailUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="%23c29b68"/><line x1="15" y1="0" x2="15" y2="60" stroke="%237c582d" stroke-width="3"/><line x1="35" y1="0" x2="35" y2="60" stroke="%237c582d" stroke-width="3"/><line x1="55" y1="0" x2="55" y2="60" stroke="%237c582d" stroke-width="3"/><rect x="0" y="0" width="13" height="60" fill="%23d6b07c"/><rect x="18" y="0" width="14" height="60" fill="%23b8905b"/><rect x="38" y="0" width="14" height="60" fill="%23d6b07c"/></svg>',
    patternUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="100"><rect width="40" height="100" fill="%23c29b68"/><line x1="20" y1="0" x2="20" y2="100" stroke="%237c582d" stroke-width="3"/><rect x="0" y="0" width="18" height="100" fill="%23d6b07c"/><rect x="20" y="0" width="18" height="100" fill="%23b8905b"/></svg>',
  },
  {
    id: 'belgian_linen',
    name: 'Belgian Natural Linen',
    category: 'fabric',
    description: 'Tactile woven texture in warm oatmeal with subtle slub yarn details',
    defaultScale: 90,
    thumbnailUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="%23dfd8ca"/><path d="M0 20 L60 20 M0 40 L60 40 M20 0 L20 60 M40 0 L40 60" stroke="%23b8ad98" stroke-width="1.5" stroke-dasharray="3,3"/><path d="M0 0 L60 60 M60 0 L0 60" stroke="%23cec5b3" stroke-width="0.8" stroke-dasharray="2,4"/></svg>',
    patternUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><rect width="30" height="30" fill="%23dfd8ca"/><path d="M0 15 L30 15 M15 0 L15 30" stroke="%23b8ad98" stroke-width="1.5" stroke-dasharray="3,3"/><path d="M0 0 L30 30 M30 0 L0 30" stroke="%23cec5b3" stroke-width="0.8" stroke-dasharray="2,4"/></svg>',
  },
  {
    id: 'art_deco_geometric',
    name: 'Subtle Art Deco Chevron',
    category: 'geometric',
    description: 'Refined architectural brass chevron diagonals on muted graphite',
    defaultScale: 150,
    thumbnailUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="%232b2f38"/><path d="M0 30 L30 0 L60 30 L30 60 Z" fill="none" stroke="%23c9a66b" stroke-width="2"/><circle cx="30" cy="30" r="4" fill="%23c9a66b"/></svg>',
    patternUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="%232b2f38"/><path d="M0 30 L30 0 L60 30 L30 60 Z" fill="none" stroke="%23c9a66b" stroke-width="2"/><circle cx="30" cy="30" r="4" fill="%23c9a66b"/></svg>',
  },
  {
    id: 'carrara_marble',
    name: 'Calacatta White Marble',
    category: 'stone',
    description: 'Polished Italian white marble slab with soft grey atmospheric veining',
    defaultScale: 220,
    thumbnailUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="%23f7f7f7"/><path d="M5 10 Q 20 30 35 15 T 55 45" fill="none" stroke="%23c8ccd0" stroke-width="3" opacity="0.6"/><path d="M0 40 Q 25 50 40 35 T 60 55" fill="none" stroke="%23d8dcdf" stroke-width="2" opacity="0.5"/><path d="M15 0 Q 30 20 45 10" fill="none" stroke="%23b0b5ba" stroke-width="1.5" opacity="0.4"/></svg>',
    patternUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="%23f7f7f7"/><path d="M10 20 Q 40 60 70 30 T 110 90" fill="none" stroke="%23c8ccd0" stroke-width="3" opacity="0.6"/><path d="M0 80 Q 50 100 80 70 T 120 110" fill="none" stroke="%23d8dcdf" stroke-width="2" opacity="0.5"/><path d="M30 0 Q 60 40 90 20" fill="none" stroke="%23b0b5ba" stroke-width="1.5" opacity="0.4"/></svg>',
  },
  {
    id: 'botanical_eucalyptus',
    name: 'Minimalist Botanical',
    category: 'botanical',
    description: 'Serene organic eucalyptus branches and soft olive leaf silhouettes',
    defaultScale: 160,
    thumbnailUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="%23e8ece6"/><path d="M15 50 Q 15 30 30 15 Q 45 30 45 50" fill="none" stroke="%237b8f74" stroke-width="2"/><ellipse cx="22" cy="25" rx="6" ry="3" fill="%238fa288" transform="rotate(-30 22 25)"/><ellipse cx="38" cy="25" rx="6" ry="3" fill="%238fa288" transform="rotate(30 38 25)"/></svg>',
    patternUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="%23e8ece6"/><path d="M20 70 Q 20 40 40 20 Q 60 40 60 70" fill="none" stroke="%237b8f74" stroke-width="2"/><ellipse cx="30" cy="35" rx="8" ry="4" fill="%238fa288" transform="rotate(-30 30 35)"/><ellipse cx="50" cy="35" rx="8" ry="4" fill="%238fa288" transform="rotate(30 50 35)"/><ellipse cx="40" cy="20" rx="6" ry="3" fill="%236e8267"/></svg>',
  },
  {
    id: 'industrial_stucco',
    name: 'Micro-Cement Stucco',
    category: 'concrete',
    description: 'Industrial warm grey Venetian plaster with subtle hand-troweled depth',
    defaultScale: 120,
    thumbnailUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="%23b0aba4"/><circle cx="15" cy="20" r="10" fill="%239c968e" opacity="0.4"/><circle cx="45" cy="40" r="14" fill="%23c7c2bb" opacity="0.5"/><circle cx="30" cy="48" r="8" fill="%238c867e" opacity="0.3"/></svg>',
    patternUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><rect width="50" height="50" fill="%23b0aba4"/><circle cx="12" cy="18" r="8" fill="%239c968e" opacity="0.4"/><circle cx="38" cy="35" r="12" fill="%23c7c2bb" opacity="0.5"/><circle cx="25" cy="40" r="6" fill="%238c867e" opacity="0.3"/><circle cx="42" cy="10" r="7" fill="%239c968e" opacity="0.3"/></svg>',
  },
];
