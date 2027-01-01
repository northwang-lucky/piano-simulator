[English](README.md) | [简体中文](README.zh.md)

# Piano Simulator

An 88-key piano simulator for the web browser and the desktop (Windows and macOS via Electron). It uses real grand piano samples, supports importing sheet music, offers practice and auto-play modes, and lets you record performances and export them as WAV or MP3 files.

## Download & Install

Official desktop installers are published on the [GitHub Releases](https://github.com/northwang-lucky/piano-simulator/releases) page whenever a release tag is published. If no release is listed yet, you can [build from source](#build-desktop-from-source) on your own machine.

Pick the file that matches your computer (`<version>` is the release version number, such as `0.1.0`):

| Your computer | Installer file |
| --- | --- |
| Windows 64-bit (most PCs) | `piano-simulator-<version>-win-x64.exe` |
| Windows 32-bit (older devices) | `piano-simulator-<version>-win-ia32.exe` |
| Mac with Apple silicon (M1 / M2 / M3 / M4, etc.) | `piano-simulator-<version>-mac-arm64.dmg` |
| Mac with Intel processor | `piano-simulator-<version>-mac-x64.dmg` |

Not sure which chip your Mac has? Click the Apple menu in the top-left corner → **About This Mac** and check **Chip**.

What you will see after installing:

- **macOS**: Open the `.dmg` and drag `钢琴模拟器.app` to **Applications**. Launchpad, the Dock, and the top-left app menu all show the Chinese name **钢琴模拟器**.
- **Windows**: Run the `.exe` installer. Desktop and Start menu shortcuts are named **钢琴模拟器**. The main program file is `PianoSimulator.exe` and the default install folder is `%LocalAppData%\Programs\PianoSimulator`.

### First-Launch Notes (Unsigned Builds)

The installers are not signed with a commercial code-signing certificate (macOS builds use ad-hoc signing without Apple notarization). This is expected; here is how to open the app the first time:

- **Windows**: If Microsoft Defender SmartScreen shows a blue warning, click **More info** → **Run anyway**, then follow the installer.
- **macOS**: If macOS says the developer cannot be verified, open **System Settings → Privacy & Security**, scroll down, and click **Open Anyway**. Alternatively, drag `钢琴模拟器.app` into **Applications** and run this command once in Terminal (it only clears the download quarantine flag for this app):

  ```bash
  xattr -dr com.apple.quarantine /Applications/钢琴模拟器.app
  ```

## Features

- **88-key grand piano (A0–C8, MIDI 21–108)**: Built from 60 real recordings of the Salamander Grand Piano V3 (two velocity layers), pitch-shifted to cover all 88 keys with up to 96 simultaneous voices.
- **Four score modes**: Auto Play (自动演奏), Free Follow (自由跟弹), Wait Mode (等待模式, waits for you to play the right notes), and Range Practice (区间练习, loop a section). Score sessions start with a short countdown.
- **Sheet music import**:
  - MIDI files: `.mid`, `.midi`
  - Uncompressed MusicXML files: `.musicxml`, `.xml` (compressed `.mxl` is not supported yet; save or export uncompressed MusicXML instead)
  - Multi-track / multi-part selection and an adjustable split point between left and right hands.
  - Three built-in demo pieces: Minuet (小步舞曲), Canon (卡农), and Ode to Joy (欢乐颂), so you can start playing without importing any files.
- **Five assist options** (in the Assist panel, saved automatically between launches):
  - **Auto Transpose (自动升降调)**: Adjusts the active key mapping to match the score's pitches.
  - **Sustain Mode (延音模式)**: Off, Sustained, or Score-aware sustain; holding `Space` always adds manual sustain on top.
  - **Auto Black Keys (自动黑键)**: The app plays black-key notes for you while you focus on white keys.
  - **Auto Play Out-of-Range (超范围自动代弹)**: Automatically plays notes outside your current key range; when off, the other hand helps cover them first.
  - **Auto Key Velocity (自动按键力度)**: Plays your pressed notes at the velocity written in the score (falling back to 80).
- **Master volume (整体音量)**: A speaker button and gold slider at the bottom right provide integer 0–200% control (100% by default), with linear gain up to 2×. Mute and restore the most recent non-zero level, which is remembered between launches. Only live playback changes; WAV / MP3 exports keep their original loudness. Dense chords at levels above 100% may clip.
- **Flexible key mapping & dynamics**: Customize key bindings per hand or bind keys to specific pitches. Three keyboard velocity levels (soft / normal / accent) plus position-sensitive mouse velocity. All mappings persist locally.
- **Recording, replay & audio export**:
  - Recordings store note and sustain-pedal events (not audio), kept locally in IndexedDB. Limits: up to **50 recordings** or **50 MB** total, whichever comes first.
  - Replay synthesizes sound live from the recorded events. You can start a replay only while the simulator is idle (an active score session or performance blocks starting one).
  - Export to **WAV** or **MP3** rendered offline for clean, complete audio. In the desktop app, exported files are saved straight to your system **Downloads** folder (same-name files get ` (1)` appended automatically instead of overwriting). In the browser, files download through the normal browser download flow.
- **Desktop experience**: Custom 32px dark walnut wood title bar paired with native window controls (macOS traffic lights, Windows minimize / maximize / close buttons). Single-instance lock, and timers keep running smoothly even when the window is minimized.

## Default Keyboard Controls

Each hand controls a 12-semitone window (one octave, including black keys). Default range: left hand **C3–B3**, right hand **C4–B4**.

| Action | Default keys |
| --- | --- |
| Left hand (in pitch order, C → B) | `Z` `S` `X` `D` `C` `V` `G` `B` `H` `N` `J` `M` (white keys: `Z X C V B N M`) |
| Right hand (in pitch order, C → B) | `Y` `7` `U` `8` `I` `O` `0` `P` `-` `[` `=` `]` (white keys: `Y U I O P [ ]`) |
| Left hand down / up one octave | `Q` / `E` |
| Right hand down / up one octave | `,` (Comma) / `.` (Period) |
| Soft velocity (60) | Hold **Left Shift** while pressing a note key |
| Normal velocity (80) | Press a note key without Shift |
| Accent velocity (115) | Hold **Right Shift** while pressing a note key |
| Manual sustain pedal | Hold `Space` |
| Mouse playing | Click or drag on piano keys (lower on the key = stronger velocity, between 50 and 115) |

Notes on customization:

- Open **按键映射** (Key Mapping) in the app to remap any slot or bind extra keys to specific notes.
- `Q`, `E`, `,`, `.`, and `Space` are reserved for octave shifting and sustain and cannot be bound to notes.
- If you bind a Shift key to a note in a custom mapping, that Shift key plays the note instead of modifying velocity.

## Run in a Web Browser

Requirements: **Node.js >= 20.19** and npm. This repository's `.npmrc` pins the official npm registry (`https://registry.npmjs.org/`).

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. Browsers block audio until you interact with the page, so click a piano key once to unlock sound (the app shows an audio-unlock prompt if needed).

Production web build:

```bash
npm run build
npm run preview
```

Static files are written to `dist/`.

## Build Desktop from Source

Requirements: **Node.js >= 20.19**, npm, and a working build environment for your OS. Packaging is best done on the target operating system (or via GitHub Actions) so native installers and icons are produced reliably.

```bash
npm ci
# If Electron's binary was not downloaded during npm ci, run once:
node node_modules/electron/install.js
```

Common commands:

| Command | What it does |
| --- | --- |
| `npm run electron:dev` | Starts Vite dev server and opens Electron with hot reload |
| `npm run build && npm run electron:start` | Builds `dist/` and launches Electron with the production `app://bundle` protocol |
| `npm run electron:pack:dir` | Packages an unpacked app folder into `release/` (fastest local check) |
| `npm run electron:pack:mac` | Builds a macOS `.dmg` into `release/` (arm64 on Apple silicon, x64 on Intel) |
| `npm run electron:pack:win` | Builds a Windows NSIS `.exe` installer into `release/` |

To build both macOS CPU architectures explicitly:

```bash
npm run build
npx electron-builder --mac dmg --arm64 --publish never
npx electron-builder --mac dmg --x64 --publish never
```

## Project Overview (for Developers)

- **UI**: React 19 + TypeScript + Vite (`src/ui/`), keyboard/mouse input (`src/input/`).
- **Domain & sessions**: Pure music models, key mapping, events and sustain logic (`src/core/`); score, practice, assist and recording session logic (`src/app/`).
- **Audio**: Web Audio API sample engine (`src/audio/`) and offline export pipeline (`src/export/`) with `wasm-media-encoders` for MP3.
- **Persistence**: IndexedDB for recordings (`src/storage/`) and `localStorage` for mappings and assist settings.
- **Desktop shell**: Electron main/preload (`electron/`), `electron-builder.yml`, GitHub Actions workflows in `.github/workflows/`.
- **Tests & checks**: `npm run typecheck`, `npm test` (Vitest), `npm run build`.

Engineering rules and CI / release details are in [AGENTS.md](AGENTS.md). Release history lives in [CHANGELOG.md](CHANGELOG.md).

## Third-Party Licenses & Credits

- **Piano samples**: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by **Alexander Holm**, licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). This project selects 30 root notes × 2 velocity layers (60 files) without transcoding or waveform editing. Full attribution and license text: [`src/assets/licenses/Salamander-CC-BY-3.0.md`](src/assets/licenses/Salamander-CC-BY-3.0.md).
- **MP3 encoding**: `wasm-media-encoders` (package MIT license) embedding the **LAME 3.100** encoder core (LGPL-2.0). The WASM binary is loaded locally so users can replace it.
- **MIDI parsing**: `@tonejs/midi`.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `src/assets/licenses/` for complete license texts and source links.
