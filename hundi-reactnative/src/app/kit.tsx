// src/app/kit.tsx
// Living UI-kit / dev showcase screen ("/kit") — the RN counterpart of Flutter's
// _dev/ui_kit_screen.dart, and the first thing shown after the splash for now.
// Renders the foundation sections (Color, Typography, Elevation, Shape, Spacing,
// Iconography, Logo) for on-device QA. Mirrors the foundation sections of
// design/hundi_design.pen. Colors show the ACTIVE theme only (flip OS dark/light).

import { useEffect, useState } from 'react';
import { Animated, FlatList, Pressable, StyleSheet, Text, useAnimatedValue, View } from 'react-native';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { BottomNav, NavTab } from '@/components/BottomNav';
import { BottomSheet } from '@/components/BottomSheet';
import { Button, ButtonVariant } from '@/components/Button';
import { Card } from '@/components/Card';
import { Checkbox } from '@/components/Checkbox';
import { Chip } from '@/components/Chip';
import { ChipGroup } from '@/components/ChipGroup';
import { DateField } from '@/components/DateField';
import { DetailRow } from '@/components/DetailRow';
import { Dialog, FullScreenDialog } from '@/components/Dialog';
import { Divider } from '@/components/Divider';
import { Fab, FabSize } from '@/components/Fab';
import { FabMenu } from '@/components/FabMenu';
import { GradientText } from '@/components/GradientText';
import { Icon } from '@/components/Icon';
import { IconButton, IconButtonSize } from '@/components/IconButton';
import { ListItem } from '@/components/ListItem';
import { Logo, LogoSize } from '@/components/Logo';
import { ProgressBar, ProgressRing, ProgressVariant } from '@/components/ProgressBar';
import { Radio } from '@/components/Radio';
import { SearchBar } from '@/components/SearchBar';
import { Slider } from '@/components/Slider';
import { SplitSetter, SplitLegend, Split } from '@/components/SplitSetter';
import { Stepper } from '@/components/Stepper';
import { Surface } from '@/components/Surface';
import { Switch } from '@/components/Switch';
import { TextField } from '@/components/TextField';
import { UpdateCard } from '@/components/UpdateCard';
import { UpdateRow } from '@/components/UpdateRow';
import {
  darkColors,
  easing,
  easingPoints,
  ElevationToken,
  fonts,
  lightColors,
  radius,
  spacing,
  ThemeColors,
  typography,
  useTheme,
} from '@/theme';
import { describeUpdate, type UpdatePhase } from '@/updates/updateState';
import { MONEY_KEYBOARD, formatMoneyInput } from '@/util/moneyInput';

// Color keys that resolve to a plain hex string (excludes the gradient tuple).
type ColorKey = Exclude<keyof ThemeColors, 'accentGradient'>;

// ── Shared section wrapper: eyebrow + title + (intro) + children ──────────────
function Section({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[typography.overline, { color: theme.textSecondary }]}>{eyebrow}</Text>
      <Text style={[typography.h3, { color: theme.textPrimary }]}>{title}</Text>
      {description ? (
        <Text style={[typography.body, { color: theme.textSecondary }]}>{description}</Text>
      ) : null}
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

// ── §02 Color ────────────────────────────────────────────────────────────────
const COLOR_GROUPS: { label: string; keys: { name: string; key: ColorKey }[] }[] = [
  {
    label: 'SURFACE & TEXT',
    keys: [
      { name: 'Background', key: 'background' },
      { name: 'Surface', key: 'surface' },
      { name: 'Text Primary', key: 'textPrimary' },
      { name: 'Text Secondary', key: 'textSecondary' },
      { name: 'Text Muted', key: 'textMuted' },
    ],
  },
  {
    label: 'ACCENT',
    keys: [
      { name: 'Accent', key: 'accent' },
      { name: 'Accent Soft', key: 'accentSoft' },
    ],
  },
  {
    label: 'NAMED HUES',
    keys: [
      { name: 'Red', key: 'red' },
      { name: 'Indigo', key: 'indigo' },
      { name: 'Amber', key: 'amber' },
      { name: 'Emerald', key: 'emerald' },
      { name: 'Blue', key: 'blue' },
    ],
  },
];

// One palette rendered in its OWN fixed-mode card — always visible regardless of
// the app's current theme. Everything inside reads from `palette` (a literal
// light/dark palette), never useTheme, so both scopes show side-by-side.
function ColorScope({
  palette,
  label,
  icon,
  badge,
}: {
  palette: ThemeColors;
  label: string;
  icon: string;
  badge: string;
}) {
  return (
    <View style={[styles.scope, { backgroundColor: palette.background, borderColor: palette.border }]}>
      <View style={styles.scopeHeader}>
        <Text style={[typography.h4, { color: palette.textPrimary }]}>{label}</Text>
        <View style={[styles.scopeBadge, { backgroundColor: palette.surface }]}>
          <Icon name={icon} size={16} color={palette.accent} />
          <Text style={[typography.labelSm, { color: palette.accent }]}>{badge}</Text>
        </View>
      </View>
      {COLOR_GROUPS.map((group) => (
        <View key={group.label} style={styles.colorGroup}>
          <Text style={[typography.meta, { color: palette.textSecondary }]}>{group.label}</Text>
          <View style={styles.swatchWrap}>
            {group.keys.map((c) => (
              <View key={c.key} style={styles.swatch}>
                <View
                  style={[
                    styles.swatchChip,
                    { backgroundColor: palette[c.key], borderColor: palette.border },
                  ]}
                />
                <Text style={[typography.caption, { color: palette.textPrimary }]}>{c.name}</Text>
                <Text style={[typography.micro, { color: palette.textSecondary }]}>
                  {palette[c.key]}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function ColorSection() {
  const theme = useTheme();
  return (
    <Section eyebrow="02 — FOUNDATIONS" title="Color">
      <Text style={[typography.body, { color: theme.textSecondary }]}>
        Both palettes shown regardless of the app&apos;s current mode. Named hues are reusable
        anywhere — only accent is use-case-bound to Hundi&apos;s brand identity.
      </Text>
      <ColorScope palette={lightColors} label="Light Mode" icon="light_mode" badge="Day" />
      <ColorScope palette={darkColors} label="Dark Mode" icon="dark_mode" badge="Night" />
    </Section>
  );
}

// ── §03 Typography ───────────────────────────────────────────────────────────
const TYPE_ROWS: { name: keyof typeof typography; meta: string; sample: string }[] = [
  { name: 'display', meta: 'DISPLAY · 56 · 800', sample: 'Hundi' },
  { name: 'h1', meta: 'H1 · 40 · 700', sample: 'Good morning, Aarav' },
  { name: 'h2', meta: 'H2 · 28 · 700', sample: "This month's expenses" },
  { name: 'h3', meta: 'H3 · 20 · 600', sample: 'Recurring income' },
  { name: 'h4', meta: 'H4 · 16 · 700', sample: 'Card title' },
  { name: 'bodyLg', meta: 'BODY LG · 18 · 400', sample: 'The split must sum to 100%.' },
  { name: 'body', meta: 'BODY · 15 · 400', sample: 'Every rupee confirmed, every category manual.' },
  { name: 'label', meta: 'LABEL · 14 · 600', sample: 'Button label' },
  { name: 'caption', meta: 'CAPTION · 13 · 500', sample: 'of ₹72,000 · 52%' },
  { name: 'labelSm', meta: 'LABEL SM · 12 · 600', sample: 'Filter' },
  { name: 'overline', meta: 'OVERLINE · 11 · 700', sample: 'EXPENSE BUDGET LEFT' },
  { name: 'mono', meta: 'MONO · 13', sample: 'cycle_id: 2026_04' },
  { name: 'micro', meta: 'MICRO · 10 · 500', sample: 'rolled into expense budget' },
  { name: 'number', meta: 'NUMBER · 40 · 800', sample: '52%' },
];

function TypographySection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="03 — FOUNDATIONS"
      title="Typography"
      description="Plus Jakarta Sans for amounts and headlines — a friendly geometric shape for money UIs. Inter for body — unmatched legibility at small sizes. Roboto Mono for ids and codes."
    >
      {TYPE_ROWS.map((row) => (
        <View key={row.name} style={styles.typeRow}>
          <Text style={[typography.meta, { color: theme.textSecondary }]}>{row.meta}</Text>
          <Text style={[typography[row.name], { color: theme.textPrimary }]}>{row.sample}</Text>
        </View>
      ))}
    </Section>
  );
}

// ── §04 Elevation ────────────────────────────────────────────────────────────
function ElevationTile({
  elevation,
  label,
  desc,
}: {
  elevation: ElevationToken;
  label: string;
  desc: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.tile}>
      <Surface elevation={elevation} radius={radius.md} style={styles.tileSurface} />
      <Text style={[typography.caption, { color: theme.textPrimary }]}>{label}</Text>
      <Text style={[typography.micro, { color: theme.textSecondary, textAlign: 'center' }]}>
        {desc}
      </Text>
    </View>
  );
}

function PressDemo() {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);
  return (
    <View style={styles.tile}>
      <Pressable onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)}>
        <Surface elevation={pressed ? 'insetMd' : 'raised'} radius={radius.md} style={styles.pressSurface}>
          <Text style={[typography.label, { color: theme.textSecondary }]}>
            {pressed ? 'pressed' : 'tap & hold'}
          </Text>
        </Surface>
      </Pressable>
      <Text style={[typography.micro, { color: theme.textSecondary }]}>raised → inset</Text>
    </View>
  );
}

function ElevationSection() {
  return (
    <Section
      eyebrow="04 — FOUNDATIONS"
      title="Elevation"
      description="Shadows define depth. Raised uses a dual outer shadow — a soft top-left highlight and a bottom-right cast. Inset reverses the direction for recessed wells. Pressed is the raised → inset transition every tappable element runs on tap."
    >
      <View style={styles.tileWrap}>
        <ElevationTile elevation="raisedXs" label="raisedXs" desc="chips · badges" />
        <ElevationTile elevation="raisedSm" label="raisedSm" desc="pills · small btns" />
        <ElevationTile elevation="raised" label="raised" desc="cards · sidebar" />
        <ElevationTile elevation="raisedLg" label="raisedLg" desc="panels · nav" />
        <ElevationTile elevation="raisedXl" label="raisedXl" desc="hero cards" />
        <ElevationTile elevation="insetXs" label="inset xs" desc="tight wells" />
        <ElevationTile elevation="insetSm" label="inset sm" desc="icon tiles" />
        <ElevationTile elevation="insetMd" label="inset md" desc="text fields" />
        <PressDemo />
      </View>
    </Section>
  );
}

// ── §05 Shape ────────────────────────────────────────────────────────────────
const SHAPE_TILES: { name: string; value: number }[] = [
  { name: 'xs', value: radius.xs },
  { name: 'sm', value: radius.sm },
  { name: 'md', value: radius.md },
  { name: 'lg', value: radius.lg },
  { name: 'xl', value: radius.xl },
  { name: 'pill', value: radius.pill },
];

function ShapeSection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="05 — FOUNDATIONS"
      title="Shape"
      description="Six corner-radius steps drive every shape. xs (8) for chips and badges, sm (12) for inputs, md (20) for cards and entry rows, lg (28) for hero panels and avatars, xl (40) for the splash card, pill (999) for buttons and thumbs. The radius is the story — every tile shares one raised-sm shadow."
    >
      <View style={styles.tileWrap}>
        {SHAPE_TILES.map((s) => (
          <View key={s.name} style={styles.shapeTile}>
            <Surface elevation="raisedSm" radius={s.value} style={styles.shapeSurface} />
            <Text style={[typography.caption, { color: theme.textPrimary }]}>{s.name}</Text>
            <Text style={[typography.micro, { color: theme.textSecondary }]}>
              {s.value === 999 ? 'pill' : s.value}
            </Text>
          </View>
        ))}
      </View>
    </Section>
  );
}

// ── §06 Spacing ──────────────────────────────────────────────────────────────
function SpacingSection() {
  const theme = useTheme();
  const steps = Object.entries(spacing) as [string, number][];
  return (
    <Section
      eyebrow="06 — FOUNDATIONS"
      title="Spacing"
      description="Eight steps on a 4px base — s1 (4) through s8 (64). Used two ways: as gap between flex siblings, and as padding inside a container. The smallest steps handle tight chrome (chip gaps, badge padding); the bigger steps shape cards and panels."
    >

      {/* As padding — the gap between the outer well and the inner block is the step */}
      <Text style={[typography.meta, { color: theme.textSecondary }]}>AS PADDING IN A CONTAINER</Text>
      <View style={styles.padWrap}>
        {steps
          .filter(([, value]) => value >= 8) // skip s1 (4) — too tight to read as padding
          .map(([name, value]) => (
            <View key={name} style={styles.padTile}>
              <View style={[styles.padBox, { padding: value, borderColor: theme.border }]}>
                <View style={[styles.padInner, { backgroundColor: theme.accent }]} />
              </View>
              <Text style={[typography.micro, { color: theme.textSecondary }]}>
                {name} · {value}
              </Text>
            </View>
          ))}
      </View>
    </Section>
  );
}

// ── §07 Motion ───────────────────────────────────────────────────────────────
const MOTION: { label: string; desc: string; fn: (v: number) => number; bezier: string }[] = [
  { label: 'Ease-out', desc: 'Natural entrance · modals, sheets', fn: easing.out, bezier: easingPoints.out },
  { label: 'Ease-in-out', desc: 'State changes · theme, filters', fn: easing.inOut, bezier: easingPoints.inOut },
  { label: 'Spring', desc: 'Tactile · FAB tap, toggle flip', fn: easing.spring, bezier: easingPoints.spring },
];

// Demo loop pacing — slow enough to read the curve, with a pause at each end.
const MOTION_DEMO_MS = 700;
const MOTION_PAUSE_MS = 500;

// A track whose dot loops the easing curve back and forth continuously.
function MotionTile({
  label,
  desc,
  fn,
  bezier,
}: {
  label: string;
  desc: string;
  fn: (v: number) => number;
  bezier: string;
}) {
  const theme = useTheme();
  const anim = useAnimatedValue(0);
  const [trackW, setTrackW] = useState(0);

  useEffect(() => {
    // 0 → 1 (pause) → 0 (pause), forever. Each leg uses this tile's easing.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: MOTION_DEMO_MS, easing: fn, useNativeDriver: true }),
        Animated.delay(MOTION_PAUSE_MS),
        Animated.timing(anim, { toValue: 0, duration: MOTION_DEMO_MS, easing: fn, useNativeDriver: true }),
        Animated.delay(MOTION_PAUSE_MS),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim, fn]);

  // travel = track width − dot(16) − padding(4·2). Interpolation reads the
  // measured width; the value just loops 0↔1 independent of it.
  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, trackW - 24)] });

  return (
    <Surface elevation="raised" radius={radius.md} style={styles.motionTile}>
      <View style={styles.motionHeader}>
        <Text style={[typography.label, { color: theme.textPrimary }]}>{label}</Text>
        <Text style={[typography.caption, { color: theme.textSecondary }]}>{desc}</Text>
      </View>
      <View
        onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
        style={[styles.motionTrack, { backgroundColor: theme.background }]}
      >
        <Animated.View
          style={[styles.motionDot, { backgroundColor: theme.accent, transform: [{ translateX }] }]}
        />
      </View>
      <Text style={[typography.mono, { color: theme.textSecondary }]}>{bezier}</Text>
    </Surface>
  );
}

