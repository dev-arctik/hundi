// src/app/settings/profile.tsx
// Settings — Profile. Mirrors design/hundi_design.pen frame wbFbo. Edits the
// user's identity fields on the profile singleton: full name, age, work profile,
// and how-they-heard. AppBar carries a primary "Save" action (the .pen oAHEc
// with-button variant). A profile-header (initials avatar + name + meta) sits
// above the form: two TextFields (name, age) and two select fields (work, heard)
// that open a BottomSheet radio picker — mirroring the .pen's dropdown trailing
// arrows. Reads come from useProfile (live); Save writes via updateProfile and
// router.back()s. Dirty edits trip the shared discard guard on any back-out.

import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { BottomSheet } from '@/components/BottomSheet';
import { DiscardDialog } from '@/components/DiscardDialog';
import { Icon } from '@/components/Icon';
import { Radio } from '@/components/Radio';
import { Surface } from '@/components/Surface';
import { TextField } from '@/components/TextField';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { updateProfile } from '@/db';
import { useProfile } from '@/state/useProfile';
import { radius, spacing, typography, useTheme } from '@/theme';

// Stored enum value → display label for work profile (mirrors onboarding).
const WORK_OPTIONS: { label: string; value: string }[] = [
  { label: 'Student', value: 'student' },
  { label: 'Salaried', value: 'salaried' },
  { label: 'Freelancer', value: 'freelancer' },
  { label: 'Business', value: 'business' },
  { label: 'Other', value: 'other' },
];

// How-heard options are stored as the label itself (mirrors onboarding).
const HEARD_OPTIONS = ['YouTube', 'Instagram', 'Reddit', 'Friend', 'Other'];

// First two initials for the avatar (e.g. "Aarav Kumar" → "AK").
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function labelForWork(value: string): string {
  return WORK_OPTIONS.find((o) => o.value === value)?.label ?? '';
}

// Tappable filled select field — mirrors the .pen textfield-filled + trailing
// arrow_drop_down (Qi4MU). Shows the uppercase label, the chosen value, and a
// dropdown chevron; opens the picker on press. Inset well like a real field.
function SelectField({
  label,
  value,
  placeholder,
  onPress,
}: {
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: spacing.s2, alignSelf: 'stretch' }}>
      <Text
        style={[
          typography.caption,
          { color: theme.textSecondary, letterSpacing: 1, fontFamily: typography.label.fontFamily },
        ]}
      >
        {label}
      </Text>
      <Pressable onPress={onPress}>
        {({ pressed }) => (
          <Surface
            elevation="insetMd"
            radius={radius.pill}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.s2,
              paddingVertical: spacing.s4,
              paddingHorizontal: spacing.s5,
              opacity: pressed ? 0.7 : 1,
            }}
          >
            <Text style={[typography.body, { flex: 1, color: value ? theme.textPrimary : theme.textMuted }]}>
              {value || placeholder}
            </Text>
            <Icon name="arrow_drop_down" size={20} color={theme.textSecondary} />
          </Surface>
        )}
      </Pressable>
    </View>
  );
}

export default function EditProfile() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const profile = useProfile();

  // Local editable copy, seeded once from the live profile. null until loaded.
  const [name, setName] = useState<string | null>(null);
  const [age, setAge] = useState<string | null>(null);
  const [work, setWork] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);

  // Resolve effective values: local edit if touched, else the live profile.
  const nameVal = name ?? profile?.name ?? '';
  const ageVal = age ?? (profile?.age != null ? String(profile.age) : '');
  const workVal = work ?? profile?.workProfile ?? '';
  const heardVal = heard ?? profile?.howHeard ?? '';

  const [picker, setPicker] = useState<'work' | 'heard' | null>(null);

  // Dirty = any field diverges from the persisted profile.
  const dirty =
    (name != null && name !== (profile?.name ?? '')) ||
    (age != null && age !== (profile?.age != null ? String(profile.age) : '')) ||
    (work != null && work !== (profile?.workProfile ?? '')) ||
    (heard != null && heard !== (profile?.howHeard ?? ''));

  const guard = useDiscardGuard(dirty);

  const onSave = () => {
    const parsedAge = ageVal.trim() === '' ? null : parseInt(ageVal, 10);
    updateProfile({
      name: nameVal.trim(),
      age: Number.isFinite(parsedAge as number) ? (parsedAge as number) : null,
      workProfile: workVal || null,
      howHeard: heardVal || null,
    });
    guard.allowLeave(); // saved — leaving is intentional, skip the warning
    router.back();
  };

  // Save is disabled until the name is non-empty (the one required field).
  const canSave = nameVal.trim().length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "Edit Profile" + Save primary. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar
          title="Edit Profile"
          onBack={() => router.back()}
          primaryAction={canSave ? { label: 'Save', onPress: onSave } : undefined}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: spacing.s5 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* profile-header — initials avatar + name + meta. */}
        <View style={{ alignItems: 'center', gap: spacing.s3, paddingVertical: spacing.s2 }}>
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: radius.pill,
              backgroundColor: theme.accentSoft + '24',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={[typography.h3, { color: theme.accent }]}>{initials(nameVal)}</Text>
          </View>
          <Text style={[typography.h3, { color: theme.textPrimary }]}>{nameVal || 'Your name'}</Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>
            {[labelForWork(workVal), profile?.age != null ? `Age ${ageVal}` : '']
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>

        {/* form — name, age, work (select), heard (select). */}
        <View style={{ gap: spacing.s5 }}>
          <TextField label="FULL NAME" value={nameVal} onChangeText={setName} placeholder="Your name" />
          <TextField
            label="AGE"
            value={ageVal}
            onChangeText={(t) => setAge(t.replace(/[^0-9]/g, ''))}
            placeholder="Your age"
            keyboardType="number-pad"
            maxLength={3}
          />
          <SelectField
            label="WORK PROFILE"
            value={labelForWork(workVal)}
            placeholder="Select"
            onPress={() => setPicker('work')}
          />
          <SelectField
            label="HOW YOU HEARD ABOUT HUNDI"
            value={heardVal}
            placeholder="Select"
            onPress={() => setPicker('heard')}
          />
        </View>
      </ScrollView>

      {/* Work-profile picker. */}
      <BottomSheet visible={picker === 'work'} onClose={() => setPicker(null)} title="Work profile">
        <View style={{ gap: spacing.s4 }}>
          {WORK_OPTIONS.map((o) => (
            <Radio
              key={o.value}
              selected={workVal === o.value}
              title={o.label}
              onPress={() => {
                setWork(o.value);
                setPicker(null);
              }}
            />
          ))}
        </View>
      </BottomSheet>

      {/* How-heard picker. */}
      <BottomSheet visible={picker === 'heard'} onClose={() => setPicker(null)} title="How you heard about Hundi">
        <View style={{ gap: spacing.s4 }}>
          {HEARD_OPTIONS.map((o) => (
            <Radio
              key={o}
              selected={heardVal === o}
              title={o}
              onPress={() => {
                setHeard(o);
                setPicker(null);
              }}
            />
          ))}
        </View>
      </BottomSheet>

      {/* Discard warning on back with unsaved edits. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard profile changes?"
        body="Your edits to your profile won't be saved."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </View>
  );
}
