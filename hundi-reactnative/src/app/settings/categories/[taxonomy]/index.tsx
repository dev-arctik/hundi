// src/app/settings/categories/[taxonomy]/index.tsx
// Categories & Tags — Manage List. Mirrors design/hundi_design.pen frame wld9g,
// ONE parametrized screen serving all 5 taxonomies via the [taxonomy] route param
// — same philosophy as the recurring editor / nav-bar. Contextual AppBar (back +
// the taxonomy title), the ACTIVE group (raised card; each row: leading $accent
// icon + name + edit-pencil + delete/archive action), an ARCHIVED group below
// (only if any exist; muted rows + un-archive action), the archive-rule note
// banner, and an add FAB bottom-right → Add Entry.
//
// REMOVAL MODEL = archive, not reassign (locked): the trash action checks usage
// (getCategoryUsageCount) on tap and opens a confirm dialog —
//   • 0 entries/templates → HARD DELETE the row,
//   • used → ARCHIVE (non-destructive, reversible; past entries keep it, it's
//     just hidden from Add-Entry pickers).
// Archived categories still resolve name→icon on old entries (lookups pass
// includeArchived). Un-archive restores it into the pickers.

import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { Dialog } from '@/components/Dialog';
import { Divider } from '@/components/Divider';
import { Fab } from '@/components/Fab';
import { Icon } from '@/components/Icon';
import { Surface } from '@/components/Surface';
import { isTaxonomy, taxonomyMeta } from '@/core/taxonomies';
import { archiveCategory, deleteCategory, getCategoryUsageCount, unarchiveCategory } from '@/db';
import type { Category } from '@/db';
import { useCategories } from '@/state/useCategories';
import { brandGradients, radius, spacing, typography, useShadows, useTheme } from '@/theme';

// Constant red-top (#EF4444) = the .pen's $red-top — the destructive action hue.
const DELETE_RED = brandGradients.red[0];

// Small 36px ghost icon button with a colorable glyph (IconButton can't recolor).
// Raised pill that presses into an inset well, per the pressed-state convention.
function ActionButton({ icon, color, onPress }: { icon: string; color: string; onPress: () => void }) {
  const shadows = useShadows();
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={6}>
      {({ pressed }) => (
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: radius.pill,
            backgroundColor: theme.background,
            boxShadow: pressed ? shadows.insetSm : shadows.raisedSm,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={icon} size={18} color={color} />
        </View>
      )}
    </Pressable>
  );
}

// An ACTIVE category row — accent icon tile + name + edit-pencil + remove (delete
// or archive) actions. Mirrors the .pen ACcIQ row + its trailing-actions override.
function CategoryRow({
  category,
  onEdit,
  onRemove,
}: {
  category: Category;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const shadows = useShadows();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.s3,
        paddingVertical: 10,
        paddingHorizontal: spacing.s2,
        alignSelf: 'stretch',
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.sm,
          backgroundColor: shadows.insetFill,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={category.icon} size={20} color={theme.accent} />
      </View>
      <Text style={[typography.body, { flex: 1, fontFamily: typography.label.fontFamily, color: theme.textPrimary }]}>
        {category.name}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
        <ActionButton icon="edit" color={theme.textSecondary} onPress={onEdit} />
        <ActionButton icon="delete" color={DELETE_RED} onPress={onRemove} />
      </View>
    </View>
  );
}

// An ARCHIVED category row — muted (dimmed icon + name) with an un-archive action.
// No edit/delete here: un-archive first to bring it back into the active list.
function ArchivedRow({ category, onUnarchive }: { category: Category; onUnarchive: () => void }) {
  const theme = useTheme();
  const shadows = useShadows();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.s3,
        paddingVertical: 10,
        paddingHorizontal: spacing.s2,
        alignSelf: 'stretch',
        opacity: 0.55, // muted — it's inactive
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.sm,
          backgroundColor: shadows.insetFill,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={category.icon} size={20} color={theme.textMuted} />
      </View>
      <Text style={[typography.body, { flex: 1, fontFamily: typography.label.fontFamily, color: theme.textSecondary }]}>
        {category.name}
      </Text>
      <ActionButton icon="unarchive" color={theme.accent} onPress={onUnarchive} />
    </View>
  );
}