function MotionSection() {
  return (
    <Section
      eyebrow="07 — FOUNDATIONS"
      title="Motion"
      description="Three easing curves for everything in Hundi. Ease-out for natural entrances (modals, sheets), ease-in-out for state changes (theme flip, filters), spring for tactile moments (FAB tap, toggle flip). Durations: fast 150ms for taps, standard 220ms for layout, slow 360ms for hero entrances. Each track loops the curve back and forth — watch Spring overshoot the ends."
    >
      {MOTION.map((m) => (
        <MotionTile key={m.label} {...m} />
      ))}
    </Section>
  );
}

// ── §08 Iconography ──────────────────────────────────────────────────────────
// Material Symbols Rounded ligatures (the name IS the glyph).
const ICONS: string[] = [
  'home', 'arrow_downward', 'arrow_upward', 'savings', 'trending_up', 'search',
  'notifications', 'settings', 'bolt', 'calendar_month', 'check', 'add',
  'close', 'edit', 'delete', 'download',
];

function IconographySection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="08 — FOUNDATIONS"
      title="Iconography"
      description="Material Symbols Rounded — softer corners that harmonise with the neumorphic curves. Free from Google, huge coverage, an Android-native feel. The icon name IS the glyph (rendered via ligatures)."
    >
      <View style={styles.iconWrap}>
        {ICONS.map((name) => (
          <Surface key={name} elevation="insetSm" radius={radius.sm} style={styles.iconTile}>
            <Icon name={name} size={24} color={theme.textPrimary} />
            <Text style={[typography.micro, { color: theme.textSecondary }]}>{name}</Text>
          </Surface>
        ))}
      </View>
    </Section>
  );
}

// ── §09 Logo ─────────────────────────────────────────────────────────────────
const LOGO_SIZES: LogoSize[] = ['xs', 'sm', 'md', 'lg'];

function LogoSection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="09 — FOUNDATIONS"
      title="Logo"
      description="Three pills, one mark — spent red, invested indigo, saved gold — in width ratio 60:36:24. Every gradient draws from the same semantic palette, so a tweak to the brand colors updates the logo everywhere. Capsule radius scales with each pill's width."
    >
      <View style={styles.logoRow}>
        {LOGO_SIZES.map((s) => (
          <View key={s} style={styles.logoItem}>
            <Logo size={s} />
            <Text style={[typography.micro, { color: theme.textSecondary }]}>{s}</Text>
          </View>
        ))}
      </View>
    </Section>
  );
}

// ── §10 Buttons ──────────────────────────────────────────────────────────────
const BUTTON_VARIANTS: { variant: ButtonVariant; label: string }[] = [
  { variant: 'primary', label: 'Primary' },
  { variant: 'secondary', label: 'Secondary' },
  { variant: 'danger', label: 'Danger' },
  { variant: 'ghost', label: 'Ghost' },
];

