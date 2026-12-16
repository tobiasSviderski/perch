// Perch colour themes. Six light and six dark, all checked for readable contrast.
// Each theme sets ten colours; applyTheme fills in the rest of shadcn's variables.

export type ThemeColors = {
  background: string;
  foreground: string;
  card: string;
  primary: string;
  primaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  border: string;
  ring: string;
};

export type Theme = {
  id: string;
  name: string;
  dark: boolean;
  colors: ThemeColors;
};

export const themes: Theme[] = [
  {
    id: 'dentist',
    name: 'Dentist',
    dark: false,
    colors: {
      background: 'oklch(0.98 0.012 195)',
      foreground: 'oklch(0.28 0.04 195)',
      card: 'oklch(0.995 0.005 195)',
      primary: 'oklch(0.52 0.09 195)',
      primaryForeground: 'oklch(0.99 0.01 195)',
      muted: 'oklch(0.95 0.02 195)',
      mutedForeground: 'oklch(0.5 0.04 195)',
      accent: 'oklch(0.92 0.035 195)',
      border: 'oklch(0.89 0.025 195)',
      ring: 'oklch(0.7 0.08 195)',
    },
  },
  {
    id: 'honey',
    name: 'Honey',
    dark: false,
    colors: {
      background: 'oklch(0.975 0.025 85)',
      foreground: 'oklch(0.3 0.04 85)',
      card: 'oklch(0.988 0.012 85)',
      primary: 'oklch(0.5 0.09 85)',
      primaryForeground: 'oklch(0.985 0.01 85)',
      muted: 'oklch(0.945 0.04 85)',
      mutedForeground: 'oklch(0.5 0.05 85)',
      accent: 'oklch(0.92 0.06 85)',
      border: 'oklch(0.89 0.045 85)',
      ring: 'oklch(0.75 0.11 85)',
    },
  },
  {
    id: 'meadow',
    name: 'Meadow',
    dark: false,
    colors: {
      background: 'oklch(0.975 0.012 145)',
      foreground: 'oklch(0.29 0.035 145)',
      card: 'oklch(0.995 0.006 145)',
      primary: 'oklch(0.5 0.07 145)',
      primaryForeground: 'oklch(0.99 0.01 145)',
      muted: 'oklch(0.945 0.02 145)',
      mutedForeground: 'oklch(0.5 0.035 145)',
      accent: 'oklch(0.92 0.03 145)',
      border: 'oklch(0.89 0.022 145)',
      ring: 'oklch(0.7 0.06 145)',
    },
  },
  {
    id: 'lavender',
    name: 'Lavender',
    dark: false,
    colors: {
      background: 'oklch(0.975 0.012 300)',
      foreground: 'oklch(0.3 0.04 300)',
      card: 'oklch(0.99 0.004 300)',
      primary: 'oklch(0.5 0.09 300)',
      primaryForeground: 'oklch(0.985 0.008 300)',
      muted: 'oklch(0.945 0.02 300)',
      mutedForeground: 'oklch(0.51 0.04 300)',
      accent: 'oklch(0.92 0.035 300)',
      border: 'oklch(0.89 0.025 300)',
      ring: 'oklch(0.7 0.08 300)',
    },
  },
  {
    id: 'oat-milk',
    name: 'Oat Milk',
    dark: false,
    colors: {
      background: 'oklch(0.965 0.015 70)',
      foreground: 'oklch(0.31 0.035 70)',
      card: 'oklch(0.985 0.01 70)',
      primary: 'oklch(0.47 0.06 70)',
      primaryForeground: 'oklch(0.98 0.01 70)',
      muted: 'oklch(0.935 0.02 70)',
      mutedForeground: 'oklch(0.5 0.035 70)',
      accent: 'oklch(0.91 0.028 70)',
      border: 'oklch(0.88 0.022 70)',
      ring: 'oklch(0.68 0.05 70)',
    },
  },
  {
    id: 'morning-fog',
    name: 'Morning Fog',
    dark: false,
    colors: {
      background: 'oklch(0.97 0.008 240)',
      foreground: 'oklch(0.29 0.025 240)',
      card: 'oklch(0.99 0.004 240)',
      primary: 'oklch(0.5 0.06 240)',
      primaryForeground: 'oklch(0.99 0.005 240)',
      muted: 'oklch(0.94 0.012 240)',
      mutedForeground: 'oklch(0.51 0.025 240)',
      accent: 'oklch(0.915 0.02 240)',
      border: 'oklch(0.88 0.015 240)',
      ring: 'oklch(0.7 0.05 240)',
    },
  },
  {
    id: 'lagoon',
    name: 'Lagoon',
    dark: true,
    colors: {
      background: 'oklch(0.21 0.025 200)',
      foreground: 'oklch(0.93 0.015 200)',
      card: 'oklch(0.25 0.028 200)',
      primary: 'oklch(0.75 0.09 200)',
      primaryForeground: 'oklch(0.2 0.03 200)',
      muted: 'oklch(0.29 0.03 200)',
      mutedForeground: 'oklch(0.72 0.03 200)',
      accent: 'oklch(0.33 0.04 200)',
      border: 'oklch(0.34 0.03 200)',
      ring: 'oklch(0.6 0.08 200)',
    },
  },
  {
    id: 'candlelight',
    name: 'Candlelight',
    dark: true,
    colors: {
      background: 'oklch(0.205 0.012 70)',
      foreground: 'oklch(0.93 0.025 70)',
      card: 'oklch(0.245 0.014 70)',
      primary: 'oklch(0.8 0.11 70)',
      primaryForeground: 'oklch(0.22 0.03 70)',
      muted: 'oklch(0.285 0.016 70)',
      mutedForeground: 'oklch(0.73 0.04 70)',
      accent: 'oklch(0.33 0.025 70)',
      border: 'oklch(0.34 0.02 70)',
      ring: 'oklch(0.65 0.1 70)',
    },
  },
  {
    id: 'moss',
    name: 'Moss',
    dark: true,
    colors: {
      background: 'oklch(0.21 0.02 150)',
      foreground: 'oklch(0.93 0.015 150)',
      card: 'oklch(0.25 0.022 150)',
      primary: 'oklch(0.75 0.08 150)',
      primaryForeground: 'oklch(0.2 0.025 150)',
      muted: 'oklch(0.29 0.025 150)',
      mutedForeground: 'oklch(0.72 0.03 150)',
      accent: 'oklch(0.33 0.035 150)',
      border: 'oklch(0.34 0.025 150)',
      ring: 'oklch(0.6 0.07 150)',
    },
  },
  {
    id: 'dusk',
    name: 'Dusk',
    dark: true,
    colors: {
      background: 'oklch(0.21 0.03 285)',
      foreground: 'oklch(0.93 0.015 285)',
      card: 'oklch(0.25 0.034 285)',
      primary: 'oklch(0.76 0.09 285)',
      primaryForeground: 'oklch(0.2 0.03 285)',
      muted: 'oklch(0.29 0.036 285)',
      mutedForeground: 'oklch(0.73 0.035 285)',
      accent: 'oklch(0.33 0.045 285)',
      border: 'oklch(0.34 0.035 285)',
      ring: 'oklch(0.6 0.09 285)',
    },
  },
  {
    id: 'evening-tea',
    name: 'Evening Tea',
    dark: true,
    colors: {
      background: 'oklch(0.205 0.015 55)',
      foreground: 'oklch(0.92 0.02 55)',
      card: 'oklch(0.245 0.018 55)',
      primary: 'oklch(0.76 0.07 55)',
      primaryForeground: 'oklch(0.21 0.02 55)',
      muted: 'oklch(0.285 0.02 55)',
      mutedForeground: 'oklch(0.72 0.03 55)',
      accent: 'oklch(0.33 0.028 55)',
      border: 'oklch(0.34 0.022 55)',
      ring: 'oklch(0.62 0.06 55)',
    },
  },
  {
    id: 'slate',
    name: 'Slate',
    dark: true,
    colors: {
      background: 'oklch(0.21 0.012 250)',
      foreground: 'oklch(0.93 0.008 250)',
      card: 'oklch(0.25 0.014 250)',
      primary: 'oklch(0.77 0.05 250)',
      primaryForeground: 'oklch(0.2 0.015 250)',
      muted: 'oklch(0.29 0.016 250)',
      mutedForeground: 'oklch(0.73 0.015 250)',
      accent: 'oklch(0.33 0.02 250)',
      border: 'oklch(0.34 0.016 250)',
      ring: 'oklch(0.6 0.04 250)',
    },
  },
];

export const lightThemes = themes.filter((t) => !t.dark);
export const darkThemes = themes.filter((t) => t.dark);

export function findTheme(id: string, dark: boolean): Theme {
  const list = dark ? darkThemes : lightThemes;
  return list.find((t) => t.id === id) ?? list[0]!;
}

export function applyTheme(theme: Theme) {
  const c = theme.colors;
  const vars: Record<string, string> = {
    '--background': c.background,
    '--foreground': c.foreground,
    '--card': c.card,
    '--card-foreground': c.foreground,
    '--popover': c.card,
    '--popover-foreground': c.foreground,
    '--primary': c.primary,
    '--primary-foreground': c.primaryForeground,
    '--secondary': c.muted,
    '--secondary-foreground': c.foreground,
    '--muted': c.muted,
    '--muted-foreground': c.mutedForeground,
    '--accent': c.accent,
    '--accent-foreground': c.foreground,
    '--border': c.border,
    '--input': c.border,
    '--ring': c.ring,
  };
  const root = document.documentElement;
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  root.classList.toggle('dark', theme.dark);
}
