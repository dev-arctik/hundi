// src/app/piggy/[id]/redeem.tsx
// Piggy Bank — Redeem celebration (11-piggy-bank.md, design frame kdyr8). The
// full-screen, immersive "Goal reached!" moment the goal-reached Detail's Redeem
// button pushes to. NOT the bespoke app bar — it's a constant indigo-gradient
// canvas (a celebration should read the same in light + dark, so it uses the
// CONSTANT brand gradient, never the theme-flipping accentGradient). Confirming
// Redeem runs the paired ±transfer (redeemPiggy) returning the full balance to
// Expense, archives the piggy (status='completed'), then pops both this screen
// and the goal-reached Detail so the user lands on the piggy list — where the
// piggy now lives under Archived. "Maybe later" backs out with no redeem.

import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { Icon } from '@/components/Icon';
import { PROGRESS_GRADIENTS } from '@/components/ProgressBar';
import { redeemPiggy } from '@/db';
import { usePiggyDetail } from '@/state/usePiggyDetail';
import { fonts, radius, spacing, surfaceOverlay, typography, white, whiteSoft } from '@/theme';
import { formatRupees } from '@/util/money';

// Whole calendar months between two ISO dates (≥ 0). Mirrors the Detail screen's
// derivation — N = months from created_at to the most-recent confirmed entry —
// so the celebration subtitle matches the "funded over N months" caption there.
function monthsBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  if (!from || !to) return null;
  const a = new Date(from);
  const b = new Date(to);
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
  const months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  return Math.max(0, months);
}