function ButtonsSection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="10 — ACTIONS"
      title="Buttons"
      description="Four variants — Primary (gradient + indigo glow), Secondary (raised neumorphic), Danger (raised + red label), Ghost (no chrome). Three sizes — sm 32, md 44, lg 56. All pill-shaped, each with its own press feedback."
    >
      <Text style={[typography.meta, { color: theme.textSecondary }]}>ALL VARIANTS × SIZES</Text>
      {BUTTON_VARIANTS.map(({ variant, label }) => (
        <View key={variant} style={styles.btnRow}>
          <Button variant={variant} size="sm" label={label} />
          <Button variant={variant} size="md" label={label} />
          <Button variant={variant} size="lg" label={label} />
        </View>
      ))}
      <Text style={[typography.meta, { color: theme.textSecondary }]}>WITH ICON (MD)</Text>
      <View style={styles.btnRow}>
        {BUTTON_VARIANTS.map(({ variant, label }) => (
          <Button key={variant} variant={variant} label={label} icon="add" />
        ))}
      </View>
      <Text style={[typography.meta, { color: theme.textSecondary }]}>DISABLED (MD)</Text>
      <View style={styles.btnRow}>
        {BUTTON_VARIANTS.map(({ variant, label }) => (
          <Button key={variant} variant={variant} label={label} disabled />
        ))}
      </View>
    </Section>
  );
}

// ── §11 Icon Buttons ─────────────────────────────────────────────────────────
const ICBTN_SIZES: IconButtonSize[] = ['xxs', 'xs', 'sm', 'md', 'lg'];
const ICBTN_SIZE_PX: Record<IconButtonSize, number> = { xxs: 28, xs: 36, sm: 40, md: 48, lg: 56 };

// One sized button with its "xxs · 28 px" label below (columns bottom-aligned).
function IcbtnColumn({
  name,
  size,
  variant,
}: {
  name: string;
  size: IconButtonSize;
  variant: 'standard' | 'filled';
}) {
  const theme = useTheme();
  return (
    <View style={styles.icbtnCol}>
      <IconButton name={name} size={size} variant={variant} />
      <Text style={[typography.micro, { color: theme.textSecondary }]}>
        {size} · {ICBTN_SIZE_PX[size]} px
      </Text>
    </View>
  );
}

function IconButtonsSection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="11 — ACTIONS"
      title="Icon Buttons"
      description="Circular tap targets — three variants and five diameters. Standard (raised, low-priority actions), Filled (gradient, the one primary action), Toggle (self-managed pin/bookmark/favorite). Sizes xxs 28 → lg 56; icon ≈ 42% of the diameter."
    >
      <Text style={[typography.meta, { color: theme.textSecondary }]}>STANDARD + FILLED × SIZES</Text>
      <View style={styles.icbtnMatrixRow}>
        {ICBTN_SIZES.map((s) => (
          <IcbtnColumn key={s} name="search" size={s} variant="standard" />
        ))}
      </View>
      <View style={styles.icbtnMatrixRow}>
        {ICBTN_SIZES.map((s) => (
          <IcbtnColumn key={s} name="add" size={s} variant="filled" />
        ))}
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>TOGGLE (MD)</Text>
      <View style={styles.icbtnRow}>
        <IconButton name="bookmark" variant="toggle" />
        <IconButton name="favorite" variant="toggle" defaultSelected />
        <IconButton name="notifications" variant="toggle" />
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>DISABLED (MD)</Text>
      <View style={styles.icbtnRow}>
        <IconButton name="search" variant="standard" disabled />
        <IconButton name="add" variant="filled" disabled />
      </View>
    </Section>
  );
}

// ── §12 FAB ──────────────────────────────────────────────────────────────────
const FAB_REGULAR_PX: Record<FabSize, string> = { sm: 'sm · 44 px', md: 'md · 60 px', lg: 'lg · 80 px' };
const FAB_EXT_PX: Record<FabSize, string> = {
  sm: 'sm · 48 px tall',
  md: 'md · 56 px tall',
  lg: 'lg · 64 px tall',
};
const FAB_SIZES: FabSize[] = ['sm', 'md', 'lg'];

// A FAB (regular or extended) with its size label below; columns bottom-aligned.
function FabColumn({ size, label, extended }: { size: FabSize; label: string; extended?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.fabCol}>
      <Fab icon="add" size={size} label={extended ? 'Quick Add' : undefined} />
      <Text style={[typography.micro, { color: theme.textSecondary }]}>{label}</Text>
    </View>
  );
}

function FabSection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="12 — ACTIONS"
      title="FAB"
      description="Floating action button. Regular (circular, icon-only) for the global '+' trigger; Extended (pill with icon + label) when the action needs context. Three sizes; always gradient-filled with an indigo glow that lifts it off the scaffold."
    >
      <Text style={[typography.meta, { color: theme.textSecondary }]}>REGULAR FAB × SIZES</Text>
      <View style={styles.fabMatrixRow}>
        {FAB_SIZES.map((s) => (
          <FabColumn key={s} size={s} label={FAB_REGULAR_PX[s]} />
        ))}
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>EXTENDED FAB × SIZES</Text>
      <View style={styles.fabMatrixRow}>
        {FAB_SIZES.map((s) => (
          <FabColumn key={s} size={s} label={FAB_EXT_PX[s]} extended />
        ))}
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>FAB MENU · TAP TO OPEN</Text>
      <FabMenu
        items={[
          { icon: 'trending_up', label: 'Investment' },
          { icon: 'money_bag', label: 'Savings' },
          { icon: 'shopping_bag', label: 'Expense' },
        ]}
      />
    </Section>
  );
}

// ── §25 Dividers ─────────────────────────────────────────────────────────────
// A small labelled wrapper for showcase rows (e.g. "Full-width").
function VariantLabel({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text style={[typography.labelSm, { color: theme.textSecondary }]}>{children}</Text>
  );
}

function DemoText({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={[typography.body, { color: theme.textSecondary }]}>{children}</Text>;
}

function DividersSection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="25 — ALL OTHER"
      title="Dividers"
      description={
        'Four M3 divider variants (full-width, inset, middle, vertical) plus Hundi’s labelled-divider pattern used for "or" separators and date-group headers.'
      }
    >
      <Text style={[typography.meta, { color: theme.textSecondary }]}>VARIANTS</Text>

      <View style={styles.dividerGroup}>
        <VariantLabel>Full-width</VariantLabel>
        <DemoText>Section A</DemoText>
        <Divider />
        <DemoText>Section B</DemoText>
      </View>

      <View style={styles.dividerGroup}>
        <VariantLabel>Inset · 16 px left</VariantLabel>
        <DemoText>List item one</DemoText>
        <Divider inset="left" />
        <DemoText>List item two</DemoText>
      </View>

      <View style={styles.dividerGroup}>
        <VariantLabel>Middle · 16 px both sides</VariantLabel>
        <DemoText>Group one</DemoText>
        <Divider inset="middle" />
        <DemoText>Group two</DemoText>
      </View>

      <View style={styles.dividerGroup}>
        <VariantLabel>Vertical · between inline content</VariantLabel>
        <View style={styles.vDividerRow}>
          <DemoText>Settings</DemoText>
          <Divider orientation="vertical" />
          <DemoText>Logout</DemoText>
          <Divider orientation="vertical" />
          <DemoText>Help</DemoText>
        </View>
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>HUNDI PATTERNS</Text>

      <View style={styles.dividerGroup}>
        <VariantLabel>Labelled · &quot;or&quot; between options</VariantLabel>
        <Divider label="OR" />
      </View>

      <View style={styles.dividerGroup}>
        <VariantLabel>Labelled · date group header</VariantLabel>
        <Divider label="APRIL 2026" />
      </View>
    </Section>
  );
}

