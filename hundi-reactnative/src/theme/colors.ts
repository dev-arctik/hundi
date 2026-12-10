// src/theme/colors.ts
// Central color palette for Hundi — the single source of truth for every color
// in the app, in both light and dark modes. Screens read these through
// useTheme() and never hardcode hex, so editing a value here recolors the
// whole app. Values mirror design/hundi_design.pen §02 Color (node NJEyU).

// Shape shared by both modes. Same keys in light & dark — only the hex differs,
// which is what lets a screen reference `theme.red` and get the right color
// for the active mode automatically.
export type ThemeColors = {
  // Surfaces & text
  background: string; // page background
  surface: string; // raised/elevated cards
  textPrimary: string; // headings, primary copy
  textSecondary: string; // muted body, labels
  textMuted: string; // faint hints, disabled text

  // Brand accent — the ONLY use-case-named tokens (Hundi's identity)
  accent: string;
  accentSoft: string;
  accentGradient: readonly [string, string]; // [start, end] for gradient fills

  // Named hues — color-based, not role-locked, so they're reusable anywhere.
  // Each shifts per mode for contrast on its background.
  red: string;
  indigo: string;
  amber: string;
  emerald: string;
  blue: string;

  // Lines (8-digit hex = #RRGGBBAA, alpha last — RN renders these natively)
  border: string;
  borderSoft: string;
  // Stronger divider — the ~20% hairline used in dialogs/dividers where `border`
  // reads too faint. Flips per mode (light/dark base hue), mirrors .pen $divider-strong.
  dividerStrong: string;
  // Focus-ring glow — accent hue @ 12%. CONSTANT in both modes (it's the brand
  // accent, not a contrast-flipping hue), but exposed on `theme` so focused
  // fields read it via useTheme() like every other color. Mirrors .pen $focus-ring.
  focusRing: string;

  // Scrim behind modal overlays (bottom sheets, dialogs). Dims the screen and
  // blocks interaction with content behind it. Mirrors the .pen $surface-overlay.
  scrim: string;
};

export const lightColors: ThemeColors = {
  background: '#E4E9F2',
  surface: '#ECEFF7',
  textPrimary: '#2A2D3E',
  textSecondary: '#6B6E82',
  textMuted: '#A0A4B8',

  accent: '#6366F1',
  accentSoft: '#A5A9FF',
  accentGradient: ['#6366F1', '#8B8FFF'],

  red: '#EF4444',
  indigo: '#6366F1',
  amber: '#F59E0B',
  emerald: '#10B981',
  blue: '#3B82F6',

  border: '#6B6E8226',
  borderSoft: '#6B6E821A',
  dividerStrong: '#6B6E8233', // light border-base @ ~20% — derived light counterpart
  focusRing: '#8B8FFF1F', // accent @ 12% — constant across modes (.pen $focus-ring)

  scrim: '#2A2D3E80', // dark page-text @ 50% — dims the light-mode page
};

export const darkColors: ThemeColors = {
  background: '#1E2028',
  surface: '#252832',
  textPrimary: '#F5F5FA',
  textSecondary: '#A0A4B8',
  textMuted: '#6B6E82',

  accent: '#8B8FFF',
  accentSoft: '#A5A9FF',
  accentGradient: ['#8B8FFF', '#A5A9FF'],

  red: '#F87171',
  indigo: '#8B8FFF',
  amber: '#FBBF24',
  emerald: '#34D399',
  blue: '#60A5FA',

  border: '#A0A4B826',
  borderSoft: '#A0A4B81A',
  dividerStrong: '#A0A4B833', // matches .pen $divider-strong (dark)
  focusRing: '#8B8FFF1F', // accent @ 12% — constant across modes (.pen $focus-ring)

  scrim: '#000000CC', // pure black @ 80% — dims the dark-mode page (matches .pen)
};

