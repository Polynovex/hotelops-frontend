import { PaletteMode } from '@mui/material';
import { alpha, createTheme, darken, getContrastRatio, lighten, ThemeOptions } from '@mui/material/styles';

// =====================================================================
// HotelOpX Brand System (v3) — the 2026 redesign (Figma "HotelOpX")
// =====================================================================
//
// - Burnt orange (#B23A00) is the default brand: sidebar, primary buttons,
//   highlight KPI cards. A business's own colour (Settings → Branding)
//   replaces it, exactly as before.
// - Neutral zinc greys for text and borders; a light grey page (#F6F6F6)
//   behind flat white cards with a 1px border and 12px corners.
// - Inter for everything. JetBrains Mono stays for codes (.mono).
// - Dark mode: slate page and sidebar, navy KPI cards and table headers,
//   amber for the active navigation item.
//
// Older token names (navy, gold, parchment…) are kept so existing imports
// compile; they now carry the new palette.

const tokens = {
  orange: '#B23A00',
  orangeBright: '#FF6013',
  textPrimary: '#18181B',
  textSecondary: '#52525B',
  textMuted: '#8D8D98',
  border: '#ECECEF',
  subtle: '#F1F1F3',
  hover: '#F6F6F7',
  page: '#F6F6F6',
  inkButton: '#2F2F2F',
  green: '#17A06F',
  greenSoft: '#DFFFF4',
  red: '#D6504B',
  redSoft: '#FCE9E8',
  blue: '#3B82F6',
  blueSoft: '#E4EEFE',
  amber: '#E8A317',
  amberText: '#9A6B06',
  amberSoft: '#FCF1D6',
  orangeSoft: '#FDEBD9',
  violet: '#6941C6',
  violetSoft: '#F9F5FF',
  // Dark mode
  darkPage: '#1B2530',
  darkCard: '#1F2A36',
  darkCardRaised: '#243241',
  darkNavy: '#13223A',
  darkTableHead: '#0F2A44',
  darkText: '#F4F5F7',
  darkTextSecondary: '#B6BDC6',
  darkTextMuted: '#8A939E'
} as const;

export const designTokens = tokens;

export const brand = {
  ink: tokens.textPrimary,
  inkSoft: '#27272A',
  navy: tokens.orange,
  navyTint: tokens.orangeBright,
  smoke: tokens.textSecondary,
  smokeSoft: tokens.textMuted,
  gold: tokens.amber,
  goldLight: tokens.amberSoft,
  goldDark: tokens.amberText,
  emerald: tokens.green,
  emeraldLight: '#3DBB8E',
  emeraldDark: '#0F7550',
  amber: tokens.amber,
  wine: tokens.red,
  wineLight: '#E57D79',
  parchment: tokens.page,
  parchmentSoft: tokens.hover,
  cream: '#FFFFFF',
  surfaceDark: tokens.darkPage,
  surfaceDarkRaised: tokens.darkCard,
  divider: tokens.border,
  dividerDark: 'rgba(255, 255, 255, 0.08)',
  deepNavy: tokens.darkTableHead,
  navyMid: tokens.darkNavy,
  indigo: tokens.violet,
  primaryBlue: tokens.blue,
  goldAccent: tokens.amber,
  goldAccentLight: tokens.amberSoft,
  pageLight: tokens.page,
  cardLight: '#FFFFFF',
  cardLightAlt: tokens.hover,
  pageDark: tokens.darkPage,
  cardDark: tokens.darkCard,
  cardDarkRaised: tokens.darkCardRaised
} as const;

/** The highlight-card gradient from the design: brand colour into a brighter tone. */
const brandGradient = (base: string, bright: string) => `linear-gradient(133deg, ${base} 32.6%, ${bright} 166.5%)`;