// ── §26 List items ───────────────────────────────────────────────────────────
function ListItemsSection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="26 — ALL OTHER"
      title="List items"
      description="Generic neumorphic list rows. 1-line, 2-line, and 3-line variants. Selected (accent-tinted backdrop) and disabled (opacity) states. The Hundi entry-row pattern stacks 2-line rows inside a raised card with hairline dividers. Detail screens list read-only facts as label-over-value detail rows."
    >
      <Text style={[typography.meta, { color: theme.textSecondary }]}>VARIANTS</Text>

      <View style={styles.listGroup}>
        <VariantLabel>1-line · settings nav</VariantLabel>
        <ListItem icon="notifications" headline="Notifications" chevron onPress={() => {}} />
      </View>

      <View style={styles.listGroup}>
        <VariantLabel>2-line · entry with metadata</VariantLabel>
        <ListItem
          icon="bolt"
          iconColor={theme.red}
          headline="Electricity bill"
          supporting="Bills · GPay · 18 Apr"
          trailing="− ₹2,400"
          trailingColor={theme.red}
          onPress={() => {}}
        />
      </View>

      <View style={styles.listGroup}>
        <VariantLabel>3-line · profile with extended info</VariantLabel>
        <ListItem
          icon="person"
          headline="Aarav Kumar"
          supporting="aarav@example.com"
          supporting2="Member since April 2024"
          chevron
          onPress={() => {}}
        />
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>STATES</Text>

      <View style={styles.listGroup}>
        <VariantLabel>Default</VariantLabel>
        <ListItem icon="bolt" iconColor={theme.red} headline="Electricity bill" supporting="Bills · GPay · 18 Apr" trailing="− ₹2,400" trailingColor={theme.red} />
      </View>

      <View style={styles.listGroup}>
        <VariantLabel>Selected · accent-tinted backdrop</VariantLabel>
        <ListItem icon="bolt" iconColor={theme.red} headline="Electricity bill" supporting="Bills · GPay · 18 Apr" trailing="− ₹2,400" trailingColor={theme.red} selected />
      </View>

      <View style={styles.listGroup}>
        <VariantLabel>Disabled · opacity + inert</VariantLabel>
        <ListItem icon="bolt" iconColor={theme.red} headline="Electricity bill" supporting="Bills · GPay · 18 Apr" trailing="− ₹2,400" trailingColor={theme.red} disabled />
      </View>

      <View style={styles.listGroup}>
        <VariantLabel>Action needed · amber-stroked raised card (Home G3ow2P)</VariantLabel>
        <ListItem
          variant="actionNeeded"
          icon="priority_high"
          headline="Rent · HDFC"
          supporting="Due today · Tap to confirm"
          trailing="₹15,000"
          onPress={() => {}}
        />
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>HUNDI PATTERNS</Text>

      <View style={styles.listGroup}>
        <VariantLabel>Recent entries · raised card with dividers</VariantLabel>
        <Surface elevation="raised" radius={radius.lg} style={styles.entryCard}>
          <ListItem icon="bolt" iconColor={theme.red} headline="Electricity bill" supporting="Bills · GPay · 18 Apr" trailing="− ₹2,400" trailingColor={theme.red} />
          <Divider />
          <ListItem icon="arrow_downward" iconColor={theme.indigo} headline="Gradscaler salary" supporting="Recurring · 1st" trailing="+ ₹45,000" trailingColor={theme.indigo} />
          <Divider />
          <ListItem icon="trending_up" iconColor={theme.indigo} headline="Parag Parikh SIP" supporting="Mutual Fund · 5th" trailing="+ ₹5,000" trailingColor={theme.indigo} />
        </Surface>
      </View>

      <SubLabel>DETAIL ROWS · FACT (SEMIBOLD) AND PROSE (NOTE)</SubLabel>
      <View style={{ gap: spacing.s4 }}>
        <DetailRow label="GOAL" value="₹50,000" />
        <DetailRow label="RECURRING" value="Repeats monthly on the 5th" />
        <DetailRow label="NOTE" value="Birthday gift for Maa, bought from the Diwali sale." prose />
      </View>
    </Section>
  );
}

// ── §15 Progress ─────────────────────────────────────────────────────────────
const PROGRESS_BARS: { label: string; value: number; variant: ProgressVariant }[] = [
  { label: 'NORMAL · 60%', value: 0.6, variant: 'normal' },
  { label: 'WARNING · 85%', value: 0.85, variant: 'warn' },
  { label: 'OVER BUDGET · 110%', value: 1.1, variant: 'over' },
  { label: 'GOAL REACHED · 100%', value: 1, variant: 'goal' },
];

// Ring color states — 100px rings with a "NN%" center label.
const PROGRESS_RINGS: { label: string; value: number; variant: ProgressVariant }[] = [
  { label: 'NORMAL', value: 0.6, variant: 'normal' },
  { label: 'WARNING', value: 0.85, variant: 'warn' },
  { label: 'OVER BUDGET', value: 1.1, variant: 'over' },
  { label: 'GOAL REACHED', value: 1, variant: 'goal' },
];

function ProgressSection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="15 — LOADING & PROGRESS"
      title="Progress"
      description="Determinate progress in two shapes — linear bar and circular ring. Both are inset wells with a gradient fill that sweeps to express completion. Color carries the meaning, not the percentage: 100% can be a celebration (goal reached) or an alarm (over budget) depending on the gradient applied."
    >
      <Text style={[typography.meta, { color: theme.textSecondary }]}>RING · HERO</Text>
      <View style={styles.ringHeroWrap}>
        <ProgressRing value={0.52} size={240}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>PROGRESS</Text>
          <Text style={[typography.number, { color: theme.textPrimary }]}>52%</Text>
          <Text style={[typography.body, { color: theme.textSecondary }]}>complete</Text>
        </ProgressRing>
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>RING · COLOR STATES</Text>
      <View style={styles.ringStateRow}>
        {PROGRESS_RINGS.map((r) => (
          <View key={r.label} style={styles.ringStateCol}>
            <ProgressRing value={r.value} variant={r.variant} />
            <Text style={[typography.overline, { color: theme.textPrimary }]}>{r.label}</Text>
          </View>
        ))}
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>LINEAR · TRIP TO GOA · 68%</Text>
      <View style={styles.progressCol}>
        <ProgressBar value={0.68} />
        <Text style={[typography.caption, { color: theme.textSecondary }]}>
          ₹10,200 of ₹15,000 · 4 months in
        </Text>
      </View>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>LINEAR · COLOR STATES</Text>
      {PROGRESS_BARS.map((b) => (
        <View key={b.label} style={styles.progressCol}>
          <Text style={[typography.overline, { color: theme.textPrimary }]}>{b.label}</Text>
          <ProgressBar value={b.value} variant={b.variant} />
        </View>
      ))}
    </Section>
  );
}

// ── §21 Cards ────────────────────────────────────────────────────────────────
// A column of text the variant cards wrap — shows Card is just a container.
function CardCopy({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  const theme = useTheme();
  return (
    <View style={styles.cardCopy}>
      <Text style={[typography.overline, { color: theme.textSecondary }]}>{eyebrow}</Text>
      <Text style={[typography.h3, { color: theme.textPrimary }]}>{title}</Text>
      <Text style={[typography.caption, { color: theme.textSecondary }]}>{body}</Text>
    </View>
  );
}

function CardsSection() {
  const theme = useTheme();
  return (
    <Section
      eyebrow="21 — SURFACE"
      title="Cards"
      description="Generic card surfaces with Hundi's depth contract — every card is raised, outlined, or inset. Card is a pure container: it owns the shell (fill, border, shadow) and nothing else. The caller passes children — a column of text, a row of stats — and owns their layout."
    >
      <Text style={[typography.meta, { color: theme.textSecondary }]}>VARIANTS · WRAPPING A TEXT COLUMN</Text>
      <Card variant="elevated">
        <CardCopy eyebrow="ELEVATED" title="Default raised card" body="Used for summaries, stats, entries." />
      </Card>
      <Card variant="outlined">
        <CardCopy eyebrow="OUTLINED" title="Subtle border" body="When stacking in dense lists." />
      </Card>
      <Card variant="filled">
        <CardCopy
          eyebrow="FILLED (INSET)"
          title="Recessed surface"
          body={'For "container-in-container" layouts.'}
        />
      </Card>
      {/* Accent — white-on-gradient content is caller-owned (mirrors .pen TEfGN). */}
      <Card variant="accent">
        <View style={{ gap: spacing.s3 }}>
          <Text style={[typography.overline, { color: '#FFFFFFE6', letterSpacing: 0.5 }]}>ACCENT (HERO)</Text>
          <Text style={[typography.h3, { color: '#FFFFFF' }]}>Highlight surface</Text>
          <Text style={[typography.caption, { color: '#FFFFFFE6' }]}>
            For income CTAs, celebrations, hero moments.
          </Text>
        </View>
      </Card>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>WRAPPING A ROW · ICON + LABEL + VALUE</Text>
      <Card variant="elevated">
        <View style={styles.cardRow}>
          <View style={[styles.cardRowIcon, { backgroundColor: theme.background }]}>
            <Icon name="bolt" size={20} color={theme.red} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[typography.label, { color: theme.textPrimary }]}>Electricity bill</Text>
            <Text style={[typography.caption, { color: theme.textSecondary }]}>Bills · 18 Apr</Text>
          </View>
          <Text style={[typography.h4, { color: theme.red }]}>− ₹2,400</Text>
        </View>
      </Card>

      <Text style={[typography.meta, { color: theme.textSecondary }]}>ELEVATION OVERRIDE · raisedSm / insetMd</Text>
      <View style={styles.statRow}>
        <Card variant="elevated" elevation="raisedSm" style={{ flex: 1 }}>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>raisedSm</Text>
        </Card>
        <Card variant="elevated" elevation="insetMd" style={{ flex: 1 }}>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>insetMd</Text>
        </Card>
      </View>
    </Section>
  );
}

// ── §33 Banners ──────────────────────────────────────────────────────────────
function BannersSection() {
  return (
    <Section
      eyebrow="33 — NOT IN M3"
      title="Banners"
      description="Inline messages for system state — info, warnings, success, and danger. Neumorphic raised card with an inset circular icon tile. Icon color carries the semantic weight."
    >
      <Banner
        variant="info"
        title="Your salary is expected tomorrow"
        body="Gradscaler · ₹45,000 · due 20 April. You'll get a confirmation popup on the day."
      />
      <Banner
        variant="warn"
        title="You've used 80% of your expense budget"
        body="₹57,600 of ₹72,000 spent this cycle. ₹14,400 remaining until next salary."
      />
      <Banner
        variant="success"
        title="Backup exported"
        body="hundi_2026-04-18.json saved to Downloads."
      />
      <Banner
        variant="danger"
        title="Piggy bank deduction might fail"
        body={'Your expense budget won’t cover the ₹1,500 scheduled for "Trip to Goa" tomorrow.'}
      />
    </Section>
  );
}

