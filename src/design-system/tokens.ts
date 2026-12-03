/**
 * Plano Teológico 2027 — Design System 4.0 (Premium Learning Experience)
 *
 * Arquitetura centralizada de Design Tokens (16 categorias) sincronizada com o Android Nativo.
 * Identidade institucional em azul-marinho e dourado combinada com paleta semântica modular:
 * - Primary Navy:      #142438
 * - Primary Blue:      #5275C8
 * - Gold:              #C5A572
 * - Background:        #F3F5F9
 * - Surface:           #FFFFFF
 * - Text Primary:      #172635
 * - Text Secondary:    #64748B
 * - Academic Blue:     #5275C8
 * - Devotional Green:  #238C77
 * - Library Purple:    #9272CB
 * - Assessment Amber:  #C5913D
 * - Achievement Orange:#DC8C38
 * - Error:             #C94D55
 * - Dark Background:   #0D1521
 * - Dark Surface:      #172230
 */

export type ThemeMode = 'light' | 'dark' | 'system' | 'sepia';
export type ResolvedTheme = 'light' | 'dark' | 'sepia';
export type SemanticTone = 'navy' | 'blue' | 'green' | 'purple' | 'amber' | 'orange' | 'gold' | 'error';

// 1. Primitive Tokens (DS 4.0 + backward-compatible DS 3.0 keys)
export const primitiveTokens = {
  color: {
    // Design System 4.0 Primary & Semantic Module Colors
    primaryNavy: '#142438',
    primaryBlue: '#5275C8',
    gold: '#C5A572',
    backgroundLight: '#F3F5F9',
    surfaceLight: '#FFFFFF',
    textPrimaryLight: '#172635',
    textSecondaryLight: '#64748B',
    academicBlue: '#5275C8',
    devotionalGreen: '#238C77',
    libraryPurple: '#9272CB',
    assessmentAmber: '#C5913D',
    achievementOrange: '#DC8C38',
    errorRed: '#C94D55',
    darkBackground: '#0D1521',
    darkSurface: '#172230',
    darkSurfaceElevated: '#1E2D3F',

    // Soft Semantic Tints (Light & Dark)
    academicBlueTintLight: '#EBF0FB',
    academicBlueTintDark: '#1C2A45',
    devotionalGreenTintLight: '#E5F5F1',
    devotionalGreenTintDark: '#13322C',
    libraryPurpleTintLight: '#F2ECFB',
    libraryPurpleTintDark: '#2B2240',
    assessmentAmberTintLight: '#FAF2E3',
    assessmentAmberTintDark: '#362B16',
    achievementOrangeTintLight: '#FCF0E4',
    achievementOrangeTintDark: '#3B2614',
    goldTintLight: '#F7F1E4',
    goldTintDark: '#302819',
    errorTintLight: '#FCECEE',
    errorTintDark: '#3D1B20',
    navyTintLight: '#E8EDF3',
    navyTintDark: '#1A2B40',

    // Dark-mode brightened accents for WCAG AA contrast on #172230
    academicBlueDark: '#7C9CE6',
    devotionalGreenDark: '#4BC0A8',
    libraryPurpleDark: '#B396E6',
    assessmentAmberDark: '#E3B664',
    achievementOrangeDark: '#F0A960',
    errorDark: '#EB7880',

    // Sepia Editorial Reading Surfaces
    sepiaBackground: '#F4ECD8',
    sepiaSurface: '#FAF4E6',
    sepiaSurfaceMuted: '#EBE1C8',
    textPrimarySepia: '#2B2118',
    textSecondarySepia: '#5F4F3E',
    borderSepia: '#D8CBB0',

    // Borders & Neutrals
    borderLight: '#E2E7F0',
    borderSubtleLight: '#EBF0F6',
    borderDark: '#243448',
    borderSubtleDark: '#1D2B3D',
    textPrimaryDark: '#F1F5F9',
    textSecondaryDark: '#94A3B8',
    textSecondaryAccessibleLight: '#475569',

    // DS 3.0 Aliases preserved for test & component backward compatibility
    midnightNavy: '#0F2034',
    deepOcean: '#234B63',
    premiumGold: '#C5A572',
    ivory: '#F8F6F0',
    pureWhite: '#FFFFFF',
    darkBackgroundV3: '#101820',
    darkSurfaceV3: '#192630',
    success: '#25805C',
    warning: '#B98532',
    error: '#BC4545',
  },
  fontFamily: {
    serif: "'Source Serif 4', Georgia, 'Times New Roman', serif",
    sans: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
} as const;

// 2. Color Tokens (by theme)
export const colorTokens = {
  light: {
    canvas: primitiveTokens.color.backgroundLight,
    surface: primitiveTokens.color.surfaceLight,
    surfaceSubtle: '#EAEFF6',
    primary: primitiveTokens.color.primaryNavy,
    primaryHover: '#1E3552',
    primaryText: primitiveTokens.color.surfaceLight,
    secondary: primitiveTokens.color.primaryBlue,
    accent: primitiveTokens.color.gold,
    accentText: '#8C6A30',
    accentSubtle: primitiveTokens.color.goldTintLight,
    textPrimary: primitiveTokens.color.textPrimaryLight,
    textSecondary: primitiveTokens.color.textSecondaryLight,
    textMuted: primitiveTokens.color.textSecondaryAccessibleLight,
    border: primitiveTokens.color.borderLight,
    borderSubtle: primitiveTokens.color.borderSubtleLight,
    academic: primitiveTokens.color.academicBlue,
    academicSubtle: primitiveTokens.color.academicBlueTintLight,
    devotional: primitiveTokens.color.devotionalGreen,
    devotionalSubtle: primitiveTokens.color.devotionalGreenTintLight,
    library: primitiveTokens.color.libraryPurple,
    librarySubtle: primitiveTokens.color.libraryPurpleTintLight,
    assessment: primitiveTokens.color.assessmentAmber,
    assessmentSubtle: primitiveTokens.color.assessmentAmberTintLight,
    achievement: primitiveTokens.color.achievementOrange,
    achievementSubtle: primitiveTokens.color.achievementOrangeTintLight,
    success: primitiveTokens.color.devotionalGreen,
    successSubtle: primitiveTokens.color.devotionalGreenTintLight,
    warning: primitiveTokens.color.assessmentAmber,
    warningSubtle: primitiveTokens.color.assessmentAmberTintLight,
    error: primitiveTokens.color.errorRed,
    errorSubtle: primitiveTokens.color.errorTintLight,
  },
  dark: {
    canvas: primitiveTokens.color.darkBackground,
    surface: primitiveTokens.color.darkSurface,
    surfaceSubtle: primitiveTokens.color.darkSurfaceElevated,
    primary: primitiveTokens.color.academicBlueDark,
    primaryHover: '#96B2F0',
    primaryText: '#0A1320',
    secondary: primitiveTokens.color.academicBlue,
    accent: primitiveTokens.color.gold,
    accentText: '#DFC393',
    accentSubtle: primitiveTokens.color.goldTintDark,
    textPrimary: primitiveTokens.color.textPrimaryDark,
    textSecondary: primitiveTokens.color.textSecondaryDark,
    textMuted: '#A5B4C6',
    border: primitiveTokens.color.borderDark,
    borderSubtle: primitiveTokens.color.borderSubtleDark,
    academic: primitiveTokens.color.academicBlueDark,
    academicSubtle: primitiveTokens.color.academicBlueTintDark,
    devotional: primitiveTokens.color.devotionalGreenDark,
    devotionalSubtle: primitiveTokens.color.devotionalGreenTintDark,
    library: primitiveTokens.color.libraryPurpleDark,
    librarySubtle: primitiveTokens.color.libraryPurpleTintDark,
    assessment: primitiveTokens.color.assessmentAmberDark,
    assessmentSubtle: primitiveTokens.color.assessmentAmberTintDark,
    achievement: primitiveTokens.color.achievementOrangeDark,
    achievementSubtle: primitiveTokens.color.achievementOrangeTintDark,
    success: primitiveTokens.color.devotionalGreenDark,
    successSubtle: primitiveTokens.color.devotionalGreenTintDark,
    warning: primitiveTokens.color.assessmentAmberDark,
    warningSubtle: primitiveTokens.color.assessmentAmberTintDark,
    error: primitiveTokens.color.errorDark,
    errorSubtle: primitiveTokens.color.errorTintDark,
  },
  sepia: {
    canvas: primitiveTokens.color.sepiaBackground,
    surface: primitiveTokens.color.sepiaSurface,
    surfaceSubtle: primitiveTokens.color.sepiaSurfaceMuted,
    primary: primitiveTokens.color.primaryNavy,
    primaryHover: '#233D5B',
    primaryText: primitiveTokens.color.sepiaSurface,
    secondary: primitiveTokens.color.primaryBlue,
    accent: primitiveTokens.color.gold,
    accentText: '#7D5E2C',
    accentSubtle: '#EFE3C8',
    textPrimary: primitiveTokens.color.textPrimarySepia,
    textSecondary: primitiveTokens.color.textSecondarySepia,
    textMuted: '#5C4C3A',
    border: primitiveTokens.color.borderSepia,
    borderSubtle: '#E3D7BE',
    academic: '#3E5FA8',
    academicSubtle: '#E6E9E0',
    devotional: '#1E7866',
    devotionalSubtle: '#E2EDE2',
    library: '#7A5CB3',
    librarySubtle: '#ECE3E8',
    assessment: '#A37428',
    assessmentSubtle: '#F2E5CB',
    achievement: '#C07326',
    achievementSubtle: '#F5E3CC',
    success: '#1E7866',
    successSubtle: '#E2EDE2',
    warning: '#A37428',
    warningSubtle: '#F2E5CB',
    error: '#B13E45',
    errorSubtle: '#F5E0DC',
  },
} as const;

// Official curriculum discipline visual identity (preserving exact official names)
export interface DisciplineVisualSpec {
  color: string;
  darkColor: string;
  tintVar: string;
  colorVar: string;
  tone: SemanticTone;
  shortLabel: string;
  iconKey: 'scale' | 'book' | 'shield' | 'landmark' | 'languages' | 'scroll' | 'mic';
}

export const DISCIPLINE_VISUALS: Record<string, DisciplineVisualSpec> = {
  'Teologia bíblica e sistemática': {
    color: '#5275C8',
    darkColor: '#7C9CE6',
    tintVar: 'var(--ds-academic-subtle)',
    colorVar: 'var(--ds-academic)',
    tone: 'blue',
    shortLabel: 'Sistemática',
    iconKey: 'book',
  },
  'Teologia reformada': {
    color: '#142438',
    darkColor: '#8FB2D9',
    tintVar: 'var(--ds-navy-subtle)',
    colorVar: 'var(--ds-primary)',
    tone: 'navy',
    shortLabel: 'Reformada',
    iconKey: 'shield',
  },
  'História bíblica e da Igreja': {
    color: '#C5913D',
    darkColor: '#E3B664',
    tintVar: 'var(--ds-assessment-subtle)',
    colorVar: 'var(--ds-assessment)',
    tone: 'amber',
    shortLabel: 'História',
    iconKey: 'landmark',
  },
  'Hermenêutica e exegese': {
    color: '#9272CB',
    darkColor: '#B396E6',
    tintVar: 'var(--ds-library-subtle)',
    colorVar: 'var(--ds-library)',
    tone: 'purple',
    shortLabel: 'Hermenêutica',
    iconKey: 'scale',
  },
  'Grego bíblico': {
    color: '#238C77',
    darkColor: '#4BC0A8',
    tintVar: 'var(--ds-devotional-subtle)',
    colorVar: 'var(--ds-devotional)',
    tone: 'green',
    shortLabel: 'Grego',
    iconKey: 'languages',
  },
  'Hebraico bíblico': {
    color: '#DC8C38',
    darkColor: '#F0A960',
    tintVar: 'var(--ds-achievement-subtle)',
    colorVar: 'var(--ds-achievement)',
    tone: 'orange',
    shortLabel: 'Hebraico',
    iconKey: 'scroll',
  },
  'Homilética (pregação expositiva)': {
    color: '#C94D55',
    darkColor: '#EB7880',
    tintVar: 'var(--ds-error-subtle)',
    colorVar: 'var(--ds-error)',
    tone: 'error',
    shortLabel: 'Homilética',
    iconKey: 'mic',
  },
};

export function getDisciplineVisual(discipline: string): DisciplineVisualSpec {
  if (DISCIPLINE_VISUALS[discipline]) return DISCIPLINE_VISUALS[discipline];

  const norm = discipline
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (norm.includes('sistematica')) return DISCIPLINE_VISUALS['Teologia bíblica e sistemática'];
  if (norm.includes('reformada')) return DISCIPLINE_VISUALS['Teologia reformada'];
  if (norm.includes('historia')) return DISCIPLINE_VISUALS['História bíblica e da Igreja'];
  if (norm.includes('hermeneutica')) return DISCIPLINE_VISUALS['Hermenêutica e exegese'];
  if (norm.includes('grego')) return DISCIPLINE_VISUALS['Grego bíblico'];
  if (norm.includes('hebraico')) return DISCIPLINE_VISUALS['Hebraico bíblico'];
  if (norm.includes('homiletica')) return DISCIPLINE_VISUALS['Homilética (pregação expositiva)'];
  if (norm.includes('devocion')) {
    return {
      color: '#238C77',
      darkColor: '#4BC0A8',
      tintVar: 'var(--ds-devotional-subtle)',
      colorVar: 'var(--ds-devotional)',
      tone: 'green',
      shortLabel: 'Devocionais',
      iconKey: 'book',
    };
  }

  const cleanLabel = discipline.replace(/\s*\([^)]*\)\s*/g, '').trim();
  return {
    color: '#5275C8',
    darkColor: '#7C9CE6',
    tintVar: 'var(--ds-academic-subtle)',
    colorVar: 'var(--ds-academic)',
    tone: 'blue',
    shortLabel: cleanLabel || discipline,
    iconKey: 'book',
  };
}

