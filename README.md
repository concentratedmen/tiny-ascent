# Tiny Ascent

A stylized **3D vertical climbing & stealth-summit game** built with **Three.js**, **Vite**, and **Vanilla ES Modules**.

You play as a miniature block-toy climber (1:1000 scale) standing at the base of a colossal rectangular box towering through 5 sunlit-to-tempest biomes up to `1000m`. Manage slippery hand grips, rest on cantilevered wooden ledges, fend off swooping birds, clinging critters, and rival climbers, brave freezing summit storms, and finally sneak past a giant sleeping dinosaur at the golden rooftop sanctuary to place the sword beside him and **poke** your way to victory!

## Features

- **1:1000 Monolith Scale & 5 Vertical Biomes**: Kraft Base (`0–200m`), Sun-Baked Band (`200–450m`), Cloudbank Steel (`450–700m`), Alpine Tempest (`700–920m`), and Golden Summit (`920–1000m`) with dynamic GLSL sky gradients, fog, wind ribbons, rain/sleet/snow particles, and lightning flashes.
- **Tactile Slippery Climbing Controls**: Dual-Hand Challenge mode (`Q` / `E` or Left/Right Mouse to clamp hands + `WASD`/Arrows to reach + `SPACE` lunge/kick + `C` chalk hands) plus an optional Standard Auto-Grip mode in Settings.
- **Upgradeable Grip & Gear**: Earn Climb Points (`CP`) from altitude, rhythm combos, gold studs, clean dodges, and rest ledges. Upgrade **Grip Strength**, **Climb Speed**, **Stamina Reserve**, **Chalk & Gloves**, and **Kick & Balance**. Progress persists automatically in `localStorage`.
- **Dynamic Hazards with Counterplay**: Swooping **Birds** (bash sideways), clinging **Critters** (latch onto your ankles and pull down — kick off with `SPACE`), and rope-rappelling **Rival Climbers** (yank you downward — shove or sidestep!).
- **Sleeping Dinosaur Summit Finale**: Reach `1000m` to find a huge breathing dinosaur atop the golden summit. Claim the sword from the plinth, **hold `SHIFT` to tiptoe quietly** around twig patches, set the blade beside him (`F`), and **poke** (`SPACE`/`F`) before his wakefulness meter hits 100%!
- **Procedural Web Audio Synthesizer**: Plastic snaps, rubber slips, chalk puffs, wind/storm beds, thunder, falling whistles, snoring, dinosaur roar, and victory fanfare—zero external audio files.
- **Rich Settings**: Volume/mute sliders, difficulty presets (`Easy Breeze`, `Classic Ascent`, `Brutal Storm`), fall penalty toggle (`Purist` vs `Rest Ledge Checkpoints`), camera angles, weather intensity, graphics quality, reduced motion, and 6 figure suit colors.

## Controls

| Action | Climbing | Golden Summit |
| --- | --- | --- |
| Grip Left / Right Hand | `Q` / `E` (or Left / Right Mouse) | — |
| Move / Reach | `WASD` or `Arrow Keys` | `WASD` or `Arrow Keys` |
| Lunge / Kick / Poke | `SPACE` | `SPACE` or `F` |
| Tiptoe Quietly | — | Hold `SHIFT` |
| Apply Chalk | `C` | — |
| Open Upgrade Shop | `U` or `B` | `U` or `B` |
| Cycle Camera Angle | `V` | `V` |
| Pause | `Esc` or `P` | `Esc` or `P` |

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Android APK (Native Mobile Edition)

The `android/` folder wraps **Tiny Ascent** into a signed, offline-ready Android APK (`com.tinyascent.game`) using **WebViewAssetLoader** (serving the Vite bundle from `https://appassets.androidplatform.net/assets/index.html` with full WebGL 2, ES modules, and `localStorage`), **sticky immersive landscape fullscreen**, **display-cutout safe areas**, **native `VibrationEffect` haptics**, **Back-button pause/close handling**, **keep-screen-on**, and a **custom Pixar-style adaptive icon**.

Mobile touch controls include a **virtual analog thumbstick** (left thumb), independent multi-touch **`L Grip` / `R Grip`**, **`Lunge / Kick`**, **`Chalk`**, and a summit **`Sneak` toggle**.

Build locally (requires JDK 17/21, Gradle 8.8+, and Android SDK 35):

```bash
npm run build:apk
```

The signed release APK outputs to `android/app/build/outputs/apk/release/app-release.apk`.

## Optional Firebase Hosting & Global Leaderboard

The app works offline using `localStorage`. To deploy and enable Cloud Firestore leaderboard sync:

1. Copy `.env.example` to `.env` and fill in `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_API_KEY`.
2. Build and deploy non-interactively using `FIREBASE_TOKEN` (or `GOOGLE_APPLICATION_CREDENTIALS`):

```bash
npm run build
npx -y firebase-tools@latest deploy --only hosting,firestore:rules --non-interactive --project <PROJECT_ID>
```

Security rules live in `firestore.rules` (strict schema validation, immutable scoreboard entries, bounded query limit).