// ── App update ───────────────────────────────────────────────────────────────
// Every step of the in-app update, rendered from the real copy with inert actions.
const DEMO_RELEASE = { version: '1.0.6', url: '' };
const UPDATE_DEMO_PHASES: { name: string; phase: UpdatePhase }[] = [
  { name: 'AVAILABLE', phase: { kind: 'idle' } },
  { name: 'PREPARING', phase: { kind: 'preparing', release: DEMO_RELEASE } },
  { name: 'DOWNLOADING', phase: { kind: 'downloading', release: DEMO_RELEASE, bytesWritten: 24_100_000, totalBytes: 57_500_000 } },
  { name: 'READY', phase: { kind: 'ready', release: DEMO_RELEASE, installTried: false } },
  { name: 'INSTALLING', phase: { kind: 'installing', release: DEMO_RELEASE } },
  { name: 'FAILED', phase: { kind: 'failed', release: DEMO_RELEASE, reason: 'download' } },
];
const ignorePress = () => {};

function AppUpdateSection() {
  return (
    <Section
      eyebrow="NOT IN M3"
      title="App update"
      description="The Notification Center's card and Settings' row for each step of an in-app update. Both read one shared state, so they always show the same step."
    >
      {UPDATE_DEMO_PHASES.map(({ name, phase }) => {
        const view = describeUpdate({ release: DEMO_RELEASE, phase });
        return (
          <View key={name} style={{ gap: spacing.s3 }}>
            <SubLabel>{name}</SubLabel>
            <UpdateCard view={view} onStart={ignorePress} onCancel={ignorePress} onOpenInBrowser={ignorePress} onSkip={ignorePress} />
            <Card>
              <UpdateRow view={view} onStart={ignorePress} onCancel={ignorePress} onOpenInBrowser={ignorePress} />
            </Card>
          </View>
        );
      })}
    </Section>
  );
}

// ── §32 Text fields ──────────────────────────────────────────────────────────
// A sub-group heading inside a section (mirrors the .pen "STATES" / "ANATOMY
// VARIANTS" sublabels — meta caps with wide tracking).
function SubLabel({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={[typography.meta, { color: theme.textSecondary }]}>{children}</Text>;
}

function TextFieldsSection() {
  const [name, setName] = useState('Devansh Raj');
  const [amount, setAmount] = useState('45,000');
  const [note, setNote] = useState('');
  const [reveal, setReveal] = useState(false);

  return (
    <Section
      eyebrow="32 — ALL OTHER"
      title="Text fields"
      description="Single-line and multiline inset neumorphic fields. Pill radius for short inputs, lg radius for multiline. Accent focus ring + glow on focus, red ring + helper text on error, 40% opacity on disabled. The well wraps a live TextInput — these are actually editable."
    >
      <SubLabel>STATES</SubLabel>
      <TextField label="DEFAULT" placeholder="Your name" />
      <TextField label="FILLED" value={name} onChangeText={setName} />
      <TextField label="FOCUSED" placeholder="Your name" state="focused" />
      <TextField
        label="ERROR"
        value="9"
        error="Please enter a valid age (18–99)"
        keyboardType="number-pad"
      />
      <TextField label="DISABLED" placeholder="Not editable" state="disabled" />

      <SubLabel>ANATOMY VARIANTS</SubLabel>
      <TextField label="LEADING ICON" placeholder="Select a date" leadingIcon="calendar_month" />
      <TextField
        label="TRAILING ICON"
        value="flutter_neumorphic"
        secureTextEntry={!reveal}
        trailingIcon={reveal ? 'visibility' : 'visibility_off'}
        onTrailingPress={() => setReveal((r) => !r)}
      />
      <TextField
        label="PREFIX TEXT"
        prefix="₹"
        value={amount}
        // Dogfoods the shared money-field formatter (grouping + up to 2 decimals).
        onChangeText={(text) => setAmount((prev) => formatMoneyInput(text, prev))}
        helper="Take-home, not CTC"
        keyboardType={MONEY_KEYBOARD}
      />
      <TextField label="SUFFIX TEXT" suffix="%" placeholder="30" keyboardType="number-pad" />
      <TextField label="MULTILINE" placeholder="Add a note…" value={note} onChangeText={setNote} multiline />

      <SubLabel>MODAL · RECTANGULAR FORM FIELD</SubLabel>
      <TextField label="DISPLAY NAME" placeholder="Aarav" modal />
    </Section>
  );
}

// ── §14 Date picker ──────────────────────────────────────────────────────────
function DatePickerSection() {
  // Two independent fields so picking one doesn't move the other.
  const [received, setReceived] = useState(new Date());
  const [backdated, setBackdated] = useState(new Date(2026, 4, 18)); // May 18 2026

  return (
    <Section
      eyebrow="14 — DATE & TIME"
      title="Date picker"
      description="A labeled inset date pill with a raised trailing calendar button. Tapping the field opens the modal calendar — M3 modal-picker anatomy (headline, month pagination, 36px day grid, Cancel/OK) in neumorphic dress. Today reads accent; the staged pick fills with the indigo gradient and only commits on OK."
    >
      <SubLabel>FIELD · TAP TO OPEN THE CALENDAR</SubLabel>
      <DateField label="DATE RECEIVED" value={received} onChange={setReceived} />
      <SubLabel>BACKDATED VALUE</SubLabel>
      <DateField label="DATE OF EXPENSE" value={backdated} onChange={setBackdated} />
    </Section>
  );
}

// ── §29 Switch ───────────────────────────────────────────────────────────────
function SwitchSection() {
  const theme = useTheme();
  const [recurring, setRecurring] = useState(true);
  const [quiet, setQuiet] = useState(false);

  return (
    <Section
      eyebrow="29 — SELECTION"
      title="Switch"
      description="An inset pill track with a raised 24px thumb that springs across and fills with the accent gradient when on. Disabled dims to 50% and goes inert."
    >
      <SubLabel>STATES · TAP TO FLIP</SubLabel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s4 }}>
        <Switch value={recurring} onValueChange={setRecurring} />
        <Switch value={quiet} onValueChange={setQuiet} />
      </View>
      <SubLabel>DISABLED</SubLabel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s4 }}>
        <Switch value={false} disabled />
        <Switch value disabled />
      </View>
      <SubLabel>IN A SETTINGS ROW</SubLabel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[typography.body, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
            Recurring
          </Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>
            Repeats every month on this date
          </Text>
        </View>
        <Switch value={recurring} onValueChange={setRecurring} />
      </View>
    </Section>
  );
}

// ── §35 Stepper ──────────────────────────────────────────────────────────────
function StepperSection() {
  const steps = ['Profile', 'Income', 'Split', 'Done'];
  return (
    <Section
      eyebrow="35 — NOT IN M3"
      title="Stepper"
      description="3–4 step progress dots joined by connector lines. Completed steps show a solid accent dot with a check, the current step a gradient dot with its number, and pending steps an inset well. Used for onboarding flows."
    >
      <SubLabel>STEP 3 OF 4 · CURRENT = SPLIT</SubLabel>
      <Stepper steps={steps} current={2} />
      <SubLabel>STEP 1 OF 4 · CURRENT = PROFILE</SubLabel>
      <Stepper steps={steps} current={0} />
    </Section>
  );
}

// ── §23 Chips ────────────────────────────────────────────────────────────────
// Demo options for the labeled ChipGroup (the entry-form / confirm-popup picker).
const GROUP_OPTIONS = [
  { id: 1, name: 'Food', icon: 'restaurant' },
  { id: 2, name: 'Rent', icon: 'home' },
  { id: 3, name: 'Travel', icon: 'flight' },
];

const FILTER_CHIPS: { label: string; dot: keyof Pick<ThemeColors, 'red' | 'emerald' | 'indigo' | 'amber'> }[] = [
  { label: 'Spent', dot: 'red' },
  { label: 'Income', dot: 'emerald' },
  { label: 'Invested', dot: 'indigo' },
  { label: 'Saved', dot: 'amber' },
];

