// src/app/settings/categories/[taxonomy]/[id]/edit.tsx
// Categories & Tags — Edit Entry. Mirrors design/hundi_design.pen frame o1fD9E.
// The Add form pre-filled: a filled name TextField + the inline CategoryIconGrid
// with the current glyph selected, and a "Save …" CTA. NO delete button (per
// design — delete lives on the list row only). Saves via updateCategory, which
// CASCADES a rename onto referencing entries + templates atomically (PROVISIONAL
// — see build-tracker F-22/F-23). Discard guard on dirty.

import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/Button';
import { CategoryIconGrid } from '@/components/CategoryIconGrid';
import { DiscardDialog } from '@/components/DiscardDialog';
import { TextField } from '@/components/TextField';
import { isTaxonomy, taxonomyMeta } from '@/core/taxonomies';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { updateCategory } from '@/db';
import { useCategories, useCategory } from '@/state/useCategories';
import { spacing, typography, useTheme } from '@/theme';

export default function TaxonomyEditEntry() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ taxonomy?: string; id?: string }>();

  const taxonomy = isTaxonomy(params.taxonomy) ? params.taxonomy : 'income';
  const meta = taxonomyMeta(taxonomy);
  const id = Number(params.id);

  const category = useCategory(id);
  // Include archived in the dup-check — the unique (taxonomy, name) index spans
  // archived rows.
  const siblings = useCategories(taxonomy, true);

  // Seed once from the live category row.
  const [seeded, setSeeded] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('');
  const [showError, setShowError] = useState(false);

  if (!seeded && category) {
    setSeeded(true);
    setName(category.name);
    setIcon(category.icon);
  }

  const trimmed = name.trim();
  // Duplicate = another row in this taxonomy already has the name (case-insensitive).
  const isDuplicate = siblings.some(
    (c) => c.id !== id && c.name.toLowerCase() === trimmed.toLowerCase(),
  );
  const error = !showError
    ? undefined
    : !trimmed
      ? `${meta.noun[0].toUpperCase() + meta.noun.slice(1)} name is required`
      : isDuplicate
        ? `That ${meta.noun} already exists`
        : undefined;

  // Dirty when name or icon diverges from the persisted row.
  const dirty = category != null && seeded && (trimmed !== category.name || icon !== category.icon);
  const guard = useDiscardGuard(dirty);

  const onSave = () => {
    if (!trimmed || isDuplicate) {
      setShowError(true);
      return;
    }
    updateCategory(id, { name: trimmed, icon });
    guard.allowLeave();
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "Edit …". */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title={meta.editTitle} onBack={() => router.back()} />
      </View>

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
            {/* Render the grid only once seeded so the selection highlights correctly. */}
            {seeded ? <CategoryIconGrid value={icon} onSelect={setIcon} noun={meta.noun} /> : null}
          </View>
        </ScrollView>

        <View style={{ paddingTop: spacing.s4 }}>
          <Button label={meta.saveCta} size="lg" onPress={onSave} />
        </View>
      </View>

      {/* Discard warning on back with unsaved edits. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard changes?"
        body={`Your edits to this ${meta.noun} won't be saved.`}
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </View>
  );
}
