// src/app/settings/import-export.tsx
// Settings — Import & Export. Mirrors design/hundi_design.pen frame h5DCSF. Local
// backup: Hundi has no cloud, so the user exports the whole DB to a file (shared
// via the OS) and restores it later. A warn banner (local-only), an EXPORT group
// (JSON = full backup, CSV = the entry ledger), an IMPORT group (pick a JSON
// file), and a "Last exported" footer.
//
// SAFETY: export is non-destructive. Import REPLACES all data — it validates the
// file first (validateImportPayload), shows a DESTRUCTIVE confirm dialog, then
// restores in a single transaction (importAllData) so a bad/partway file never
// half-wipes the DB. After import the Drizzle change listener re-emits every live
// query, so the app reflects the restored data immediately.

import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { Dialog } from '@/components/Dialog';
import { ListItem } from '@/components/ListItem';
import { SettingsGroup } from '@/components/SettingsGroup';
import {
  type ExportPayload,
  exportAllData,
  importAllData,
  validateImportPayload,
} from '@/db';
import { spacing, typography, useTheme } from '@/theme';
import { pickJsonText, writeAndShare } from '@/util/backup';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatStamp(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// CSV-escape a value: wrap in quotes + double internal quotes when it contains a
// comma, quote, or newline. null/undefined → empty.
function csvCell(v: unknown): string {
  if (v == null) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Flat ledger CSV of bucket_entries (the only meaningfully tabular table) — for
// users who want their transactions in a spreadsheet. JSON is the full backup;
// CSV is a one-way human-readable view (not re-importable).
function entriesToCsv(payload: ExportPayload): string {
  const cols: (keyof ExportPayload['data']['bucketEntries'][number])[] = [
    'date',
    'bucketType',
    'kind',
    'amountPaise',
    'status',
    'description',
    'incomeSourceType',
    'expenseCategory',
    'paymentMethod',
    'investmentType',
    'note',
  ];
  const header = cols.join(',');
  const rows = payload.data.bucketEntries
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((e) => cols.map((c) => csvCell(e[c])).join(','));
  return [header, ...rows].join('\n');
}

type ResultBanner = { variant: 'success' | 'danger'; text: string } | null;

export default function ImportExport() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // Last-export stamp (this session only — not persisted; the .pen footer copy).
  const [lastExport, setLastExport] = useState<string | null>(null);
  // Staged import payload awaiting the destructive confirm.
  const [pendingImport, setPendingImport] = useState<ExportPayload | null>(null);
  // Transient result banner (success / error) below the content.
  const [result, setResult] = useState<ResultBanner>(null);

  const exportJson = async () => {
    try {
      const payload = exportAllData();
      const shared = await writeAndShare(JSON.stringify(payload, null, 2), 'json');
      if (shared) {
        setLastExport(payload.exportedAt);
        setResult({ variant: 'success', text: 'Backup exported. Save it somewhere safe.' });
      } else {
        setResult({ variant: 'danger', text: 'Sharing is unavailable on this device.' });
      }
    } catch {
      setResult({ variant: 'danger', text: "Couldn't export your data. Please try again." });
    }
  };

  const exportCsv = async () => {
    try {
      const payload = exportAllData();
      const shared = await writeAndShare(entriesToCsv(payload), 'csv');
      if (shared) setResult({ variant: 'success', text: 'Entry ledger exported as CSV.' });
      else setResult({ variant: 'danger', text: 'Sharing is unavailable on this device.' });
    } catch {
      setResult({ variant: 'danger', text: "Couldn't export your data. Please try again." });
    }
  };

  // Pick + parse + VALIDATE; on success stage the payload for the confirm dialog.
  // Any validation error surfaces as a friendly banner — the DB is untouched.
  const pickImport = async () => {
    setResult(null);
    try {
      const text = await pickJsonText();
      if (text == null) return; // cancelled
      const parsed = JSON.parse(text);
      const payload = validateImportPayload(parsed);
      setPendingImport(payload);
    } catch (e) {
      const message = e instanceof SyntaxError ? "This file isn't valid JSON." : (e as Error).message;
      setResult({ variant: 'danger', text: message });
    }
  };

  // Confirmed → restore atomically. On error the transaction rolls back (DB safe).
  const confirmImport = () => {
    if (!pendingImport) return;
    const payload = pendingImport;
    setPendingImport(null);
    try {
      importAllData(payload);
      setResult({ variant: 'success', text: 'Your data was restored.' });
    } catch {
      setResult({ variant: 'danger', text: "Import failed — your existing data is unchanged." });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "Import & Export". */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Import & Export" onBack={() => router.back()} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: spacing.s5 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
      >
        {/* local-only warn banner. */}
        <Banner
          variant="warn"
          title="Your data lives only on this phone"
          body="Hundi has no cloud account. Export regularly — if you uninstall or lose your device without exporting, your records can't be recovered."
        />

        {/* EXPORT group. */}
        <SettingsGroup label="EXPORT">
          <ListItem icon="data_object" headline="Export as JSON" chevron onPress={exportJson} />
          <ListItem icon="table_view" headline="Export as CSV" supporting="Entry ledger only" chevron onPress={exportCsv} />
        </SettingsGroup>

        {/* IMPORT group. */}
        <SettingsGroup label="IMPORT">
          <ListItem icon="upload_file" headline="Import from file" supporting="Replaces all current data" chevron onPress={pickImport} />
        </SettingsGroup>

        {/* result banner (success / error). */}
        {result ? <Banner variant={result.variant} title={result.text} /> : null}

        {/* footer — last-export stamp (session). */}
        {lastExport ? (
          <View style={{ alignItems: 'center', paddingVertical: spacing.s2 }}>
            <Text style={[typography.caption, { color: theme.textMuted }]}>
              Last exported · {formatStamp(lastExport)}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* DESTRUCTIVE import confirm. */}
      <Dialog
        visible={pendingImport != null}
        onClose={() => setPendingImport(null)}
        title="Replace all your data?"
        body="Importing this backup will overwrite everything currently in Hundi — entries, piggy banks, categories, settings. This can't be undone."
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setPendingImport(null) },
          { label: 'Replace', variant: 'danger', onPress: confirmImport },
        ]}
      />
    </View>
  );
}