function ChipsSection() {
  const theme = useTheme();
  // Selection-chip group: which category is picked (single-select demo).
  const [picked, setPicked] = useState('Food');
  // Filter-chip group: which bucket dots are toggled on (multi-select demo).
  const [filters, setFilters] = useState<string[]>(['Income']);
  // ChipGroup demo: starts empty so the REQUIRED error caption shows until a pick.
  const [groupPick, setGroupPick] = useState<string | null>(null);
  const toggleFilter = (label: string) =>
    setFilters((f) => (f.includes(label) ? f.filter((x) => x !== label) : [...f, label]));

  return (
    <Section
      eyebrow="23 — SELECTION"
      title="Chips"
      description="Pill-shaped tags — Hundi's neumorphic take on M3's chip family. One control, four variants: filter (toggleable, raised when off / gradient when on), assist (one-shot CTA), input (inset surface holding a selected fact, with a close ×), and suggestion (label-only proposal). Plus Hundi-specific patterns: bucket filters with leading color dots, category pickers, and active filter tags."
    >
      {/* VARIANTS — assist, filter, input, suggestion, add. Chip has no `filter`/
          `assist`/`input`/`suggestion` enum; those M3 roles map onto the real
          props (default + selected / trailing close / icon / add variant). */}
      <SubLabel>VARIANTS</SubLabel>
      <View style={styles.chipRow}>
        <Chip label="Add to calendar" icon="event" onPress={() => {}} />
        <Chip label="Last 30 days" trailing="dropdown" selected onPress={() => {}} />
        <Chip label="Food" variant="inset" trailing="close" onClose={() => {}} />
        <Chip label="Looks like a bill?" onPress={() => {}} />
        <Chip label="Add category" icon="add" variant="add" onPress={() => {}} />
      </View>

      <SubLabel>SELECTION CHIPS · TAP TO PICK</SubLabel>
      <View style={styles.chipRow}>
        <Chip
          label="Food"
          icon="restaurant"
          selected={picked === 'Food'}
          onPress={() => setPicked('Food')}
        />
        <Chip label="Home" selected={picked === 'Home'} onPress={() => setPicked('Home')} />
        <Chip label="Travel" icon="flight" selected={picked === 'Travel'} onPress={() => setPicked('Travel')} />
        <Chip label="Bills" selected={picked === 'Bills'} onPress={() => setPicked('Bills')} />
      </View>

      <SubLabel>CHIP GROUP · REQUIRED (ERROR UNTIL PICKED)</SubLabel>
      <ChipGroup
        label="EXPENSE CATEGORY"
        options={GROUP_OPTIONS}
        value={groupPick}
        onPick={setGroupPick}
        onAdd={() => {}}
        error={groupPick == null ? 'Pick a category' : undefined}
      />

      <SubLabel>INFO CHIPS</SubLabel>
      <View style={styles.chipRow}>
        <Chip label="Info" icon="info" variant="inset" />
        <Chip label="Info" icon="info" variant="lifted" />
      </View>

      <SubLabel>FILTER STATES · TAP TO TOGGLE</SubLabel>
      <View style={styles.chipRow}>
        {FILTER_CHIPS.map((c) => (
          <Chip
            key={c.label}
            label={c.label}
            dotColor={theme[c.dot]}
            selected={filters.includes(c.label)}
            onPress={() => toggleFilter(c.label)}
          />
        ))}
        <Chip label="Disabled" dotColor={theme.indigo} disabled />
      </View>
    </Section>
  );
}

// ── §22 Checkbox & Radio ─────────────────────────────────────────────────────
// CHECKBOX: a parent row whose tri-state derives from its children — true when
// all checked, false when none, 'indeterminate' when mixed (M3 semantics).
// Toggling the parent checks/unchecks every child. RADIO: a single-select group
// sharing one picked value.
const CHECKBOX_CHILDREN: { key: string; label: string }[] = [
  { key: 'food', label: 'Food & Dining' },
  { key: 'transport', label: 'Transport' },
  { key: 'bills', label: 'Bills & Utilities' },
];

function SelectionSection() {
  // Each child's checked state; parent derives from these.
  const [childChecked, setChildChecked] = useState<Record<string, boolean>>({
    food: true,
    transport: false,
    bills: false,
  });
  const checkedCount = CHECKBOX_CHILDREN.filter((c) => childChecked[c.key]).length;
  // Parent tri-state: all → true, none → false, some → 'indeterminate'.
  const parentValue: boolean | 'indeterminate' =
    checkedCount === CHECKBOX_CHILDREN.length ? true : checkedCount === 0 ? false : 'indeterminate';

  const setAll = (next: boolean) =>
    setChildChecked(Object.fromEntries(CHECKBOX_CHILDREN.map((c) => [c.key, next])));
  const setOne = (key: string, next: boolean) =>
    setChildChecked((prev) => ({ ...prev, [key]: next }));

  // Single-select radio group.
  const [picked, setPicked] = useState('weekly');

  return (
    <Section
      eyebrow="22 — SELECTION"
      title="Checkbox & Radio"
      description="Single-choice (radio) and multi-choice (checkbox) selection. Checkboxes follow M3 tri-state semantics — parent rows go indeterminate when child selections are mixed. Selected boxes use a gradient surface with a glow; unselected boxes are inset wells. Radios share the well, with a gradient dot fading in when picked."
    >
      <SubLabel>CHECKBOX · TRI-STATE PARENT + CHILDREN</SubLabel>
      <View style={styles.selectionGroup}>
        <Checkbox
          value={parentValue}
          onChange={setAll}
          label="All categories"
          helper="Toggles every child below"
        />
        <View style={styles.checkboxChildren}>
          {CHECKBOX_CHILDREN.map((c) => (
            <Checkbox
              key={c.key}
              value={!!childChecked[c.key]}
              onChange={(next) => setOne(c.key, next)}
              label={c.label}
            />
          ))}
        </View>
      </View>

      <SubLabel>RADIO · SINGLE-CHOICE GROUP</SubLabel>
      <View style={styles.selectionGroup}>
        <Radio
          selected={picked === 'weekly'}
          onPress={() => setPicked('weekly')}
          title="Weekly"
          helper="Remind me every Monday"
        />
        <Radio
          selected={picked === 'monthly'}
          onPress={() => setPicked('monthly')}
          title="Monthly"
          helper="Remind me on salary day"
        />
      </View>
    </Section>
  );
}

// ── §24 Dialogs ──────────────────────────────────────────────────────────────
// Dialogs are modal overlays, so each variant is opened by its own trigger
// Button toggling local state — mirrors §18 Bottom sheet's dogfooding approach.
function DialogsSection() {
  const [basic, setBasic] = useState(false);
  const [iconLed, setIconLed] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [noDivider, setNoDivider] = useState(false);
  const [withDivider, setWithDivider] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [changeSplit, setChangeSplit] = useState(false);

  // Full-screen form fields (real, editable inputs in the scrolling body).
  const [profileName, setProfileName] = useState('Aarav Kumar');
  const [profileEmail, setProfileEmail] = useState('aarav@example.com');

  // Change-split radio group inside the dialog body.
  const [splitMode, setSplitMode] = useState('retroactive');

  return (
    <Section
      eyebrow="24 — COMMUNICATION"
      title="Dialogs"
      description="Modal cards that pause the flow for a confirmation or short task. Three M3 variants — basic (title + body + actions), icon-led (warning glyph above the headline), full-screen (app-bar + multi-input task) — plus the Hundi-specific delete and change-split confirmations. Every shell is a raised neumorphic card with optional 1 px divider above the action row for scrollable content."
    >
      <SubLabel>VARIANTS</SubLabel>
      <View style={styles.btnRow}>
        <Button label="Basic" variant="secondary" onPress={() => setBasic(true)} />
        <Button label="Icon-led" variant="secondary" onPress={() => setIconLed(true)} />
        <Button label="Full-screen" variant="secondary" onPress={() => setFullScreen(true)} />
      </View>

      <SubLabel>STATES</SubLabel>
      <View style={styles.btnRow}>
        <Button label="Without divider" variant="secondary" onPress={() => setNoDivider(true)} />
        <Button label="With divider" variant="secondary" onPress={() => setWithDivider(true)} />
      </View>

      <SubLabel>HUNDI PATTERNS</SubLabel>
      <View style={styles.btnRow}>
        <Button label="Delete confirm" variant="secondary" onPress={() => setDeleteConfirm(true)} />
        <Button label="Change split" variant="secondary" onPress={() => setChangeSplit(true)} />
      </View>

      {/* Basic — title + body + cancel/save. */}
      <Dialog
        visible={basic}
        onClose={() => setBasic(false)}
        title="Save changes?"
        body="Your changes will be saved to the server."
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setBasic(false) },
          { label: 'Save', variant: 'primary', onPress: () => setBasic(false) },
        ]}
      />

      {/* Icon-led — warning glyph above the headline (auto-centered). */}
      <Dialog
        visible={iconLed}
        onClose={() => setIconLed(false)}
        icon="warning"
        title="Discard changes?"
        body="All unsaved changes will be lost."
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setIconLed(false) },
          { label: 'Discard', variant: 'danger', onPress: () => setIconLed(false) },
        ]}
      />

      {/* Full-screen — app-bar + scrolling form body of real TextFields. */}
      <FullScreenDialog
        visible={fullScreen}
        onClose={() => setFullScreen(false)}
        title="Edit profile"
        onSave={() => setFullScreen(false)}
      >
        <TextField label="DISPLAY NAME" value={profileName} onChangeText={setProfileName} modal />
        <TextField
          label="EMAIL"
          value={profileEmail}
          onChangeText={setProfileEmail}
          keyboardType="email-address"
          modal
        />
      </FullScreenDialog>

      {/* States — same basic content, divider off vs on. */}
      <Dialog
        visible={noDivider}
        onClose={() => setNoDivider(false)}
        title="Save changes?"
        body="Your changes will be saved to the server."
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setNoDivider(false) },
          { label: 'Save', variant: 'primary', onPress: () => setNoDivider(false) },
        ]}
      />
      <Dialog
        visible={withDivider}
        onClose={() => setWithDivider(false)}
        title="Save changes?"
        body="Your changes will be saved to the server."
        divider
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setWithDivider(false) },
          { label: 'Save', variant: 'primary', onPress: () => setWithDivider(false) },
        ]}
      />

      {/* Hundi: delete confirm. */}
      <Dialog
        visible={deleteConfirm}
        onClose={() => setDeleteConfirm(false)}
        title="Delete this entry?"
        body="₹1,200 Food on 18 April will be removed. This can't be undone."
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteConfirm(false) },
          { label: 'Delete', variant: 'danger', onPress: () => setDeleteConfirm(false) },
        ]}
      />

      {/* Hundi: change split — radio rows in the dialog body. */}
      <Dialog
        visible={changeSplit}
        onClose={() => setChangeSplit(false)}
        title="Change split?"
        body="Pick how the new 50-30-20 split applies:"
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setChangeSplit(false) },
          { label: 'Apply', variant: 'primary', onPress: () => setChangeSplit(false) },
        ]}
      >
        <View style={styles.selectionGroup}>
          <Radio
            selected={splitMode === 'retroactive'}
            onPress={() => setSplitMode('retroactive')}
            title="Retroactive"
            helper="Recalculate this cycle's entries"
          />
          <Radio
            selected={splitMode === 'checkpoint'}
            onPress={() => setSplitMode('checkpoint')}
            title="Checkpoint"
            helper="Apply from next salary"
          />
        </View>
      </Dialog>
    </Section>
  );
}

