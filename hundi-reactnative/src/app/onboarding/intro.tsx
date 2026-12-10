// src/app/onboarding/intro.tsx
// Onboarding INTRO PAGER — the 3 first-launch info screens (Pain → Bank-trap →
// Promise) collapsed into ONE persistent route with a horizontal swipe pager, so
// advancing between slides never triggers a route transition (kills the white
// edge-flash the old intro1→2→3 router.push slides caused). Reuses
// react-native-pager-view (the same engine behind the swipeable bottom tabs) for
// finger-follow horizontal paging.
//
// The 3 slides are defined here as LOCAL, route-private sub-components — they are
// never reused elsewhere, and expo-router forbids non-route files under src/app,
// so colocating them in this one route file (rather than the shared component
// library) is the honest home. Each is body-only; the shell chrome (header
// spacer + persistent footer button) lives in the page component below.
//
// Layout mirrors OnboardingShell exactly (header spacer → body → footer,
// space-between, full-bleed neumorphic canvas) but the FOOTER is persistent
// (rendered ONCE, outside the pager) so its single button stays positionally
// constant while only the body region swipes. Button: "Next" on slides 0–1
// (advances the pager), "Let's set yours" on the last slide (exits into the
// data-collection flow, exactly as intro3 did). No progress dots (by design).

import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Icon } from '@/components/Icon';
import { ListItem } from '@/components/ListItem';
import { Logo } from '@/components/Logo';
import { ProgressBar, ProgressVariant } from '@/components/ProgressBar';
import { Surface } from '@/components/Surface';
import { brandGlow, radius, spacing, typography, useShadows, useTheme } from '@/theme';
import { formatSignedRupees } from '@/util/money';

// The .pen header is an empty 32px spacer that balances the footer in the
// space-between column, nudging the body toward optical center (matches
// OnboardingShell's HEADER_SPACER).
const HEADER_SPACER = 32;

// ── Slide 1 — "Pain" ────────────────────────────────────────────────────────
// The month-end receipt that drains to ₹0 + its title block. Mirrors
// design/hundi_design.pen frame lLr5j.

// The three drained expense rows of the receipt (icon / label / signed paise).
// Amounts go through the shared formatter so they read like real ledger rows ("− ₹5,000"), never hand-typed strings.
const RECEIPT_ROWS = [
  { icon: 'subscriptions', headline: 'Subscriptions', amountPaise: -97000 },
  { icon: 'shopping_bag', headline: 'Shopping', amountPaise: -500000 },
  { icon: 'bolt', headline: 'Electricity bill', amountPaise: -240000 },
];

function IntroSlidePain() {
  const theme = useTheme();

  return (
    // Body — receipt illustration + title block (gap s6).
    <View style={{ gap: spacing.s6, alignItems: 'center', width: '100%' }}>
      {/* receipt-card: raised card, radius lg, padding v16/h24. */}
      <Card radius={radius.lg} padding={spacing.s4} style={{ gap: spacing.s1, paddingHorizontal: spacing.s5 }}>
        <Text style={[typography.overline, { color: theme.textSecondary }]}>THIS MONTH</Text>
        <Divider />

        <View style={{ width: '100%' }}>
          {RECEIPT_ROWS.map((row) => (
            <ListItem
              key={row.headline}
              icon={row.icon}
              iconColor={theme.red}
              headline={row.headline}
              trailing={formatSignedRupees(row.amountPaise)}
              trailingColor={theme.red}
            />
          ))}
        </View>

        <Divider />

        {/* Balance row — label left, "₹0" right, both red. */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: spacing.s3,
          }}
        >
          <Text style={[typography.overline, { color: theme.textSecondary }]}>BALANCE</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s1 }}>
            <Text style={[typography.bodyLg, { color: theme.red }]}>₹</Text>
            <Text style={[typography.h2, { color: theme.red }]}>0</Text>
          </View>
        </View>
      </Card>

      {/* Title block. */}
      <View style={{ gap: spacing.s1, alignItems: 'center', width: '100%' }}>
        <Text style={[typography.h2, { color: theme.textPrimary, textAlign: 'center' }]}>
          Month-end,{'\n'}no money?
        </Text>
        <Text style={[typography.bodyLg, { color: theme.textSecondary, textAlign: 'center' }]}>
          Salary hits. The joy kicks in. Impulse buys follow. By month-end you&apos;re empty — no
          savings, forget investments.
        </Text>
      </View>
    </View>
  );
}