// Keyed by the values React Native's useColorScheme() returns.
export const themes = { light: lightColors, dark: darkColors };

// Alpha-composite a translucent #RRGGBBAA tint over an OPAQUE #RRGGBB(FF) base,
// returning a new opaque #RRGGBB. Used to bake a neumorphic inset well's tonal
// recess into its fill color: a recess into a dark surface must read as a darker
// pool (depth from a tonal step + the inner shadow), which pure shadow-only
// neumorphism can't deliver on a near-black page background. `base` is expected
// opaque; `tint`'s alpha drives the blend (alpha 0 ⇒ base unchanged).
export function overlayHexOnColor(tint: string, base: string): string {
  const t = tint.replace('#', '');
  const b = base.replace('#', '');
  // Guard: only handle the simple #RGB[A] hex forms we author tokens in.
  if (t.length < 6 || b.length < 6) return base;
  const ta = t.length >= 8 ? parseInt(t.slice(6, 8), 16) / 255 : 1;
  if (ta === 0) return base; // transparent tint — no change (light mode)
  // A translucent base can't be composited onto without knowing what's behind it,
  // so leave it as-is (its own alpha already tints whatever it sits over).
  const ba = b.length >= 8 ? parseInt(b.slice(6, 8), 16) : 255;
  if (ba < 255) return base;
  const channel = (i: number) => {
    const tc = parseInt(t.slice(i, i + 2), 16);
    const bc = parseInt(b.slice(i, i + 2), 16);
    // Standard source-over composite; base is treated as fully opaque.
    return Math.round(tc * ta + bc * (1 - ta));
  };
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${hex(channel(0))}${hex(channel(2))}${hex(channel(4))}`;
}

// Brand gradients — CONSTANT across light/dark (unlike the single-color named
// hues above, which shift per mode). Each is [top, bottom] for a vertical fill.
// Used by the logo mark and brand surfaces. Mirrors the .pen "Constant" tokens.
export const brandGradients = {
  red: ['#EF4444', '#F87171'], // red
  indigo: ['#6366F1', '#8B8FFF'], // indigo
  amber: ['#F59E0B', '#FBBF24'], // amber
  emerald: ['#10B981', '#34D399'], // emerald
} as const;

// Indigo accent at 40% — the soft lift/glow under gradient CTAs (primary
// button, FAB). Theme-independent, like the brand gradients.
export const brandGlow = '#8B8FFF66';

// Focus-ring glow — the indigo accent hue (#8B8FFF) at 12% alpha. CONSTANT
// across modes (it's the brand accent, not a theme-flipping hue), so it lives
// here with the other constant brand values. Mirrors the .pen $focus-ring.
// Used as the soft outer glow on focused text fields / search wells.
export const focusRing = '#8B8FFF1F';

// Accent tint fill — the indigo accent hue (#8B8FFF) at 8% alpha. CONSTANT
// across modes (brand accent, not a theme-flipping hue). The faint accent
// wash behind compact info/helper rows. Mirrors the .pen $tint-accent.
export const tintAccent = '#8B8FFF14';

// Pure white + soft white (white @ 90%). CONSTANT in both modes — the
// white-on-brand text/icons that sit on a constant indigo gradient (e.g. the
// Redeem celebration). White-on-brand is the documented raw-hex exception;
// these exist so that exception is still a named token, not 6 inline literals.
// Mirrors the .pen $white (#FFFFFF) / $white-soft (#FFFFFFE6).
export const white = '#FFFFFF';
export const whiteSoft = '#FFFFFFE6';

// Translucent accent-soft wash (accentSoft #A5A9FF @ 40%). CONSTANT in both
// modes. The frosted halo behind a white icon on a brand-gradient surface —
// reads as a lighter ring of the same indigo. Mirrors the .pen $surface-overlay
// (an alpha-accent token, NOT the dark modal scrim — see `scrim` above).
export const surfaceOverlay = '#A5A9FF66';