export default function TaxonomyManageList() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ taxonomy?: string }>();

  const taxonomy = isTaxonomy(params.taxonomy) ? params.taxonomy : 'income';
  const meta = taxonomyMeta(taxonomy);
  // Include archived → split into active + archived groups client-side.
  const all = useCategories(taxonomy, true);
  const active = all.filter((c) => !c.archived);
  const archived = all.filter((c) => c.archived);

  // The remove-confirm dialog target + whether it'll delete (unused) or archive.
  const [target, setTarget] = useState<{ category: Category; willDelete: boolean } | null>(null);

  // Tap trash → check usage NOW, stage the right action (delete if 0, archive if used).
  const onRemove = (category: Category) => {
    const usage = getCategoryUsageCount(taxonomy, category.name);
    setTarget({ category, willDelete: usage === 0 });
  };

  const confirmRemove = () => {
    if (!target) return;
    if (target.willDelete) deleteCategory(target.category.id);
    else archiveCategory(target.category.id);
    setTarget(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + the taxonomy title. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title={meta.title} onBack={() => router.back()} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: spacing.s8 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ACTIVE group — label + card of rows (auto inset dividers between). */}
        <View style={{ gap: spacing.s3 }}>
          <View style={{ paddingHorizontal: spacing.s2 }}>
            <Text style={[typography.overline, { color: theme.textSecondary }]}>{meta.groupLabel}</Text>
          </View>
          <Surface elevation="raised" radius={radius.md} style={{ padding: spacing.s2, alignSelf: 'stretch' }}>
            {active.map((cat, i) => (
              <View key={cat.id}>
                {i > 0 ? <Divider inset="left" /> : null}
                <CategoryRow
                  category={cat}
                  onEdit={() => router.push(`/settings/categories/${taxonomy}/${cat.id}/edit`)}
                  onRemove={() => onRemove(cat)}
                />
              </View>
            ))}
          </Surface>
        </View>

        {/* archive-rule note banner (informational). */}
        <Banner variant="note" text={meta.deleteNote} />

        {/* ARCHIVED group — only when some exist. Muted rows + un-archive. */}
        {archived.length > 0 ? (
          <View style={{ gap: spacing.s3 }}>
            <View style={{ paddingHorizontal: spacing.s2 }}>
              <Text style={[typography.overline, { color: theme.textSecondary }]}>ARCHIVED</Text>
            </View>
            <Surface elevation="raised" radius={radius.md} style={{ padding: spacing.s2, alignSelf: 'stretch' }}>
              {archived.map((cat, i) => (
                <View key={cat.id}>
                  {i > 0 ? <Divider inset="left" /> : null}
                  <ArchivedRow category={cat} onUnarchive={() => unarchiveCategory(cat.id)} />
                </View>
              ))}
            </Surface>
          </View>
        ) : null}
      </ScrollView>

      {/* add FAB — bottom-right → Add Entry. */}
      <View style={{ position: 'absolute', right: spacing.s5, bottom: spacing.s5 + insets.bottom }}>
        <Fab icon="add" onPress={() => router.push(`/settings/categories/${taxonomy}/add`)} />
      </View>

      {/* Remove confirm — copy + action switch on usage (delete vs archive). */}
      <Dialog
        visible={target != null}
        onClose={() => setTarget(null)}
        title={
          target?.willDelete
            ? `Delete this ${meta.noun}?`
            : `Archive this ${meta.noun}?`
        }
        body={
          target?.willDelete
            ? `It's not used by any entries, so it'll be removed for good.`
            : `Past entries keep it — you just can't pick it for new ones. You can un-archive it anytime.`
        }
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setTarget(null) },
          {
            label: target?.willDelete ? 'Delete' : 'Archive',
            variant: target?.willDelete ? 'danger' : 'primary',
            onPress: confirmRemove,
          },
        ]}
      />
    </View>
  );
}