// 3. Semantic Tokens
export const semanticTokens = {
  navigationBackground: 'var(--ds-nav-bg)',
  navigationText: 'var(--ds-nav-text)',
  navigationActiveBg: 'var(--ds-nav-active-bg)',
  navigationActiveAccent: 'var(--ds-accent)',
  readingBackground: 'var(--ds-canvas)',
  readingSurface: 'var(--ds-surface)',
  focusRing: 'var(--ds-focus-ring)',
} as const;

// 4. Typography Tokens (15-step Material/Editorial Scale)
export const typographyTokens = {
  displayLarge: { family: 'serif', size: '3rem', lineHeight: 1.15, weight: 500, tracking: '-0.025em' },
  displayMedium: { family: 'serif', size: '2.25rem', lineHeight: 1.2, weight: 500, tracking: '-0.02em' },
  displaySmall: { family: 'serif', size: '1.875rem', lineHeight: 1.25, weight: 500, tracking: '-0.015em' },
  headlineLarge: { family: 'serif', size: '1.625rem', lineHeight: 1.28, weight: 600, tracking: '-0.015em' },
  headlineMedium: { family: 'serif', size: '1.375rem', lineHeight: 1.32, weight: 600, tracking: '-0.01em' },
  headlineSmall: { family: 'serif', size: '1.1875rem', lineHeight: 1.36, weight: 600, tracking: '-0.005em' },
  titleLarge: { family: 'serif', size: '1.125rem', lineHeight: 1.4, weight: 600, tracking: '0em' },
  titleMedium: { family: 'sans', size: '1rem', lineHeight: 1.45, weight: 600, tracking: '0em' },
  titleSmall: { family: 'sans', size: '0.875rem', lineHeight: 1.45, weight: 600, tracking: '0.005em' },
  bodyLarge: { family: 'sans', size: '1rem', lineHeight: 1.65, weight: 400, tracking: '0em' },
  bodyMedium: { family: 'sans', size: '0.9375rem', lineHeight: 1.6, weight: 400, tracking: '0em' },
  bodySmall: { family: 'sans', size: '0.8125rem', lineHeight: 1.5, weight: 400, tracking: '0.01em' },
  labelLarge: { family: 'sans', size: '0.875rem', lineHeight: 1.4, weight: 600, tracking: '0.01em' },
  labelMedium: { family: 'sans', size: '0.75rem', lineHeight: 1.35, weight: 600, tracking: '0.02em' },
  labelSmall: { family: 'sans', size: '0.6875rem', lineHeight: 1.3, weight: 600, tracking: '0.04em' },
} as const;

