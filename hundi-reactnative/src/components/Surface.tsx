// src/components/Surface.tsx
// Foundational neumorphic surface — the building block every card, well, button
// and tile sits on. Renders a rounded rect with the right boxShadow for its
// `elevation` (raised* = lifted out of the bg, inset* = pressed into it).
// RN's native inset boxShadow does what Flutter needed a custom painter for.
//
// Surface also publishes its own fill color through SurfaceColorContext so that
// nested INSET wells carve into the correct surrounding color instead of always
// assuming the page background. An inset Surface on the page carves into
// theme.background; the SAME inset Surface inside a raised card carves into that
// card's surface color — automatically. Hand-rolled inset wells read the same
// value via `useSurfaceColor()`.
//
// Depth for an inset well comes from TWO cues: the inner shadow AND a tonal
// recess — the fill is sunk a touch darker than its surround (insetSurfaceTint).
// The tonal step is what makes a page-level inset well read as recessed in dark
// mode, where the inner shadow alone (black-on-near-black) has ~zero contrast;
// the tint is transparent in light mode, so that look is unchanged.

import { createContext, useContext } from 'react';
import { View, ViewProps } from 'react-native';

import { ElevationToken, overlayHexOnColor, useShadows, useTheme } from '@/theme';

// Fill color of the nearest enclosing surface — i.e. what a nested inset well
// should carve into (and what a nested neumorphic element should match). Undefined
// at the page level, where consumers fall back to the page background.
const SurfaceColorContext = createContext<string | undefined>(undefined);

// The color a nested inset / neumorphic element should fill with so it matches the
// surface it sits on (page background when outside any Surface). This is the knob
// that keeps "inset fill = surrounding background, depth from shadow only" true
// everywhere without each call site hardcoding theme.background vs theme.surface.
export function useSurfaceColor(): string {
  const theme = useTheme();
  return useContext(SurfaceColorContext) ?? theme.background;
}

type SurfaceProps = ViewProps & {
  /** Depth token. raised* lifts out of the background; inset* presses in. */
  elevation?: ElevationToken;
  /** Corner radius in px. */
  radius?: number;
  /** Base fill. Defaults: raised → elevated surface; inset → the SURROUNDING surface. */
  color?: string;
};

export function Surface({
  elevation = 'raised',
  radius = 20,
  color,
  style,
  children,
  ...rest
}: SurfaceProps) {
  const theme = useTheme();
  const shadows = useShadows();
  // The surface THIS one sits on (page background by default). An inset well carves
  // into it, so it shares that fill and reads as a clean recess.
  const surround = useContext(SurfaceColorContext) ?? theme.background;

  const isInset = elevation.startsWith('inset');
  // Base fill: explicit `color` wins; otherwise BOTH raised and inset surfaces fill
  // with the SURROUNDING color (page bg at the top level, or the enclosing surface's
  // color when nested). The whole app is one continuous material — depth comes purely
  // from the shadow (raised lifts out of it, inset carves into it), never from a
  // different fill. A raised pill on the page is the page color + a lifting shadow,
  // not a lighter token sitting on top.
  const baseFill = color ?? surround;
  // Inset depth comes from TWO cues: the inner shadow AND a tonal recess. We sink
  // an inset well into a slightly darker pool (insetSurfaceTint composited over its
  // base fill) so the recess reads even on a near-black dark-mode background, where
  // the inner shadow alone (black-on-near-black) has ~zero contrast. The tint is
  // transparent in light mode, so that look is unchanged. Applied to the resolved
  // base fill (incl. an explicit `color`), keeping the recess uniform everywhere.
  const backgroundColor = isInset
    ? overlayHexOnColor(shadows.insetSurfaceTint, baseFill)
    : baseFill;

  return (
    // Publish this surface's fill so nested inset wells carve into the right color.
    <SurfaceColorContext.Provider value={backgroundColor}>
      <View
        style={[{ backgroundColor, borderRadius: radius, boxShadow: shadows[elevation] }, style]}
        {...rest}
      >
        {children}
      </View>
    </SurfaceColorContext.Provider>
  );
}