export const gradients = {
  header: brandGradient(tokens.orange, tokens.orangeBright),
  sidebar: tokens.orange,
  premiumBlue: brandGradient(tokens.orange, tokens.orangeBright),
  accent: brandGradient(tokens.orange, tokens.orangeBright),
  card: '#FFFFFF',
  cardCool: tokens.hover
} as const;

const shadows = [
  'none',
  '0 1px 2px rgba(16, 24, 40, 0.04)',
  '0 2px 6px rgba(16, 24, 40, 0.06)',
  '0 6px 16px rgba(16, 24, 40, 0.08)',
  '0 12px 28px rgba(16, 24, 40, 0.10)',
  ...Array(20).fill('0 20px 44px rgba(16, 24, 40, 0.12)')
] as unknown as ThemeOptions['shadows'];

/** A business's own colours (#RRGGBB), from Settings → Branding. */
export type BrandColors = { primary?: string | null; accent?: string | null };

/** Keeps a business colour usable behind white text (sidebar, buttons). */
const readableOnWhiteText = (color: string) => {
  let out = color;
  for (let i = 0; i < 6 && getContrastRatio(out, '#FFFFFF') < 4.5; i += 1) out = darken(out, 0.15);
  return out;
};

/** The brand colour as text on a dark surface, lightened until it reads (WCAG AA). */
const readableOnDark = (color: string, surface: string) => {
  let out = color;
  for (let i = 0; i < 10 && getContrastRatio(out, surface) < 4.5; i += 1) out = lighten(out, 0.18);
  return out;
};