// 5. Spacing Tokens (4, 8, 12, 16, 20, 24, 32, 40, 48, 64)
export const spacingTokens = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

// 6. Sizing Tokens
export const sizingTokens = {
  sidebarExpanded: 256,
  sidebarCollapsed: 76,
  topbarHeight: 64,
  mobileTopbarHeight: 56,
  mobileBottomNavHeight: 62,
  maxContentWidth: 1440,
  maxReadingWidth: 700,
  minTouchTarget: 44,
  buttonHeightSm: 36,
  buttonHeightMd: 42,
  buttonHeightLg: 46,
  avatarSm: 32,
  avatarMd: 40,
  avatarLg: 52,
} as const;

// 7. Shape Tokens
export const shapeTokens = {
  none: 0,
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  full: 9999,
} as const;

// 8. Border Tokens
export const borderTokens = {
  hairline: '1px',
  medium: '1.5px',
  focus: '2px',
  activeIndicator: '3px',
} as const;

// 9. Elevation Tokens (Refined SaaS surface depth)
export const elevationTokens = {
  none: 'none',
  subtle: '0 1px 2px rgba(20, 36, 56, 0.04), 0 1px 3px rgba(20, 36, 56, 0.03)',
  raised: '0 8px 24px rgba(20, 36, 56, 0.07), 0 2px 6px rgba(20, 36, 56, 0.04)',
  overlay: '0 20px 48px rgba(13, 21, 33, 0.22)',
} as const;