// ── §27 Search ───────────────────────────────────────────────────────────────
// SearchBar manages focus internally; the demo only holds each bar's text value.
// Focus (idle ↔ active ring) is a runtime tap, so ACTIVE is shown as a live,
// tappable bar rather than a forced state.
const SEARCH_RESULTS: { icon: string; label: string; meta: string }[] = [
  { icon: 'bolt', label: 'Electricity bill', meta: 'Bills · 18 Apr' },
  { icon: 'restaurant', label: 'Lunch at Truffles', meta: 'Food · 17 Apr' },
  { icon: 'directions_car', label: 'Ola ride', meta: 'Transport · 16 Apr' },
];

function SearchSection() {
  const theme = useTheme();
  const [idle, setIdle] = useState('');
  const [active, setActive] = useState('');
  const [docked, setDocked] = useState('Food');

  return (
    <Section
      eyebrow="27 — ALL OTHER"
      title="Search"
      description="M3 search bar — pill-shaped neumorphic inset. Three live states: idle (placeholder), active (focused with focus ring), docked (results panel). Disabled at 0.4 opacity."
    >
      <SubLabel>IDLE</SubLabel>
      <SearchBar value={idle} onChangeText={setIdle} />

      <SubLabel>ACTIVE · TAP TO FOCUS</SubLabel>
      <SearchBar value={active} onChangeText={setActive} placeholder="Tap to see the focus ring…" />

      <SubLabel>WITH RESULTS (DOCKED) · TAP TO FOCUS</SubLabel>
      <SearchBar
        value={docked}
        onChangeText={setDocked}
        results={SEARCH_RESULTS.map((r, i) => (
          <View key={r.label}>
            {i > 0 ? <Divider /> : null}
            <ListItem
              icon={r.icon}
              iconColor={theme.textSecondary}
              headline={r.label}
              supporting={r.meta}
              onPress={() => {}}
            />
          </View>
        ))}
      />

      <SubLabel>DISABLED</SubLabel>
      <SearchBar value="" onChangeText={() => {}} disabled />
    </Section>
  );
}

// ── §28 Slider ───────────────────────────────────────────────────────────────
function SliderSection() {
  const [threshold, setThreshold] = useState(80);
  const [rate, setRate] = useState(12);

  return (
    <Section
      eyebrow="28 — ALL OTHER"
      title="Slider"
      description="Custom neumorphic continuous slider — inset pill track with a gradient fill from 0 to the thumb center, and a 24 px raised circular thumb with a 1.5 px accent border ring. Used by Hundi's split setter (income → expense / savings / investment) and budget threshold config."
    >
      <SubLabel>{`BUDGET WARNING THRESHOLD · ${Math.round(threshold)}%`}</SubLabel>
      <Slider value={threshold} onChange={setThreshold} />

      <SubLabel>{`EXPECTED RETURN RATE · ${Math.round(rate)}%`}</SubLabel>
      <Slider value={rate} min={0} max={30} onChange={setRate} />
    </Section>
  );
}

// ── §37 Split setter ─────────────────────────────────────────────────────────
function SplitSetterSection() {
  // Hundi's default 60/20/20 split (E/I/S). The setter keeps the total at 100.
  const [split, setSplit] = useState<Split>({ expenses: 60, investments: 20, savings: 20 });

  return (
    <Section
      eyebrow="37 — HUNDI PATTERNS"
      title="Split setter"
      description="Display the income split as a bar + legend; the setter card's sliders adjust each bucket and always total 100%. Dragging one redistributes the delta across the other two proportionally. Buckets render E → I → S (red / indigo / amber)."
    >
      <SubLabel>DISPLAY · READ-ONLY WITH EDIT AFFORDANCE</SubLabel>
      <SplitLegend value={split} onEdit={() => {}} />

      <SubLabel>SETTER · SLIDERS ADJUST EACH BUCKET, TOTALS 100%</SubLabel>
      <SplitSetter value={split} onChange={setSplit} />
    </Section>
  );
}

// ── §19 App bar ──────────────────────────────────────────────────────────────
function AppBarSection() {
  return (
    <Section
      eyebrow="19 — NAVIGATION"
      title="App bar"
      description="Top-of-screen header — a raised neumorphic card holding an optional leading control, the page title, and a row of trailing actions. Two specimens: a default header with two trailing icon buttons, and a contextual header with a back button + a primary 'Save' action."
    >
      <SubLabel>DEFAULT · TITLE + ACTIONS</SubLabel>
      <AppBar
        title="Home"
        trailingActions={[
          { icon: 'notifications', onPress: () => {} },
          { icon: 'settings', onPress: () => {} },
        ]}
      />

      <SubLabel>CONTEXTUAL · LEADING + SAVE</SubLabel>
      <AppBar title="New expense" onBack={() => {}} primaryAction={{ label: 'Save', onPress: () => {} }} />

      <SubLabel>CONTEXTUAL · LEADING + ACTION ICON</SubLabel>
      <AppBar
        title="New expense"
        onBack={() => {}}
        trailingActions={[{ icon: 'edit', onPress: () => {} }]}
      />
    </Section>
  );
}

// ── §17 Bottom nav ───────────────────────────────────────────────────────────
// The .pen's 5 nav-bar refs (one per active tab) collapse into this single
// component's `active` prop — showcased per-tab below.
const NAV_TABS: NavTab[] = ['home', 'income', 'spend', 'invest', 'save'];

function BottomNavSection() {
  // Interactive default bar — tapping a tab updates the active state.
  const [active, setActive] = useState<NavTab>('home');

  return (
    <Section
      eyebrow="17 — NAVIGATION"
      title="Bottom nav"
      description="Primary navigation bar — a raised pill that houses 5 destinations. The active item becomes an inset well in accent color; inactive items sit flat in muted grey. Designed to anchor the bottom of every primary screen at a 420 px cap so it doesn't sprawl on tablets."
    >
      <SubLabel>NAV BAR ICONS - VARIANT (SELECTED AND UNSELECTED)</SubLabel>
      <BottomNav active={active} onTabPress={setActive} />

      <SubLabel>BAR VARIANTS (PER TAB)</SubLabel>
      {NAV_TABS.map((tab) => (
        <BottomNav key={tab} active={tab} />
      ))}
    </Section>
  );
}

// ── §18 Bottom sheet ─────────────────────────────────────────────────────────
// Expense-entry category picker, the canonical sheet usage. A few category rows
// reuse the shared ListItem; tapping one selects it and closes the sheet. The
// open state is held locally so this dogfoods the real BottomSheet component.
const CATEGORIES: { icon: string; label: string }[] = [
  { icon: 'restaurant', label: 'Food & Dining' },
  { icon: 'directions_car', label: 'Transport' },
  { icon: 'shopping_bag', label: 'Shopping' },
  { icon: 'receipt_long', label: 'Bills & Utilities' },
  { icon: 'medical_services', label: 'Health' },
];

function BottomSheetSection() {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <Section
      eyebrow="18 — CONTAINMENT"
      title="Bottom sheet"
      description="Modal panel that rises from the bottom edge with a drag handle, top-rounded corners, and a raised neumorphic surface. Used for quick pickers and confirmations where the rest of the screen stays in context behind a scrim. Shown here with the category picker used during expense entry."
    >
      <SubLabel>DEFAULT · CATEGORY PICKER</SubLabel>
      <Button
        label={picked ? `Category: ${picked}` : 'Open category picker'}
        variant="secondary"
        icon="category"
        onPress={() => setOpen(true)}
      />

      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Category" scrollable>
        {CATEGORIES.map((c) => (
          <ListItem
            key={c.label}
            icon={c.icon}
            headline={c.label}
            selected={picked === c.label}
            chevron
            onPress={() => {
              setPicked(c.label);
              setOpen(false);
            }}
          />
        ))}
      </BottomSheet>
    </Section>
  );
}

