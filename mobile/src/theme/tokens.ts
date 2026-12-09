export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  primaryForeground: string;
  primarySoft: string;
  text: string;
  textSecondary: string;
  border: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  mutedBg: string;
}

export const LIGHT_THEME: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  primary: '#635BFF',
  primaryForeground: '#FFFFFF',
  primarySoft: '#EEF2FF',
  text: '#172033',
  textSecondary: '#718096',
  border: '#E5E7EB',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  info: '#2563EB',
  infoSoft: '#DBEAFE',
  mutedBg: '#F1F5F9',
};

export const DARK_THEME: ThemeColors = {
  background: '#10131A',
  surface: '#191E29',
  surfaceElevated: '#202634',
  primary: '#8982FF',
  primaryForeground: '#10131A',
  primarySoft: '#252347',
  text: '#F8FAFC',
  textSecondary: '#A1A1AA',
  border: '#303746',
  success: '#4ADE80',
  successSoft: '#143322',
  warning: '#FBBF24',
  warningSoft: '#3B280D',
  danger: '#F87171',
  dangerSoft: '#3B1518',
  info: '#60A5FA',
  infoSoft: '#172845',
  mutedBg: '#232938',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;