export const createAppTheme = (mode: PaletteMode, colors: BrandColors = {}) => {
  const isDark = mode === 'dark';
  const custom = Boolean(colors.primary);
  const base = custom ? readableOnWhiteText(colors.primary as string) : tokens.orange;
  const bright = custom ? lighten(base, 0.35) : tokens.orangeBright;
  const accent = colors.accent || tokens.amber;
  const accentSoft = colors.accent ? lighten(colors.accent, 0.82) : tokens.amberSoft;
  const accentDark = colors.accent ? darken(colors.accent, 0.35) : tokens.amberText;

  const text = isDark
    ? { primary: tokens.darkText, secondary: tokens.darkTextSecondary, disabled: tokens.darkTextMuted }
    : { primary: tokens.textPrimary, secondary: tokens.textSecondary, disabled: tokens.textMuted };
  const border = isDark ? 'rgba(255, 255, 255, 0.08)' : tokens.border;
  const paper = isDark ? tokens.darkCard : '#FFFFFF';
  const primaryOnSurface = isDark ? readableOnDark(base, tokens.darkCard) : base;

  const palette = {
    mode,
    primary: {
      main: primaryOnSurface,
      light: bright,
      dark: darken(base, 0.2),
      contrastText: isDark && getContrastRatio(primaryOnSurface, '#FFFFFF') < 4.5 ? tokens.textPrimary : '#FFFFFF'
    },
    secondary: {
      main: accent,
      light: accentSoft,
      dark: accentDark,
      contrastText: tokens.textPrimary
    },
    success: { main: tokens.green, light: '#3DBB8E', dark: '#0F7550', contrastText: '#FFFFFF' },
    info: { main: tokens.blue, light: '#7AA9F8', dark: '#1D4ED8', contrastText: '#FFFFFF' },
    // Amber is too light for text on white; light mode uses the darker tone.
    warning: { main: isDark ? tokens.amber : '#B57A12', light: '#F2C462', dark: tokens.amberText, contrastText: tokens.textPrimary },
    // The design's red (#D6504B) is 4.1:1 behind white text; a touch darker reaches AA.
    // Dark mode uses the light red with dark text (6.4:1).
    error: { main: isDark ? '#E57D79' : '#C8443F', light: '#E57D79', dark: '#A8332F', contrastText: isDark ? tokens.textPrimary : '#FFFFFF' },
    background: { default: isDark ? tokens.darkPage : tokens.page, paper },
    text,
    divider: border,
    /*
     * Card and sidebar tokens. Every card reads `card`, the sidebar reads
     * `sidebar`, so a change of business colour or of mode repaints both.
     */
    card: isDark
      ? {
          bg: tokens.darkCard,
          border,
          shadow: 'none',
          header: tokens.darkText,
          body: tokens.darkTextSecondary,
          accent,
          hover: alpha('#FFFFFF', 0.04),
          muted: alpha('#FFFFFF', 0.05)
        }
      : {
          bg: '#FFFFFF',
          border: tokens.border,
          shadow: 'none',
          header: tokens.textPrimary,
          body: tokens.textSecondary,
          accent,
          hover: tokens.hover,
          muted: tokens.subtle
        },
    sidebar: isDark
      ? {
          bg: tokens.darkPage,
          hero: tokens.darkNavy,
          text: '#D4D8DD',
          textMuted: alpha('#D4D8DD', 0.6),
          overlay: alpha('#FFFFFF', 0.06),
          overlayBorder: alpha('#FFFFFF', 0.1),
          activeBg: accent,
          activeText: tokens.textPrimary,
          section: alpha('#D4D8DD', 0.7)
        }
      : {
          bg: base,
          hero: brandGradient(base, bright),
          text: tokens.border,
          textMuted: alpha('#FFFFFF', 0.72),
          overlay: alpha('#FFFFFF', 0.12),
          overlayBorder: alpha('#FFFFFF', 0.18),
          activeBg: tokens.subtle,
          activeText: tokens.textPrimary,
          section: '#D0D0D0'
        }
  } as ThemeOptions['palette'];

  const inputBorder = isDark ? alpha('#FFFFFF', 0.12) : '#E4E4E7';

  return createTheme({
    palette,
    typography: {
      fontFamily: '"Inter", "SF Pro Display", -apple-system, BlinkMacSystemFont, sans-serif',
      h1: { fontWeight: 600, fontSize: '2.5rem', lineHeight: 1.15, letterSpacing: '-0.02em' },
      h2: { fontWeight: 600, fontSize: '2rem', lineHeight: 1.2, letterSpacing: '-0.015em' },
      h3: { fontWeight: 600, fontSize: '1.75rem', lineHeight: 1.25, letterSpacing: '-0.01em' },
      h4: { fontWeight: 600, fontSize: '1.75rem', lineHeight: '36px', letterSpacing: '-0.01em' },
      h5: { fontWeight: 600, fontSize: '1.25rem', lineHeight: 1.4 },
      h6: { fontWeight: 600, fontSize: '1rem', lineHeight: '24px' },
      subtitle1: { fontSize: '1rem', fontWeight: 500, lineHeight: '24px' },
      subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: '20px' },
      body1: { fontSize: '0.875rem', lineHeight: '20px' },
      body2: { fontSize: '0.8125rem', lineHeight: '18px' },
      caption: { fontSize: '0.75rem', fontWeight: 400, lineHeight: '16px', color: text.secondary },
      button: { textTransform: 'none', fontWeight: 500, fontSize: '0.875rem' },
      overline: { fontSize: '0.6875rem', fontWeight: 500, lineHeight: '16px', letterSpacing: '0.06em', textTransform: 'uppercase' }
    },
    shape: { borderRadius: 10 },
    shadows,
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': {
            colorScheme: mode,
            '--hox-primary': base,
            '--hox-primary-bright': bright,
            '--hox-navy': base,
            '--hox-navy-tint': bright,
            '--hox-gold': accent,
            '--hox-gold-light': accentSoft,
            '--hox-emerald': tokens.green,
            '--hox-amber': tokens.amber,
            '--hox-wine': tokens.red,
            '--hox-ink': tokens.textPrimary,
            '--hox-smoke': tokens.textSecondary,
            '--hox-parchment': tokens.page,
            '--hox-cream': '#FFFFFF'
          },
          body: {
            background: isDark ? tokens.darkPage : tokens.page,
            color: text.primary,
            fontFeatureSettings: '"cv11"'
          },
          '#root': { minHeight: '100vh' },
          '*::-webkit-scrollbar': { width: 9, height: 9 },
          '*::-webkit-scrollbar-thumb': { background: isDark ? alpha('#FFFFFF', 0.14) : alpha(tokens.textPrimary, 0.14), borderRadius: 10 },
          '*::-webkit-scrollbar-thumb:hover': { background: isDark ? alpha('#FFFFFF', 0.22) : alpha(tokens.textPrimary, 0.22) },
          '.mono': { fontFamily: '"JetBrains Mono", "SF Mono", ui-monospace, monospace', letterSpacing: '0.03em' }
        }
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'none', color: text.primary, borderRadius: 12 },
          outlined: { borderColor: border, boxShadow: 'none' },
          elevation1: { boxShadow: 'none', border: `1px solid ${border}` }
        }
      },
      MuiCard: {
        styleOverrides: {
          root: { borderRadius: 12, border: `1px solid ${border}`, background: paper, color: text.primary, boxShadow: 'none' }
        }
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 10, paddingInline: 16, minHeight: 40, fontWeight: 500 },
          sizeSmall: { minHeight: 32, paddingInline: 12, fontSize: '0.8125rem' },
          contained: { boxShadow: 'none', '&:hover': { boxShadow: 'none' }, '&.Mui-disabled': { opacity: 0.45 } },
          containedPrimary: {
            backgroundColor: base,
            color: '#FFFFFF',
            '&:hover': { backgroundColor: darken(base, 0.12) },
            '&.Mui-disabled': { backgroundColor: base, color: '#FFFFFF' }
          },
          // The design's dark neutral button ("Refresh"); white in dark mode.
          containedSecondary: {
            backgroundColor: isDark ? '#FFFFFF' : tokens.inkButton,
            color: isDark ? tokens.textPrimary : '#FFFFFF',
            '&:hover': { backgroundColor: isDark ? '#E4E4E7' : '#18181B' },
            '&.Mui-disabled': { backgroundColor: isDark ? '#FFFFFF' : tokens.inkButton, color: isDark ? tokens.textPrimary : '#FFFFFF' }
          },
          containedSuccess: { color: '#FFFFFF', '&.Mui-disabled': { backgroundColor: tokens.green, color: '#FFFFFF' } },
          containedError: { '&.Mui-disabled': { backgroundColor: isDark ? '#E57D79' : '#C8443F', color: isDark ? tokens.textPrimary : '#FFFFFF' } },
          containedInfo: { '&.Mui-disabled': { backgroundColor: tokens.blue, color: '#FFFFFF' } },
          // Outlined buttons are neutral (white, grey border) unless given a status colour.
          outlined: ({ ownerState }: { ownerState: { color?: string } }) => ({
            color:
              ownerState?.color && !['primary', 'inherit'].includes(ownerState.color)
                ? (palette as Record<string, { main?: string }>)?.[ownerState.color]?.main ?? text.primary
                : text.primary,
            borderColor: isDark ? alpha('#FFFFFF', 0.14) : tokens.border,
            backgroundColor: paper,
            '&:hover': { borderColor: isDark ? alpha('#FFFFFF', 0.26) : '#D4D4D8', backgroundColor: isDark ? tokens.darkCardRaised : tokens.hover }
          })
        }
      },
      MuiChip: {
        styleOverrides: {
          root: ({ ownerState }) => ({
            borderRadius: 999,
            fontWeight: 500,
            fontSize: '0.75rem',
            color: text.secondary,
            '& .MuiChip-icon': { color: 'inherit' },
            ...(ownerState?.variant === 'outlined' && (!ownerState?.color || ownerState.color === 'default')
              ? { borderColor: border, backgroundColor: paper }
              : {}),
            ...(ownerState?.variant === 'filled' && (!ownerState?.color || ownerState.color === 'default')
              ? { backgroundColor: isDark ? alpha('#FFFFFF', 0.08) : tokens.subtle, color: text.primary }
              : {}),
            ...(ownerState?.color && ownerState.color !== 'default' && (() => {
              const tint: Record<string, { fg: string; fgDark: string; bg: string }> = {
                success: { fg: '#0F7550', fgDark: '#5FD3A6', bg: tokens.green },
                warning: { fg: tokens.amberText, fgDark: '#F2C462', bg: tokens.amber },
                error: { fg: '#A8332F', fgDark: '#F0A09D', bg: tokens.red },
                info: { fg: '#1D4ED8', fgDark: '#93B8FA', bg: tokens.blue },
                primary: { fg: darken(base, 0.1), fgDark: readableOnDark(base, tokens.darkCard), bg: base },
                secondary: { fg: accentDark, fgDark: lighten(accent, 0.3), bg: accent }
              };
              const t = tint[ownerState.color as string];
              if (!t) return {};
              return ownerState.variant === 'outlined'
                ? { color: isDark ? t.fgDark : t.fg, borderColor: alpha(t.bg, 0.6), backgroundColor: paper }
                : { backgroundColor: alpha(t.bg, isDark ? 0.2 : 0.12), color: isDark ? t.fgDark : t.fg };
            })())
          })
        }
      },
      MuiIconButton: {
        styleOverrides: {
          root: { color: text.secondary, borderRadius: 10, '&:hover': { backgroundColor: isDark ? alpha('#FFFFFF', 0.06) : tokens.subtle } }
        }
      },
      MuiAppBar: {
        styleOverrides: {
          root: { backgroundColor: isDark ? tokens.darkPage : '#FFFFFF', color: text.primary, boxShadow: 'none', borderBottom: `1px solid ${border}` }
        }
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            background: (palette as { sidebar: { bg: string } }).sidebar.bg,
            color: (palette as { sidebar: { text: string } }).sidebar.text,
            borderRight: isDark ? `1px solid ${border}` : 'none'
          }
        }
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            transition: 'background-color 120ms ease, color 120ms ease',
            '&:hover': { backgroundColor: isDark ? alpha('#FFFFFF', 0.05) : tokens.hover },
            '&.Mui-selected': {
              backgroundColor: alpha(base, isDark ? 0.22 : 0.08),
              '&:hover': { backgroundColor: alpha(base, isDark ? 0.28 : 0.12) }
            }
          }
        }
      },
      MuiListItemIcon: { styleOverrides: { root: { minWidth: 36, color: 'inherit' } } },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: paper,
            transition: 'border-color 120ms ease, box-shadow 120ms ease',
            '& fieldset': { borderColor: inputBorder },
            '&:hover fieldset': { borderColor: isDark ? alpha('#FFFFFF', 0.24) : '#D4D4D8' },
            '&.Mui-focused fieldset': { borderColor: primaryOnSurface, borderWidth: '1px !important', boxShadow: `0 0 0 3px ${alpha(base, 0.14)}` }
          }
        }
      },
      MuiInputLabel: {
        styleOverrides: { root: { color: text.secondary, fontWeight: 500, '&.Mui-focused': { color: text.primary } } }
      },
      MuiFormHelperText: { styleOverrides: { root: { color: text.secondary, marginLeft: 2 } } },
      MuiMenu: {
        styleOverrides: {
          paper: {
            borderRadius: 12,
            border: `1px solid ${border}`,
            background: isDark ? tokens.darkCardRaised : '#FFFFFF',
            color: text.primary,
            boxShadow: isDark ? '0 20px 48px rgba(0, 0, 0, 0.32)' : '0 12px 32px rgba(16, 24, 40, 0.10)'
          }
        }
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            color: text.primary,
            fontSize: '0.875rem',
            borderRadius: 6,
            marginInline: 4,
            '&:hover': { backgroundColor: isDark ? alpha('#FFFFFF', 0.05) : tokens.hover },
            '&.Mui-selected': { backgroundColor: alpha(base, isDark ? 0.22 : 0.08) }
          }
        }
      },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
      MuiDialogTitle: { styleOverrides: { root: { fontWeight: 600, fontSize: '1.125rem', paddingBottom: 8 } } },
      MuiDivider: { styleOverrides: { root: { borderColor: border } } },
      MuiLinearProgress: {
        styleOverrides: { root: { borderRadius: 8, overflow: 'hidden', height: 6 }, bar: { borderRadius: 8 } }
      },
      /*
       * Table headers: solid so a sticky header stays readable over rows.
       * Light grey with secondary text in light mode, navy in dark mode.
       */
      MuiTableHead: {
        styleOverrides: {
          root: {
            '& .MuiTableCell-head': {
              fontWeight: 600,
              fontSize: '0.8125rem',
              color: isDark ? '#E6EAEE' : tokens.textSecondary,
              backgroundColor: isDark ? tokens.darkTableHead : tokens.hover,
              borderBottom: `1px solid ${border}`
            },
            '& .MuiTableCell-head .MuiTableSortLabel-root, & .MuiTableCell-head .MuiTableSortLabel-root:hover, & .MuiTableCell-head .MuiTableSortLabel-root.Mui-active, & .MuiTableCell-head .MuiTableSortLabel-icon':
              { color: 'inherit !important' },
            '& .MuiTableCell-head .MuiCheckbox-root': { color: 'inherit' },
            '& .MuiTableCell-head .MuiIconButton-root, & .MuiTableCell-head .MuiButton-text': { color: 'inherit' }
          }
        }
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderColor: border, color: text.primary, fontSize: '0.8125rem' },
          stickyHeader: { zIndex: 10 }
        }
      },
      MuiTable: { defaultProps: { stickyHeader: true } },
      MuiTableContainer: {
        styleOverrides: {
          root: { maxHeight: 'calc(100vh - 160px)', '@media print': { maxHeight: 'none', overflow: 'visible' } }
        }
      },
      MuiTablePagination: {
        styleOverrides: { root: { color: text.primary }, toolbar: { color: text.secondary }, selectIcon: { color: text.secondary } }
      },
      MuiTabs: { styleOverrides: { indicator: { backgroundColor: primaryOnSurface, height: 2, borderRadius: 2 } } },
      MuiTab: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 500, fontSize: '0.875rem', minHeight: 44, color: text.secondary, '&.Mui-selected': { color: primaryOnSurface } }
        }
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 500,
            borderRadius: 10,
            border: `1px solid ${isDark ? alpha('#FFFFFF', 0.14) : tokens.border}`,
            '&.Mui-selected, &.Mui-selected:hover': {
              backgroundColor: alpha(base, isDark ? 0.24 : 0.08),
              color: isDark ? tokens.darkText : darken(base, 0.1),
              borderColor: alpha(base, 0.5)
            }
          }
        }
      },
      MuiAlert: { styleOverrides: { root: { borderRadius: 10 } } },
      MuiTooltip: {
        styleOverrides: { tooltip: { backgroundColor: tokens.textPrimary, fontSize: '0.75rem', borderRadius: 6 }, arrow: { color: tokens.textPrimary } }
      }
    }
  });
};

declare module '@mui/material/styles' {
  interface CardTokens { bg: string; border: string; shadow: string; header: string; body: string; accent: string; hover: string; muted: string }
  interface SidebarTokens {
    bg: string;
    hero: string;
    text: string;
    textMuted: string;
    overlay: string;
    overlayBorder: string;
    activeBg: string;
    activeText: string;
    section: string;
  }
  interface Palette { card: CardTokens; sidebar: SidebarTokens }
  interface PaletteOptions { card?: CardTokens; sidebar?: SidebarTokens }
}
