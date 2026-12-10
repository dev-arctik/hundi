// src/theme/fonts.ts
// Font registry for Hundi. In React Native each weight is its OWN font family
// (RN can't synthesize bold from a regular file — esp. on Android), so we load
// one named family per weight and reference these strings in the type scale.
// fontAssets is the map passed to useFonts() at app startup.

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { MaterialSymbolsRounded_500Medium } from '@expo-google-fonts/material-symbols-rounded';
import {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { RobotoMono_500Medium } from '@expo-google-fonts/roboto-mono';

// Every font the app references — loaded once in _layout.tsx. The icon font is
// Material Symbols Rounded (weight 500); icons render via ligatures (see Icon.tsx).
export const fontAssets = {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  RobotoMono_500Medium,
  MaterialSymbolsRounded_500Medium,
};

// Logical aliases → loaded family names. Typography references these (no
// fontWeight needed, since the family already encodes the weight).
export const fonts = {
  jakartaSemiBold: 'PlusJakartaSans_600SemiBold',
  jakartaBold: 'PlusJakartaSans_700Bold',
  jakartaExtraBold: 'PlusJakartaSans_800ExtraBold',
  interRegular: 'Inter_400Regular',
  interMedium: 'Inter_500Medium',
  interSemiBold: 'Inter_600SemiBold',
  interBold: 'Inter_700Bold',
  monoMedium: 'RobotoMono_500Medium',
  // Icon font — render ligature names (e.g. "home") in this family.
  icon: 'MaterialSymbolsRounded_500Medium',
} as const;
