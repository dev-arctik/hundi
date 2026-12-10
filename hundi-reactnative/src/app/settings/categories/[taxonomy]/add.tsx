// src/app/settings/categories/[taxonomy]/add.tsx
// Categories & Tags — Add Entry. Mirrors design/hundi_design.pen frame mxwxE,
// parametrized by the [taxonomy] route param. Contextual AppBar (back + "Add …"),
// a name TextField + the inline CategoryIconGrid, and a primary "Add …" CTA at
// the bottom. Writes via insertCategory(taxonomy, name, icon). Duplicate names
// (case-insensitive, within the taxonomy) are blocked. Discard guard on a dirty
// form (name typed or a non-default icon picked).

import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/Button';
import { CategoryIconGrid } from '@/components/CategoryIconGrid';
import { DiscardDialog } from '@/components/DiscardDialog';
import { TextField } from '@/components/TextField';
import { ICON_CATALOG } from '@/data/iconCatalog';
import { isTaxonomy, taxonomyMeta } from '@/core/taxonomies';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { insertCategory } from '@/db';
import { useCategories } from '@/state/useCategories';
import { spacing, typography, useTheme } from '@/theme';

// Default selected glyph for a new entry (first catalog icon), mirroring the
// AddCategorySheet default.
const DEFAULT_ICON = ICON_CATALOG[0].name;

export default function TaxonomyAddEntry() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ taxonomy?: string }>();

  const taxonomy = isTaxonomy(params.taxonomy) ? params.taxonomy : 'income';
  const meta = taxonomyMeta(taxonomy);
  // Include archived in the dup-check: the unique (taxonomy, name) index spans
  // archived rows, so a new name must not collide with an archived one either.
  const existing = useCategories(taxonomy, true);

  const [name, setName] = useState('');
  const [icon, setIcon] = useState(DEFAULT_ICON);
  const [showError, setShowError] = useState(false);

  const trimmed = name.trim();
  const isDuplicate = existing.some((c) => c.name.toLowerCase() === trimmed.toLowerCase());
  const error = !showError
    ? undefined
    : !trimmed
      ? `${meta.noun[0].toUpperCase() + meta.noun.slice(1)} name is required`
      : isDuplicate
        ? `That ${meta.noun} already exists`
        : undefined;

  // Dirty = a name typed or a non-default icon chosen.
  const dirty = trimmed.length > 0 || icon !== DEFAULT_ICON;
  const guard = useDiscardGuard(dirty);

  const onAdd = () => {
    if (!trimmed || isDuplicate) {
      setShowError(true);
      return;
    }
    insertCategory({ taxonomy, name: trimmed, icon });
    guard.allowLeave();
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "Add …". */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title={meta.addTitle} onBack={() => router.back()} />
      </View>

      {/* body — form (name + icon grid) above, CTA pinned at the bottom. */}
      <View style={{ flex: 1, paddingHorizontal: spacing.s5, paddingBottom: spacing.s5 + insets.bottom }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: spacing.s5, gap: spacing.s5 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <TextField
            label={meta.nameLabel}
            placeholder={meta.namePlaceholder}
            value={name}
            onChangeText={setName}
            maxLength={64}
            error={error}
          />

          <View style={{ gap: spacing.s3 }}>
            <Text style={[typography.overline, { color: theme.textSecondary }]}>ICON</Text>
            <CategoryIconGrid value={icon} onSelect={setIcon} />
          </View>
        </ScrollView>

        <View style={{ paddingTop: spacing.s4 }}>
          <Button label={meta.addCta} size="lg" onPress={onAdd} />
        </View>
      </View>

      {/* Discard warning on back with unsaved input. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard changes?"
        body={`Your new ${meta.noun} won't be saved.`}
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </View>
  );
}
