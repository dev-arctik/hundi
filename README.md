# Hundi — Personal Finance Manager

A manual-first personal finance manager for Android. Declare your income, split it by percentage into Expenses, Savings, and Investments, and track every rupee against those buckets. No bank linking, no UPI, no accounts — your data never leaves your phone.

Hundi grew out of a personal Notion finance tracker kept from 2022 to 2024. It's the same system with reminders, confirmations and a proper app around it.

<p align="center">
  <img src=".github/assets/readme/01-home.png" width="180" alt="Home: available to spend, daily budget and recent activity">
  <img src=".github/assets/readme/02-split.png" width="180" alt="Onboarding: split your salary into Expenses, Investments and Savings">
  <img src=".github/assets/readme/03-spend.png" width="180" alt="Spend tab: allocated vs spent, piggy banks and every expense">
  <img src=".github/assets/readme/04-piggy.png" width="180" alt="A piggy bank saving towards a Goa trip">
  <img src=".github/assets/readme/05-home-dark.png" width="180" alt="Home in dark mode">
</p>

<p align="center"><sub>Home · Set your split · Spend · Piggy bank · Dark mode — demo data</sub></p>

## Download

Grab the latest APK from the **[Releases page](https://github.com/dev-arctik/hundi/releases/latest)** and open it on your Android phone (Android will ask you to allow installs from your browser or file manager once).

Hundi isn't on the Play Store. The app checks this repo's Releases for new versions and tells you under the bell when an update is available, then downloads it for you to confirm on Android's install screen.

## How it works

1. Income arrives → you confirm it
2. It's split by percentage into three buckets (e.g. 60% Expenses, 20% Investments, 20% Savings)
3. Investments and savings are planned first — expenses get what's left
4. Every expense, investment and savings withdrawal is logged against its bucket
5. Nothing is auto-logged — you confirm everything
6. Piggy banks let you set money aside from Expenses for a goal

All data lives in a local SQLite database on the device. Settings → Import / Export makes a backup file you control.

## Tech stack

| Component | Choice |
|---|---|
| App | React Native 0.85 + Expo SDK 56 (Android-first) |
| Routing | expo-router (file-based) |
| Local database | expo-sqlite + Drizzle ORM |
| State | Zustand |
| Graphics | react-native-svg, Reanimated 4 |
| Notifications | expo-notifications (local, scheduled) |

## Building it yourself

```bash
cd hundi-reactnative
npm ci
npx expo run:android
```

See [`docs/deployment/tester-apk-build.md`](docs/deployment/tester-apk-build.md) for building a release APK.

## Documentation

- **[Project overview](docs/overview.md)** — what Hundi is, the rules, every feature
- **[Technical overview](docs/tech-overview.md)** — architecture, data model, decisions
- **[Design overview](docs/design-overview.md)** — the neumorphic design system
- **[Build tracker](docs/build-tracker.md)** — what's built and the running bug list

Hundi is built with [Claude Code](https://claude.com/claude-code); the agent definitions and project instructions it uses are in `.claude/agents/` and `CLAUDE.md`.

## License

[MIT](LICENSE) © Devansh Raj
