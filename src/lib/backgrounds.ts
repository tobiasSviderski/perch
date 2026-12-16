// Built-in desktop backgrounds. The SVG files live in public/backgrounds/<category>/.
// `dark` marks images where light text reads better on top.

export type Background = { id: string; name: string; path: string; dark: boolean };
export type BackgroundCategory = { id: string; name: string; images: Background[] };

export const backgroundCategories: BackgroundCategory[] = [
  {
    id: 'soft-light',
    name: 'Soft Light',
    images: [
      { id: 'dawn', name: 'Dawn', path: '/backgrounds/soft-light/dawn.svg', dark: false },
      { id: 'sea-glass', name: 'Sea Glass', path: '/backgrounds/soft-light/sea-glass.svg', dark: false },
      { id: 'sage', name: 'Sage', path: '/backgrounds/soft-light/sage.svg', dark: false },
      { id: 'peach', name: 'Peach', path: '/backgrounds/soft-light/peach.svg', dark: false },
      { id: 'deep-water', name: 'Deep Water', path: '/backgrounds/soft-light/deep-water.svg', dark: true },
      { id: 'aurora', name: 'Aurora', path: '/backgrounds/soft-light/aurora.svg', dark: true },
    ],
  },
  {
    id: 'hills',
    name: 'Hills',
    images: [
      { id: 'morning-hills', name: 'Morning Hills', path: '/backgrounds/hills/morning-hills.svg', dark: false },
      { id: 'green-valley', name: 'Green Valley', path: '/backgrounds/hills/green-valley.svg', dark: false },
      { id: 'misty-blue', name: 'Misty Blue', path: '/backgrounds/hills/misty-blue.svg', dark: false },
      { id: 'desert', name: 'Desert', path: '/backgrounds/hills/desert.svg', dark: false },
      { id: 'dusk-ridge', name: 'Dusk Ridge', path: '/backgrounds/hills/dusk-ridge.svg', dark: true },
      { id: 'night-hills', name: 'Night Hills', path: '/backgrounds/hills/night-hills.svg', dark: true },
    ],
  },
  {
    id: 'night-sky',
    name: 'Night Sky',
    images: [
      { id: 'starfield', name: 'Starfield', path: '/backgrounds/night-sky/starfield.svg', dark: true },
      { id: 'crescent', name: 'Crescent', path: '/backgrounds/night-sky/crescent.svg', dark: true },
      { id: 'constellation', name: 'Constellation', path: '/backgrounds/night-sky/constellation.svg', dark: true },
      { id: 'quiet-horizon', name: 'Quiet Horizon', path: '/backgrounds/night-sky/quiet-horizon.svg', dark: true },
      { id: 'violet-night', name: 'Violet Night', path: '/backgrounds/night-sky/violet-night.svg', dark: true },
      { id: 'deep-teal', name: 'Deep Teal', path: '/backgrounds/night-sky/deep-teal.svg', dark: true },
    ],
  },
  {
    id: 'waves',
    name: 'Waves',
    images: [
      { id: 'contour-sand', name: 'Contour Sand', path: '/backgrounds/waves/contour-sand.svg', dark: false },
      { id: 'contour-sea', name: 'Contour Sea', path: '/backgrounds/waves/contour-sea.svg', dark: false },
      { id: 'contour-night', name: 'Contour Night', path: '/backgrounds/waves/contour-night.svg', dark: true },
      { id: 'tide', name: 'Tide', path: '/backgrounds/waves/tide.svg', dark: false },
      { id: 'lavender-tide', name: 'Lavender Tide', path: '/backgrounds/waves/lavender-tide.svg', dark: false },
      { id: 'night-tide', name: 'Night Tide', path: '/backgrounds/waves/night-tide.svg', dark: true },
    ],
  },
  {
    id: 'dots',
    name: 'Dots',
    images: [
      { id: 'paper-grid', name: 'Paper Grid', path: '/backgrounds/dots/paper-grid.svg', dark: false },
      { id: 'teal-grid', name: 'Teal Grid', path: '/backgrounds/dots/teal-grid.svg', dark: false },
      { id: 'halftone-sun', name: 'Halftone Sun', path: '/backgrounds/dots/halftone-sun.svg', dark: false },
      { id: 'confetti', name: 'Confetti', path: '/backgrounds/dots/confetti.svg', dark: false },
      { id: 'blueprint', name: 'Blueprint', path: '/backgrounds/dots/blueprint.svg', dark: true },
      { id: 'night-dots', name: 'Night Dots', path: '/backgrounds/dots/night-dots.svg', dark: true },
    ],
  },
  {
    id: 'shapes',
    name: 'Shapes',
    images: [
      { id: 'rings', name: 'Rings', path: '/backgrounds/shapes/rings.svg', dark: false },
      { id: 'two-moons', name: 'Two Moons', path: '/backgrounds/shapes/two-moons.svg', dark: false },
      { id: 'leaf', name: 'Leaf', path: '/backgrounds/shapes/leaf.svg', dark: false },
      { id: 'peaks', name: 'Peaks', path: '/backgrounds/shapes/peaks.svg', dark: false },
      { id: 'moon', name: 'Moon', path: '/backgrounds/shapes/moon.svg', dark: true },
      { id: 'tiles', name: 'Tiles', path: '/backgrounds/shapes/tiles.svg', dark: true },
    ],
  },
];

export function findBackground(categoryId: string, imageId: string): Background | undefined {
  return backgroundCategories.find((c) => c.id === categoryId)?.images.find((i) => i.id === imageId);
}

export const DEFAULT_LIGHT = findBackground('soft-light', 'sea-glass')!;
export const DEFAULT_DARK = findBackground('soft-light', 'deep-water')!;