// 10. Motion Tokens
export const motionTokens = {
  durationFastMs: 140,
  durationStandardMs: 200,
  durationEmphasizedMs: 320,
  easingStandard: 'cubic-bezier(0.16, 1, 0.3, 1)',
  easingEmphasized: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

// 11. Opacity Tokens
export const opacityTokens = {
  disabled: 0.45,
  muted: 0.72,
  hoverOverlay: 0.06,
  pressedOverlay: 0.12,
  scrim: 0.48,
} as const;

// 12. Icon Tokens
export const iconTokens = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 22,
  xl: 28,
  strokeWidth: 1.75,
} as const;

// 13. State Tokens
export const stateTokens = {
  hoverLift: 'translateY(-2px)',
  focusRingOffset: '2px',
  focusRingShadow: '0 0 0 3px var(--ds-focus-ring)',
  disabledCursor: 'not-allowed',
} as const;

// 14. Component Tokens
export const componentTokens = {
  cardPadding: spacingTokens[5],
  cardRadius: shapeTokens.md,
  inputHeight: 42,
  inputRadius: shapeTokens.sm,
  buttonRadius: shapeTokens.sm,
  badgeRadius: shapeTokens.xs,
  modalRadius: shapeTokens.lg,
} as const;

// 15. Responsive Breakpoints
export const responsiveBreakpoints = {
  xs: 360,
  sm: 390,
  md: 768,
  lg: 1024,
  xl: 1280,
  xxl: 1440,
  wide: 1920,
} as const;