export default function PiggyRedeem() {
  const insets = useSafeAreaInsets();

  // Route param is a string; coerce to the numeric piggy id.
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);

  const { piggy, balance, history } = usePiggyDetail(id);

  // Piggy may be null briefly (loading) or after a redeem/delete race. Render a
  // blank indigo canvas rather than crash on null.
  if (!piggy) {
    return <View style={{ flex: 1, backgroundColor: PROGRESS_GRADIENTS.normal[0] }} />;
  }

  // Derive the celebration subtitle. N = whole months created_at → most-recent
  // confirmed entry (history is newest-first), matching the Detail caption.
  const reachedEntry = history[0] ?? null;
  const monthsFunded = reachedEntry ? monthsBetween(piggy.createdAt, reachedEntry.date) : null;
  const hasMonthly = piggy.monthlyAmountPaise != null && piggy.monthlyAmountPaise > 0;

  // "Saved over N months · ₹X/mo — funded entirely from your Expense budget."
  // The "· ₹X/mo" clause is omitted for manual piggies (null monthly), and the
  // "over N months" clause is omitted when months can't be derived (no history).
  const monthsClause = monthsFunded != null ? `Saved over ${monthsFunded} months` : 'Saved up';
  const monthlyClause = hasMonthly ? ` · ${formatRupees(piggy.monthlyAmountPaise as number)}/mo` : '';
  const subtitle = `${monthsClause}${monthlyClause} — funded entirely from your Expense budget.`;

  const balanceLabel = formatRupees(balance);

  // Confirm Redeem — run the paired ±transfer + archive (redeemPiggy), then pop
  // BOTH this screen and the goal-reached Detail so the user lands on the list.
  // dismissAll clears the piggy/[id] stack back to /piggy; replace is the floor
  // (older expo-router) so we still land on the list if dismissAll is absent.
  const onRedeem = () => {
    redeemPiggy(id);
    if (router.dismissAll) router.dismissAll();
    router.replace('/piggy');
  };

  return (
    <LinearGradient
      // Constant brand indigo (PROGRESS_GRADIENTS.normal = brandGradients.indigo
      // = ['#8B8FFF','#A5A9FF']) — the .pen's $accent→$accent-soft fill. Diagonal
      // start/end approximates the .pen's rotation:160 (down-and-slightly-left).
      colors={PROGRESS_GRADIENTS.normal}
      start={{ x: 0.15, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{
        flex: 1,
        justifyContent: 'space-between',
        paddingTop: spacing.s6 + insets.top,
        paddingBottom: spacing.s6 + insets.bottom,
        paddingHorizontal: spacing.s5,
      }}
    >
      {/* Body — halo icon, title block, hero amount + context subtitle. */}
      <View style={{ alignItems: 'center', gap: spacing.s4, paddingTop: spacing.s6 }}>
        {/* icon-halo (.pen F4oJJ) — 80px frosted accent-soft circle holding a
            white celebration glyph. */}
        <View
          style={{
            width: 80,
            height: 80,
            borderRadius: radius.pill,
            backgroundColor: surfaceOverlay,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="celebration" size={48} color={white} />
        </View>

        {/* title-block (.pen zcsJd) — "Goal reached!" + the piggy name. */}
        <View style={{ alignItems: 'center', gap: spacing.s2, paddingTop: spacing.s4 }}>
          <Text style={[typography.h2, { color: white, textAlign: 'center' }]}>Goal reached!</Text>
          <Text style={[typography.bodyLg, { color: whiteSoft, textAlign: 'center' }]}>
            {piggy.name}
          </Text>
        </View>

        {/* amount-block (.pen bwLgy) — the hero balance + the context subtitle. */}
        <View style={{ alignItems: 'center', gap: spacing.s2, paddingTop: spacing.s4 }}>
          <Text style={[typography.number, { color: white, textAlign: 'center' }]}>{balanceLabel}</Text>
          <Text style={[typography.body, { color: whiteSoft, textAlign: 'center' }]}>{subtitle}</Text>
        </View>
      </View>

      {/* Footer — the explainer note card, the white Redeem pill, the ghost link. */}
      <View style={{ gap: spacing.s4 }}>
        {/* redeem-note card (.pen uWk0K) — solid accent panel explaining the
            money returns to Expense and the user logs the purchase themselves. */}
        <View
          style={{
            backgroundColor: PROGRESS_GRADIENTS.normal[0], // .pen $indigo-bottom = accent #8B8FFF
            borderRadius: radius.md,
            paddingTop: spacing.s4,
            paddingBottom: spacing.s3,
            paddingHorizontal: spacing.s4,
            gap: spacing.s1,
            alignItems: 'center',
          }}
        >
          <Text
            style={[typography.caption, { fontFamily: typography.label.fontFamily, color: white, textAlign: 'center' }]}
          >
            {`${balanceLabel} will be added back in your Expense budget.`}
          </Text>
          <Text style={[typography.caption, { color: whiteSoft, textAlign: 'center' }]}>
            When you make the purchase, add it as an expense yourself — this only returns the money.
          </Text>
        </View>

        {/* redeem pill (.pen L2eLXs) — bespoke white pill (no Button variant is
            white-on-brand). Pressed state: dip opacity (per the pressed-state
            rule — every tappable element responds). */}
        <Pressable
          onPress={onRedeem}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.s2,
            backgroundColor: white,
            borderRadius: radius.pill,
            paddingVertical: spacing.s4,
            paddingHorizontal: spacing.s5,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Icon name="redeem" size={20} color={PROGRESS_GRADIENTS.normal[0]} />
          {/* Body LG @ 700 — stay in Inter (interBold), don't swap to Jakarta. */}
          <Text style={[typography.bodyLg, { fontFamily: fonts.interBold, color: PROGRESS_GRADIENTS.normal[0] }]}>
            {`Redeem ${balanceLabel}`}
          </Text>
        </Pressable>

        {/* "Maybe later" link (.pen rtQ6C) — ghost link, backs out with no
            redeem (returns to the goal-reached Detail). Pressed: opacity dim. */}
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => ({
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: spacing.s2,
            paddingHorizontal: spacing.s3,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text style={[typography.caption, { fontFamily: typography.label.fontFamily, color: whiteSoft }]}>
            Maybe later
          </Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}
