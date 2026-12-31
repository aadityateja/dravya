# FIELD / VACUUM — DRAVYA

A full-screen hand-responsive abstract field with an evolving synthesized ambient drone.

## Interaction
1. Open the page over HTTPS or localhost.
2. Click **ENTER FIELD** and allow camera permission.
3. Move one or both hands in the webcam's field of view.
4. Raising your hands raises the drone's base frequency.
5. Hand separation changes the field energy and visual perturbation.
6. Use SOUND ON/OFF or EXIT.

## Privacy and display
The video element is hidden and is used only as the input to local MediaPipe hand-landmark detection. No webcam image is displayed in the page. This app does not send camera frames to a DRAVYA server. Browser camera permission indicators may still be visible.

## Local development
Open this folder in VS Code, install the Live Server extension, right-click `index.html`, and choose **Open with Live Server**. Do not open with `file://`; use localhost or HTTPS.

## Add to DRAVYA
Copy this folder into the root of the existing DRAVYA repository as `field-vacuum/`, without replacing the homepage, CNAME, or existing Pages settings. Then:

```bash
git add field-vacuum
git commit -m "Add FIELD VACUUM hand-responsive sound experiment"
git push origin main
```

If Pages publishes the repository root, the intended URL is `https://dravya.space/field-vacuum/`. If it publishes from `/docs`, place the folder inside `/docs`.

## Technology
- MediaPipe Tasks Vision (loaded from jsDelivr)
- Canvas 2D for abstract patterns
- Web Audio API for a continuous synthesized drone

First launch requires internet to load MediaPipe's library and hand-landmarker model. Hand tracking runs in the browser. The drone is synthesized locally; it is not a recording.