// 16. Accessibility Tokens
export const accessibilityTokens = {
  minContrastNormalText: 4.5,
  minContrastLargeText: 3.0,
  minTouchTargetPx: 44,
  minFontScale: 0.85,
  maxFontScale: 1.35,
  minLineHeight: 1.35,
  maxLineHeight: 1.9,
  prefersReducedMotionQuery: '(prefers-reduced-motion: reduce)',
} as const;

export const designTokens = {
  primitive: primitiveTokens,
  semantic: semanticTokens,
  component: componentTokens,
  color: colorTokens,
  typography: typographyTokens,
  spacing: spacingTokens,
  sizing: sizingTokens,
  shape: shapeTokens,
  border: borderTokens,
  elevation: elevationTokens,
  motion: motionTokens,
  opacity: opacityTokens,
  icon: iconTokens,
  state: stateTokens,
  breakpoints: responsiveBreakpoints,
  accessibility: accessibilityTokens,
} as const;

export function resolveThemeMode(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  return mode;
}

export function applyDocumentTheme(mode: ThemeMode, readingScale = 1, lineHeight = 1.65): ResolvedTheme {
  const resolved = resolveThemeMode(mode);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.classList.toggle('dark', resolved === 'dark');
    root.classList.toggle('sepia', resolved === 'sepia');
    root.style.setProperty('--ds-reading-scale', String(Math.min(1.35, Math.max(0.85, readingScale))));
    root.style.setProperty('--ds-reading-lh', String(Math.min(1.9, Math.max(1.35, lineHeight))));
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute(
        'content',
        resolved === 'dark' ? '#0D1521' : resolved === 'sepia' ? '#F4ECD8' : '#142438',
      );
    }
  }
  return resolved;
}
