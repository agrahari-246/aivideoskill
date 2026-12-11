# Cartoon Audio Short — Video Skill

Generate vertical animated cartoon shorts (1080×1920, 30 fps) from a voiceover + script. Built on the `claude-animated-shorts` Pen library (MIT). Output is exactly as long as the voiceover, with synthesized music at −6 dB vs voice (50 %) and SFX at or below.

## Files

| File | Purpose |
|------|---------|
| `cartoon-audio-short/SKILL.md` | Full skill spec: 6-stage pipeline (intake → ideas → script → build → render → deliver) |
| `cartoon-audio-short/kit/` | Read-only engine + tools (copy into each new project) |
| `studysmart_script.txt` | Example script |
| `studysmart_voiceover.wav` | Example voiceover |
| `StudySmart.mp4` | Example output (with voiceover) |
| `StudySmart_novoice.mp4` | Example output (music + SFX only) |

## VS Code Setup

### 1. Prerequisites

Install these on Windows (all available via winget or direct download):

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 22.6+ | `winget install OpenJS.NodeJS` |
| Python 3 | 3.11+ | `winget install Python.Python.3` |
| ffmpeg | any | `winget install ffmpeg` |
| Git | any | `winget install Git.Git` |

Verify:
```
node --version
python --version
ffmpeg -version
git --version
```

### 2. Install Python dependencies

```
pip install numpy Pillow scipy
```

### 3. Install Playwright + Chromium

```
npm install -g playwright
npx playwright install chromium
```

### 4. Open the project in VS Code

```
code C:\videoskill
```

Open the `cartoon-audio-short/` folder or the whole workspace. The kit at `cartoon-audio-short/kit/` is read-only — copy it into a new project folder for each video.

## Creating a New Video

### Step A: Set up the project

From a terminal (PowerShell or VS Code integrated terminal):

```bash
bash cartoon-audio-short/kit/tools/setup.sh ~/shorts/<slug>
```

Example:
```bash
bash cartoon-audio-short/kit/tools/setup.sh ~/shorts/mystory
```

This copies the engine, installs three.js r160, builds `web/toon.js`, and links Playwright. Output:

```
ready: ~/shorts/mystory (story.js is the Mountain Man example: replace its world layout and shots for the new story)
```

### Step B: Prepare your assets

Place two files in the project root:

| File | Format | Notes |
|------|--------|-------|
| `voice.mp3` or `voice.wav` | Audio | Your narration, exported **without music** |
| `script.txt` | Text | Exact words spoken (drives frame-perfect timing) |

### Step C: Align script to voice

```bash
python3 timing.py voice.mp3 script.txt --out work
```

This writes `work/words.json`, `work/phrases.json`, `work/segments.json`. Check `work/phrases.json` — pauses should fall at sentence ends. Total frames = round(duration × 30).

### Step D: Write the shot plan

Create `work/PLAN.md` — one row per shot: frames, words, setting, light, camera move, characters/poses/expressions, effects, SFX cues. See `cartoon-audio-short/kit/example/PLAN_mountain_man.md` for the worked example.

### Step E: Customize the world

Edit `web/story.js` (pure functions of frame number: shots, cameras, lights, actors, FX). Edit `web/main.js` for the world builder (terrain, houses, sky, lights, cards). Edit `web/cast.js` + `web/castdefs.js` for character designs.

After editing `cast.js` or `toonbase.js`, rebuild:

```bash
cat web/toonbase.js web/cast.js > web/toon.js
```

### Step F: Generate audio stems

```bash
python3 audio.py ../voice.mp3 audio/
python3 mix.py ../voice.mp3 audio/music.wav audio/sfx.wav audio/mix.wav
```

`mix.py` locks music to exactly −6 dB vs voice gated RMS and caps SFX peaks at 0.7× voice peak. Confirm output shows music at −6.00 dB vs voice.

### Step G: Look check (stills contact sheet)

Render stills at each shot's middle:

```bash
node render.mjs stills/a "5,40,90,..."
python3 sheet.py stills/a stills/sheet_a.jpg
```

Review `stills/sheet_a.jpg` for framing traps (mirrored text, camera inside terrain, characters hidden behind pillars, etc.) before the full render.

### Step H: Render frames

```bash
for i in 1 2 3 4 5 6; do RESUME=1 node render.mjs frames "0-<N-1>" && break; done
```

Uses Playwright + Chromium with SwiftShader (CPU WebGL, ~3–10 s/frame). A 42 s short ≈ 75 min on 2 cores. `RESUME=1` continues after interruptions.

### Step I: Encode + finish

```bash
bash finish.sh "Your Title"
```

Applies −14 LUFS linear gain + −1 dBFS peak limiter, encodes H.264 CRF 17 + AAC, runs freeze/black/loudness QA, writes `out/qa_sheet.jpg`. Deliver `out/<Title>.mp4`.

## Method 2: Use the Web Frontend (Easier)

Instead of running every command manually, use the built-in web frontend with a backend server that runs the pipeline for you.

### 2.1 Install backend dependencies

```
npm install
```

### 2.2 Start the server

```
node server.js
```

The server starts on `http://localhost:3000`. Open `http://localhost:3000/frontend.html` in your browser.

### 2.3 Generate a video

1. **Upload** your `script.txt` and voiceover (`voice.mp3` or `voice.wav`) via the drag-and-drop areas
2. **Click "Generate Video"** — the pipeline runs step-by-step:
   - Timing alignment → audio synthesis → frame rendering → MP4 encoding
3. **Watch live logs** streamed from the server via WebSocket
4. **Download** the finished MP4 when "Deliver" completes

Rendering takes 45–90 minutes for a 60s short (CPU-based via Playwright/SwiftShader).

## Key Rules (from SKILL.md)

- **Never edit or re-time the voice** — picture is timed to it.
- **Audio levels**: music at 50 % of voice (−6 dB gated RMS), SFX at 50 % or less, peaks capped at 0.7× voice peak. Mix only via `mix.py` — no ducking/compression.
- **No captions unless asked**. Diegetic text must read correctly (not mirrored).
- **Stories, characters, shots always original** — never recreate another creator's video shot for shot.
- **No real named living people, no brand mascots/logos.**
- **Every visual reaction lands 0–3 frames before its word.**
- **Keep the user informed with a task list.** Send a stills contact sheet before the long render.

## VS Code Extensions (recommended)

- Python
- ESLint
- Prettier
- Live Server (for previewing `index.html`)

## Example Output

`StudySmart.mp4` in this repo was generated from `studysmart_script.txt` + `studysmart_voiceover.wav` using this exact pipeline. `StudySmart_novoice.mp4` is the same video with only generated music + SFX.

## License

Engine code: MIT (see `cartoon-audio-short/kit/THIRD_PARTY_LICENSE_claude-animated-shorts.txt`). Three.js r160: MIT. Pen API from `mromidev/claude-animated-shorts`: MIT.
