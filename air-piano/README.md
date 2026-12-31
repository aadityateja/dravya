# AIR PIANO — DRAVYA

A browser-based, two-handed virtual string instrument.

- Left hand: pinch thumb + index finger, then move to draw a string.
- Release the pinch to register the string.
- Right index finger: move across a registered string to pluck it.
- Seven strings are assigned in order: C4, D4, E4, F4, G4, A4, B4.
- Tap the note buttons to preview/tune the notes without hand gestures.

## Files

- `index.html` — page structure
- `style.css` — piano-inspired interface
- `app.js` — MediaPipe tracking, gesture detection, string drawing and Web Audio synthesis

## Run locally in VS Code

1. Open this folder in VS Code.
2. Install the **Live Server** extension (Ritwick Dey).
3. Right-click `index.html` and choose **Open with Live Server**.
4. Open the localhost URL shown by VS Code, usually `http://127.0.0.1:5500`.
5. Press **START CAMERA** and allow camera permission.

Do not open `index.html` by double-clicking it as a `file://` URL. Camera access requires a secure context: HTTPS or localhost.

## Publish inside the DRAVYA website

This project is designed to live in a folder named `air-piano` in the root of the existing DRAVYA website repository.

Expected repository layout:

```text
dravya/
├── index.html
├── ...existing DRAVYA files...
└── air-piano/
    ├── index.html
    ├── style.css
    ├── app.js
    └── README.md
```

Do not replace the existing DRAVYA homepage or change its existing GitHub Pages configuration just to add this experiment.

### Git workflow

Clone the existing repository if it is not already on your computer:

```bash
git clone https://github.com/aadityateja/dravya.git
cd dravya
```

Copy the four AIR PIANO files into a new `air-piano` folder in the repository root. Then:

```bash
git add air-piano
git commit -m "Add AIR PIANO hand-tracked instrument"
git push
```

If you already have a local clone, use that folder instead of cloning a second copy. Pull the latest changes before editing if other changes may have been made on GitHub.

### GitHub Pages

If the existing DRAVYA site is already deployed from the repository root on its current publishing branch, adding this folder and pushing it should publish the new page automatically. Preserve the repository's existing Pages source and custom-domain settings.

If Pages is configured to publish from `/docs`, put the `air-piano` folder inside `docs/` instead. If the repository uses a GitHub Actions deployment workflow, make sure that workflow includes the new folder in the published artifact.

Likely URL with the existing custom domain:

`https://dravya.space/air-piano/`

Repository Pages fallback (if enabled):

`https://aadityateja.github.io/dravya/air-piano/`

The exact public URL depends on the repository's current Pages configuration and DNS/custom-domain setup.

## Dependencies and network

No npm build step is required. The page imports MediaPipe Tasks Vision from jsDelivr and loads Google's hand-landmarker model from Google Cloud Storage. The first start therefore needs an internet connection.

The webcam video and hand-landmark inference run in the browser. The camera stream is not uploaded by this app. MediaPipe may send product usage/diagnostic metrics according to its own service terms; review Google's MediaPipe privacy information before public deployment.

## Controls

- START CAMERA — request camera permission and initialize tracking/audio.
- STOP — stop the webcam stream.
- CLEAR STRINGS — remove all created strings.
- SWAP HANDS — invert the left/right assignment if your webcam or setup labels hands unexpectedly.
- Note buttons — play C4 through B4 for tuning.

## Current prototype limitations

- This is a gesture-controlled prototype, not yet a physically calibrated string instrument.
- The sound is synthesized with additive oscillators; it is piano-like, not a sampled acoustic piano.
- Crossing detection uses the index fingertip's frame-to-frame path. Lighting, camera angle, hand occlusion and movement speed can affect detection.
- Seven notes C4–B4 are provided. The next C5 can be added as an eighth string if desired.
- Best tested in a recent desktop Chrome or Edge browser with the webcam positioned so both hands remain visible.