// ── §01 Design philosophy ────────────────────────────────────────────────────
const PRINCIPLES: { n: string; title: string; body: string }[] = [
  {
    n: '01',
    title: 'Soft, not flat',
    body: 'Surfaces are shaped with light — raised for action, inset for input, pressed for state. No harsh borders.',
  },
  {
    n: '02',
    title: 'Amount is hero',
    body: 'The ₹ figure always wins typographic hierarchy. Everything else is label, caption, or context.',
  },
  {
    n: '03',
    title: 'Meaning before color',
    body: 'Red means money leaving, amber means saved, indigo means invested, green means earned. Color is information, not decoration.',
  },
  {
    n: '04',
    title: 'One decision at a time',
    body: 'Popups, confirmations, and forms are single-purpose. Nothing pulls attention in two directions.',
  },
  {
    n: '05',
    title: 'Manual, always',
    body: 'Buttons, toggles, popups — never "smart suggestions." The user confirms everything; the UI language is action-first.',
  },
  {
    n: '06',
    title: 'Culturally rooted',
    body: '₹ symbol, Indian number grouping (lakh/crore), warm indigo — not Silicon Valley blue.',
  },
];

function PhilosophySection() {
  const theme = useTheme();
  return (
    <Section eyebrow="01 — FOUNDATIONS" title="Design philosophy">
      <Text style={[typography.body, { color: theme.textSecondary }]}>
        Hundi is about discipline — paying yourself first, confirming every rupee. The UI should
        feel deliberate and physical, not loud or gamified. Neumorphism fits because surfaces feel
        pressable — every tap earns a recorded entry. Nothing auto-logs; the interface mirrors that.
      </Text>
      <View style={styles.principleGrid}>
        {PRINCIPLES.map((p) => (
          <Surface key={p.n} elevation="raisedSm" radius={radius.md} style={styles.principleCard}>
            <Text style={[typography.meta, { color: theme.accent }]}>PRINCIPLE {p.n}</Text>
            <Text style={[typography.h4, { color: theme.textPrimary }]}>{p.title}</Text>
            <Text style={[typography.body, { color: theme.textSecondary }]}>{p.body}</Text>
          </Surface>
        ))}
      </View>
    </Section>
  );
}

// ── Hero + screen ────────────────────────────────────────────────────────────
function Hero() {
  const theme = useTheme();
  return (
    <View style={styles.hero}>
      <GradientText style={styles.heroTitle}>Hundi UI Kit</GradientText>
      <Text style={[typography.body, { color: theme.textSecondary }]}>
        A Material-scale component library in neumorphic style — the visual source of truth for
        Hundi. Flip your device&apos;s light/dark setting to compare themes.
      </Text>
    </View>
  );
}

// Each section modelled as a FlatList data item so the virtualized list only
// mounts on-screen sections (+ a small buffer) — mirrors Flutter's lazy
// ListView.builder. Order is identical to the previous eager ScrollView.
// No section nests a horizontal ScrollView/FlatList (all use flexWrap Views),
// so there is no nested-VirtualizedList warning to suppress.
type KitSection = { key: string; render: () => React.ReactElement };

const SECTIONS: KitSection[] = [
  { key: 'philosophy', render: () => <PhilosophySection /> },
  { key: 'color', render: () => <ColorSection /> },
  { key: 'typography', render: () => <TypographySection /> },
  { key: 'elevation', render: () => <ElevationSection /> },
  { key: 'shape', render: () => <ShapeSection /> },
  { key: 'spacing', render: () => <SpacingSection /> },
  { key: 'motion', render: () => <MotionSection /> },
  { key: 'iconography', render: () => <IconographySection /> },
  { key: 'logo', render: () => <LogoSection /> },
  { key: 'buttons', render: () => <ButtonsSection /> },
  { key: 'iconButtons', render: () => <IconButtonsSection /> },
  { key: 'fab', render: () => <FabSection /> },
  { key: 'datePicker', render: () => <DatePickerSection /> },
  { key: 'appBar', render: () => <AppBarSection /> },
  { key: 'bottomNav', render: () => <BottomNavSection /> },
  { key: 'bottomSheet', render: () => <BottomSheetSection /> },
  { key: 'progress', render: () => <ProgressSection /> },
  { key: 'cards', render: () => <CardsSection /> },
  { key: 'dividers', render: () => <DividersSection /> },
  { key: 'listItems', render: () => <ListItemsSection /> },
  { key: 'textFields', render: () => <TextFieldsSection /> },
  { key: 'chips', render: () => <ChipsSection /> },
  { key: 'selection', render: () => <SelectionSection /> },
  { key: 'switch', render: () => <SwitchSection /> },
  { key: 'dialogs', render: () => <DialogsSection /> },
  { key: 'search', render: () => <SearchSection /> },
  { key: 'slider', render: () => <SliderSection /> },
  { key: 'stepper', render: () => <StepperSection /> },
  { key: 'banners', render: () => <BannersSection /> },
  { key: 'appUpdate', render: () => <AppUpdateSection /> },
  { key: 'splitSetter', render: () => <SplitSetterSection /> },
];

export default function KitScreen() {
  const theme = useTheme();
  return (
    <FlatList
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
      data={SECTIONS}
      keyExtractor={(item) => item.key}
      renderItem={({ item }) => item.render()}
      ListHeaderComponent={Hero}
      // Lazy-mount tuning: render only the first couple of sections up front,
      // keep a small window mounted around the viewport, recycle on Android.
      initialNumToRender={2}
      maxToRenderPerBatch={2}
      windowSize={3}
      updateCellsBatchingPeriod={60}
      removeClippedSubviews
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 64,
    paddingHorizontal: spacing.s4,
    paddingBottom: spacing.s8,
    gap: spacing.s7,
  },
  hero: {
    gap: spacing.s2,
  },
  heroTitle: {
    fontFamily: fonts.jakartaExtraBold,
    fontSize: 44,
    letterSpacing: -0.8,
    lineHeight: 48,
  },
  // Design philosophy
  principleGrid: {
    gap: spacing.s3,
  },
  principleCard: {
    padding: spacing.s4,
    gap: spacing.s1,
  },
  section: {
    gap: spacing.s2,
  },
  sectionBody: {
    gap: spacing.s4,
    marginTop: spacing.s1,
  },
  // Color
  scope: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.s4,
    gap: spacing.s4,
  },
  scopeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scopeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    paddingVertical: spacing.s1,
    paddingHorizontal: spacing.s2,
    borderRadius: radius.pill,
  },
  colorGroup: {
    gap: spacing.s2,
  },
  swatchWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  swatch: {
    width: 96,
    gap: spacing.s1,
  },
  swatchChip: {
    width: '100%',
    height: 56,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  // Typography
  typeRow: {
    gap: spacing.s1,
  },
  // Elevation + Shape tiles
  tileWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  tile: {
    width: 110,
    alignItems: 'center',
    gap: spacing.s2,
  },
  tileSurface: {
    width: 110,
    height: 72,
  },
  pressSurface: {
    width: 110,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shapeTile: {
    width: 88,
    alignItems: 'center',
    gap: spacing.s2,
  },
  shapeSurface: {
    width: 64,
    height: 64,
  },
  // Iconography
  iconWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
  },
  iconTile: {
    width: 78,
    paddingVertical: spacing.s3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s1,
  },
  // Logo
  logoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: spacing.s5,
  },
  logoItem: {
    alignItems: 'center',
    gap: spacing.s2,
  },
  // Motion
  motionTile: {
    padding: spacing.s4,
    gap: spacing.s3,
  },
  motionHeader: {
    gap: spacing.s1,
  },
  motionTrack: {
    height: 24,
    borderRadius: radius.pill,
    paddingHorizontal: 4,
    justifyContent: 'center',
  },
  motionDot: {
    width: 16,
    height: 16,
    borderRadius: radius.pill,
  },
  // Actions (buttons / icon buttons / FAB)
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.s3,
  },
  // Chips — wrapping row of pills
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.s2,
  },
  icbtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.s4,
  },
  icbtnMatrixRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end', // bottom-align so sizes step up from a baseline
    gap: spacing.s4,
  },
  icbtnCol: {
    alignItems: 'center',
    gap: spacing.s1,
  },
  fabMatrixRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end', // bottom-align so sizes step up from a baseline
    gap: spacing.s5,
  },
  fabCol: {
    alignItems: 'center',
    gap: spacing.s2,
  },
  // Spacing
  padWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  padTile: {
    alignItems: 'center',
    gap: spacing.s1,
  },
  padBox: {
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  padInner: {
    width: 24,
    height: 24,
    borderRadius: radius.xs,
  },
  // Progress
  progressCol: {
    gap: spacing.s2,
  },
  ringHeroWrap: {
    alignItems: 'center',
    paddingVertical: spacing.s4,
  },
  ringStateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s5,
  },
  ringStateCol: {
    alignItems: 'center',
    gap: spacing.s2,
  },
  // Cards
  statRow: {
    flexDirection: 'row',
    gap: spacing.s4,
  },
  cardCopy: {
    gap: spacing.s3,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  cardRowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Dividers
  dividerGroup: {
    gap: spacing.s1,
  },
  vDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  // Selection (checkbox / radio)
  selectionGroup: {
    gap: spacing.s3,
  },
  checkboxChildren: {
    paddingLeft: 28, // indent children under the tri-state parent (≈ control + gap)
    gap: spacing.s3,
  },
  // List items
  listGroup: {
    gap: spacing.s1,
  },
  entryCard: {
    paddingVertical: spacing.s2,
    paddingHorizontal: spacing.s4,
  },
});
