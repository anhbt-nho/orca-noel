# Orca Noel

A Christmas kit for [Orca](https://github.com/stablyai/orca): two installable plugins plus an optional falling-snow overlay.

## Preview

**Noel Night** with the snow overlay (string lights on, snow piled on the status bar):

![Noel Night with falling snow and string lights](docs/images/noel-night.png)

**Noel Snow** (light theme; the snow turns blue-grey so it stays visible on a light background):

![Noel Snow light theme](docs/images/noel-snow.png)

**Noel Icons** in the file tree (dark and light):

![Noel Icons in dark and light](docs/images/noel-icons.png)

<sub>Previews are rendered from a mock-up of Orca's layout with placeholder content, using the real theme colors, icon files and snow overlay.</sub>

## What's in the kit

| Part | What | How you get it |
|---|---|---|
| `theme/` — **Noel Theme** | Noel Night (dark) + Noel Snow (light) app themes and terminal colors | Orca plugin |
| `icons/` — **Noel Icons** | 26 Christmas SVG file/folder icons | Orca plugin |
| `snow/` — **Snow overlay** | Falling snow that piles up on the status bar, shooting stars, optional string lights | Script, **not** a plugin (see below) |

## Install the theme and icons

1. Orca → Settings → Plugins → **Turn on plugins**.
2. ⋯ → **Catalog sources…** → add `https://github.com/anhbt-nho/orca-noel.git`, ref `main`.
3. Install **Noel Theme** and **Noel Icons** (both are `data` plugins: colors and SVGs only, they run no code and need no approval).
4. Settings → Appearance: choose *Noel Night* or *Noel Snow*, and the *Noel Icons* icon theme.

> **Don't use Install plugin → Git URL with this repo's address.** That flow only reads an `orca-plugin.json`
> at the repository root and fails with *"No readable orca-plugin.json was found"*. This repo holds two plugins in
> subfolders, which Orca only installs through the catalog (steps 1–3 above).

## Snow overlay (optional, macOS)

Orca has no extension point for drawing over its UI, so the snow is injected through Chromium's remote debugging port instead.

```sh
git clone https://github.com/anhbt-nho/orca-noel.git
cd orca-noel
./orca-noel        # starts Orca with --remote-debugging-port=9333 and injects the overlay
```

Requirements: macOS, Node 22+ (global `WebSocket`/`fetch`). Orca must be started *by* this script: if Orca is
already running without the debug port, quit it first (⌘Q). Closing Orca ends the snow.

**Controls.** A **❄ Orca Noel** block sits in the middle of the status bar. Click it for a menu (snow on/off,
sweep the snow, string lights, shortcuts on/off); drag it to move it anywhere (the spot is remembered);
double-click it to put it back in the middle.

Hotkeys (capture phase, so they work inside the terminal): `⌃⌥S` toggle snow · `⌃⌥C` sweep the pile · `⌃⌥L` string lights.
They can clash with other shortcuts, so they can be switched off from the block's menu (remembered).

Sweeping sends a straw broom across the window, swaying side to side as it clears the pile.

Choose the controls with environment variables when starting `./orca-noel`:

| Variable | Values | Default |
|---|---|---|
| `ORCA_NOEL_CONTROLS` | `both` (block + hotkeys) · `block` · `keys` (no block) | `both` |
| `ORCA_NOEL_KEYS` | `1` hotkeys on · `0` off until turned on in the menu | `1` |

Example: `ORCA_NOEL_KEYS=0 ./orca-noel`.
Respects *Reduce motion*. Drawing runs in a Web Worker on an OffscreenCanvas at 1× DPR to keep Orca's UI thread free.

**Security note.** The debug port listens on `127.0.0.1` only, but any process on your machine can use it to
control Orca while it is open. Only use the overlay on a machine you trust, and don't expose that port.

## Development

```sh
orca plugin validate ./theme && orca plugin validate ./icons
orca plugin dev load ./theme   # try changes live
python3 build-icons.py         # regenerate icons/icons/*.svg
```

MIT licensed.