// ── Slide 2 — "Bank trap" ───────────────────────────────────────────────────
// The vague bank balance resolving (via a down-arrow) into a clear per-bucket
// plan card + its title block. Mirrors design/hundi_design.pen frame bcBO2.

// The three plan buckets. iconColorKey indexes a theme hue so the tile icons
// theme-flip (the .pen pins the constant light-mode hue — see report deviation).
const BUCKETS: {
  icon: string;
  iconColorKey: 'red' | 'indigo' | 'amber';
  label: string;
  amount: string;
  value: number;
  variant: ProgressVariant;
}[] = [
  { icon: 'account_balance_wallet', iconColorKey: 'red', label: 'Expense', amount: '₹ 5,500 left', value: 0.85, variant: 'over' },
  { icon: 'trending_up', iconColorKey: 'indigo', label: 'Invest', amount: '₹ 12,700', value: 0.62, variant: 'normal' },
  { icon: 'money_bag', iconColorKey: 'amber', label: 'Save', amount: '₹ 4,200', value: 0.4, variant: 'warn' },
];

function IntroSlideTrap() {
  const theme = useTheme();
  const shadows = useShadows();

  return (
    // Body — illustration + title block (gap s6).
    <View style={{ gap: spacing.s6, alignItems: 'center', width: '100%' }}>
      {/* DashboardIllustration — bank-card → arrow → plan-card (gap s2). */}
      <View style={{ gap: spacing.s2, alignItems: 'center', width: '100%' }}>
        {/* bank-card — fixed 280, raised-xs, muted text (the vague number). */}
        <Card
          elevation="raisedXs"
          radius={radius.md}
          padding={spacing.s3}
          style={{
            width: 280,
            alignSelf: 'center',
            paddingHorizontal: spacing.s4,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ gap: 2 }}>
            <Text style={[typography.overline, { color: theme.textSecondary }]}>BANK BALANCE</Text>
            <Text style={[typography.h3, { color: theme.textSecondary }]}>₹ 42,340</Text>
          </View>
          <Text style={[typography.number, { color: theme.textSecondary }]}>?</Text>
        </Card>

        {/* Down-arrow — bank confusion resolves into the plan. */}
        <Icon name="south" size={22} color={theme.accent} />

        {/* plan-card — raised + accent glow, "YOUR PLAN" + 3 bucket rows. */}
        <Card
          radius={radius.md}
          padding={spacing.s5}
          style={{
            // s4 rhythm: heading↔buckets and bucket↔bucket breathe so the three
            // groups don't read as one packed block (was s3 — too tight).
            gap: spacing.s4,
            // Raised neumorphic + the indigo lift that marks this as the answer.
            boxShadow: [...shadows.raised, { offsetX: 0, offsetY: 6, blurRadius: 24, color: brandGlow }],
          }}
        >
          <Text style={[typography.overline, { color: theme.accent }]}>YOUR PLAN</Text>

          {BUCKETS.map((bucket) => (
            // s3 between the label row and its bar (was s2) — a touch more air.
            <View key={bucket.label} style={{ gap: spacing.s3, width: '100%' }}>
              {/* top-row — inset icon tile, label, amount. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
                <Surface
                  elevation="insetXs"
                  radius={radius.xs}
                  style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Icon name={bucket.icon} size={15} color={theme[bucket.iconColorKey]} />
                </Surface>
                <Text style={[typography.caption, { color: theme.textPrimary, flex: 1 }]}>{bucket.label}</Text>
                <Text style={[typography.caption, { color: theme.textPrimary }]}>{bucket.amount}</Text>
              </View>
              <ProgressBar value={bucket.value} variant={bucket.variant} />
            </View>
          ))}
        </Card>
      </View>

      {/* Title block. */}
      <View style={{ gap: spacing.s1, alignItems: 'center', width: '100%' }}>
        <Text style={[typography.h2, { color: theme.textPrimary, textAlign: 'center' }]}>
          Money in bank?{'\n'}Let me spend.
        </Text>
        <Text style={[typography.bodyLg, { color: theme.textSecondary, textAlign: 'center' }]}>
          That&apos;s the trap. The bank shows a vague number, not what&apos;s yours to spend. Your
          plan shows you — bucket by bucket.
        </Text>
      </View>
    </View>
  );
}

// ── Slide 3 — "Pay yourself first" ──────────────────────────────────────────
// The Hundi logo + core promise centered, with the "Bank-free by design"
// reassurance banner pinned to the BOTTOM of the slide (just above the pager's
// constant footer button — recreating intro3's banner-above-CTA placement).
// Mirrors design/hundi_design.pen frame o0lG5.

function IntroSlidePromise() {
  const theme = useTheme();

  return (
    // Fill the page so the banner can sit at the bottom while the logo+title
    // stay centered in the space above it. paddingBottom lifts the banner off the
    // pager page's bottom clip edge so its raised shadow has room to render
    // instead of being sliced off (obvious in light mode).
    <View style={{ flex: 1, width: '100%', alignItems: 'center', paddingBottom: spacing.s3 }}>
      {/* Logo + title block — centered in the region above the banner (gap s6). */}
      <View
        style={{ flex: 1, justifyContent: 'center', gap: spacing.s6, alignItems: 'center', width: '100%' }}
      >
        <Logo size="lg" />

        {/* Title block. */}
        <View style={{ gap: spacing.s1, alignItems: 'center', width: '100%' }}>
          <Text style={[typography.h2, { color: theme.textPrimary, textAlign: 'center' }]}>
            Pay yourself first.
          </Text>
          <Text style={[typography.bodyLg, { color: theme.textSecondary, textAlign: 'center' }]}>
            Invest. Save. Then spend. Hundi splits your salary the moment it lands — percentages you
            set.
          </Text>
        </View>
      </View>

      {/* Reassurance banner — pinned to the bottom of the slide (was intro3's
          footer banner). Same component, same copy; full-width. */}
      <Banner
        variant="info"
        title="Bank-free by design."
        body="Hundi never connects to your bank. You log manually — we visualise it."
      />
    </View>
  );
}

// The three intro slides, in swipe order. Body-only; the shell chrome (header
// spacer + footer button) lives in OnboardingIntro, persistent around the pager.
const SLIDES = [IntroSlidePain, IntroSlideTrap, IntroSlidePromise];
const LAST_INDEX = SLIDES.length - 1;

export default function OnboardingIntro() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pagerRef = useRef<PagerView>(null);
  const [page, setPage] = useState(0);

  const isLast = page === LAST_INDEX;

  // Slides 0–1 advance the pager; the last slide exits into the data-collection
  // flow (Personal Info → … → Done) — same destination intro3 used.
  const onPress = () => {
    if (isLast) {
      router.push('/onboarding/personal-info');
    } else {
      pagerRef.current?.setPage(page + 1);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.background,
        // VERTICAL safe-area padding only. The horizontal s5 inset is intentionally
        // NOT here — it lives on the children (each pager page + the footer) instead,
        // so the PagerView spans the full screen width. A full-bleed pager means its
        // overflow-clip edge is at the physical screen edge, not 20px in, so a slide
        // card's soft glow bleeds into the margin instead of being sliced off.
        paddingTop: spacing.s5 + insets.top,
        paddingBottom: spacing.s5 + insets.bottom,
      }}
    >
      {/* Empty header spacer (matches the .pen's fit_content(32) header). */}
      <View style={{ height: HEADER_SPACER }} />

      {/* Swipe pager — FULL-WIDTH (no horizontal padding on the parent), so it
          never clips a slide card's bleeding glow. Each page carries its own
          paddingHorizontal s5 so cards still sit inset from the screen edges while
          the page rectangle (the clip boundary) reaches the screen edge. Pages are
          vertically centered to match the old standalone routes; all stay mounted
          so swiping never re-renders an empty state. */}
      <PagerView
        ref={pagerRef}
        style={{ flex: 1 }}
        initialPage={0}
        onPageSelected={(e) => setPage(e.nativeEvent.position)}
      >
        {SLIDES.map((Slide, i) => (
          <View key={i} style={{ flex: 1, justifyContent: 'center', paddingHorizontal: spacing.s5 }}>
            <Slide />
          </View>
        ))}
      </PagerView>

      {/* Persistent footer — ONE button, positionally constant across all slides
          (rendered outside the pager so it never slides). Carries its own
          horizontal s5 inset now that the page container is full-bleed; the
          container's bottom safe-area padding handles the gap below it. Label/
          action depend on whether we're on the last slide. */}
      <View style={{ paddingHorizontal: spacing.s5, paddingTop: spacing.s5 }}>
        <Button label={isLast ? "Let's set yours" : 'Next'} size="lg" onPress={onPress} />
      </View>
    </View>
  );
}
