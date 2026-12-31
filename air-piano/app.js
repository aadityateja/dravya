import {
  FilesetResolver,
  HandLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/vision_bundle.mjs";

// AIR PIANO — DRAVYA
// Left hand draws; right index finger plucks.
// Camera frames and hand landmarks are processed locally in the browser.

const $ = (id) => document.getElementById(id);

const video = $("webcam");
const stage = $("workspace");
const stageCanvas = $("stageCanvas");
const stageCtx = stageCanvas.getContext("2d");
const handCanvas = $("handCanvas");
const handCtx = handCanvas.getContext("2d");

const startButton = $("startButton");
const stopButton = $("stopButton");
const clearButton = $("clearButton");
const swapButton = $("swapButton");
const statusLine = $("statusLine");
const systemState = $("systemState");
const cameraState = $("cameraState");
const cameraCard = $("cameraCard");
const placeholder = $("cameraPlaceholder");
const emptyHint = $("emptyHint");
const activeNoteName = $("activeNoteName");
const activeFrequency = $("activeFrequency");
const stringCount = $("stringCount");
const stringLedger = $("stringLedger");
const toast = $("toast");

const NOTES = [
  { name: "C4", frequency: 261.63 },
  { name: "D4", frequency: 293.66 },
  { name: "E4", frequency: 329.63 },
  { name: "F4", frequency: 349.23 },
  { name: "G4", frequency: 392.00 },
  { name: "A4", frequency: 440.00 },
  { name: "B4", frequency: 493.88 }
];

const COLORS = {
  cyan: "#72d7ff",
  orange: "#ffb45f",
  green: "#8cf0c0",
  white: "#edf2fb",
  muted: "#8e9bb2"
};

const HAND_CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],
  [0,17]
];

let landmarker = null;
let cameraStream = null;
let animationFrame = null;
let lastVideoTime = -1;
let audioContext = null;
let masterGain = null;

let strings = [];
let isDrawing = false;
let currentStroke = [];
let previousRightTip = null;
let swapHands = false;
let lastPluckAt = new Map();
let toastTimer = null;
let lastFrameHands = { left: null, right: null };

const MAX_STRINGS = 7;

function setStatus(message) {
  statusLine.textContent = message;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1900);
}

function resizeCanvases() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const stageRect = stage.getBoundingClientRect();
  stageCanvas.width = Math.round(stageRect.width * dpr);
  stageCanvas.height = Math.round(stageRect.height * dpr);
  stageCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const videoRect = handCanvas.getBoundingClientRect();
  handCanvas.width = Math.max(1, Math.round(videoRect.width * dpr));
  handCanvas.height = Math.max(1, Math.round(videoRect.height * dpr));
  handCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resizeCanvases);
new ResizeObserver(resizeCanvases).observe(stage);
new ResizeObserver(resizeCanvases).observe(handCanvas);
resizeCanvases();

function stagePoint(landmark) {
  const rect = stage.getBoundingClientRect();
  // Mirror x so the interaction follows the mirrored preview.
  return {
    x: (1 - landmark.x) * rect.width,
    y: landmark.y * rect.height
  };
}

function previewPoint(landmark) {
  const rect = handCanvas.getBoundingClientRect();
  return {
    x: (1 - landmark.x) * rect.width,
    y: landmark.y * rect.height
  };
}

function distance2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isPinching(landmarks) {
  const thumb = landmarks[4];
  const index = landmarks[8];
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];

  const pinchDistance = Math.hypot(
    thumb.x - index.x,
    thumb.y - index.y
  );
  const palmScale = Math.hypot(
    wrist.x - middleMcp.x,
    wrist.y - middleMcp.y
  );

  return pinchDistance < palmScale * 0.38;
}

function drawHandOverlay(results) {
  const rect = handCanvas.getBoundingClientRect();
  handCtx.clearRect(0, 0, rect.width, rect.height);

  if (!results.landmarks) return;

  results.landmarks.forEach((landmarks, index) => {
    const category = results.handedness?.[index]?.[0]?.categoryName || "Unknown";
    const assigned = assignedHand(category);
    const color = assigned === "left" ? COLORS.green : COLORS.orange;
    const points = landmarks.map(previewPoint);

    handCtx.lineWidth = 2;
    handCtx.strokeStyle = color;
    handCtx.globalAlpha = 0.82;

    for (const [a, b] of HAND_CONNECTIONS) {
      handCtx.beginPath();
      handCtx.moveTo(points[a].x, points[a].y);
      handCtx.lineTo(points[b].x, points[b].y);
      handCtx.stroke();
    }

    handCtx.globalAlpha = 1;
    points.forEach((point, pointIndex) => {
      const radius = [4, 8, 12, 16, 20].includes(pointIndex) ? 3.2 : 1.8;
      handCtx.beginPath();
      handCtx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      handCtx.fillStyle = pointIndex === 8 ? "#ffffff" : color;
      handCtx.fill();
    });

    const wrist = points[0];
    handCtx.font = "10px monospace";
    handCtx.fillStyle = color;
    handCtx.fillText(assigned.toUpperCase(), wrist.x + 7, wrist.y - 8);
  });
}

function assignedHand(modelLabel) {
  // The raw webcam frame is not mirrored before inference.
  // MediaPipe handedness labels assume a mirrored/selfie input,
  // so invert them to match the user's physical left and right hands.
  let label = modelLabel === "Left" ? "right" : "left";
  if (swapHands) label = label === "left" ? "right" : "left";
  return label;
}

function pointCross(a, b, c, d) {
  const orient = (p, q, r) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);

  return (
    ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) &&
    ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))
  );
}

function pathCrossed(path, previous, current) {
  for (let i = 0; i < path.length - 1; i++) {
    if (pointCross(previous, current, path[i], path[i + 1])) return true;
  }
  return false;
}

function createString(path) {
  if (strings.length >= MAX_STRINGS) {
    setStatus("All seven strings are in place. Clear the instrument to start again.");
    showToast("SEVEN STRINGS ALREADY CREATED");
    return;
  }

  if (path.length < 5) {
    setStatus("That line was too short. Draw a longer string.");
    return;
  }

  let length = 0;
  for (let i = 1; i < path.length; i++) {
    length += distance2D(path[i - 1], path[i]);
  }
  if (length < 75) {
    setStatus("That line was too short. Draw a longer string.");
    return;
  }

  const note = NOTES[strings.length];
  strings.push({
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${strings.length}`,
    note: note.name,
    frequency: note.frequency,
    path: path.map(p => ({ x: p.x, y: p.y })),
    lastPlayed: 0,
    phase: Math.random() * Math.PI * 2
  });

  updateLedger();
  emptyHint.classList.add("hidden");
  setStatus(`STRING ${strings.length} REGISTERED · ${note.name} · ${note.frequency.toFixed(2)} HZ`);
  showToast(`${note.name} STRING CREATED`);
}

function updateLedger() {
  stringCount.textContent = `${String(strings.length).padStart(2, "0")} / 07`;
  stringLedger.innerHTML = "";

  if (!strings.length) {
    const empty = document.createElement("span");
    empty.className = "ledger-empty";
    empty.textContent = "Strings you draw will appear here.";
    stringLedger.appendChild(empty);
    emptyHint.classList.remove("hidden");
    return;
  }

  strings.forEach((string, index) => {
    const chip = document.createElement("div");
    chip.className = "ledger-chip";
    const number = document.createElement("span");
    number.textContent = `STRING 0${index + 1}`;
    const note = document.createElement("strong");
    note.textContent = string.note;
    const freq = document.createElement("span");
    freq.textContent = `${string.frequency.toFixed(1)} HZ`;
    chip.append(number, note, freq);
    stringLedger.appendChild(chip);
  });
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.72;
    masterGain.connect(audioContext.destination);
  }
  if (audioContext.state === "suspended") audioContext.resume();
}

function playNote(noteName, velocity = 0.75) {
  ensureAudio();
  const note = NOTES.find(n => n.name === noteName);
  if (!note) return;

  const now = audioContext.currentTime;
  const output = audioContext.createGain();
  output.gain.setValueAtTime(0.0001, now);
  output.gain.exponentialRampToValueAtTime(Math.max(0.08, velocity * 0.22), now + 0.012);
  output.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
  output.connect(masterGain);

  // A simple additive, piano-like tone. This is synthesized audio,
  // not a sampled acoustic piano recording.
  const partials = [
    { ratio: 1, gain: 1 },
    { ratio: 2.01, gain: 0.34 },
    { ratio: 3.99, gain: 0.15 },
    { ratio: 6.02, gain: 0.07 }
  ];

  partials.forEach((partial, index) => {
    const oscillator = audioContext.createOscillator();
    const partialGain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = note.frequency * partial.ratio;
    partialGain.gain.value = partial.gain * (index === 0 ? 1 : 0.8);
    oscillator.connect(partialGain);
    partialGain.connect(output);
    oscillator.start(now);
    oscillator.stop(now + 1.7);
  });

  activeNoteName.textContent = note.name;
  activeFrequency.textContent = `${note.frequency.toFixed(2)} HZ · C MAJOR`;
  $("activeNote").classList.add("is-playing");
  document.querySelectorAll(".note-key").forEach(button => {
    button.classList.toggle("is-active", button.dataset.note === note.name);
  });
  setTimeout(() => {
    document.querySelectorAll(".note-key").forEach(button => button.classList.remove("is-active"));
  }, 260);
}

function pluckCrossings(previous, current) {
  if (!previous || distance2D(previous, current) < 3) return;

  const now = performance.now();

  strings.forEach((string, index) => {
    const last = lastPluckAt.get(string.id) || 0;
    if (now - last < 260) return;

    if (pathCrossed(string.path, previous, current)) {
      const speed = Math.min(1, distance2D(previous, current) / 65);
      playNote(string.note, 0.35 + speed * 0.65);
      string.lastPlayed = now;
      lastPluckAt.set(string.id, now);
      setStatus(`PLUCKED ${string.note} · ${string.frequency.toFixed(2)} HZ`);
      showToast(`${string.note}  /  ${string.frequency.toFixed(2)} HZ`);
    }
  });
}

function finishDrawing() {
  if (!isDrawing) return;
  createString(currentStroke);
  isDrawing = false;
  currentStroke = [];
}

function processHands(results) {
  const detected = { left: null, right: null };

  if (results.landmarks) {
    results.landmarks.forEach((landmarks, index) => {
      const rawLabel = results.handedness?.[index]?.[0]?.categoryName || "Unknown";
      const label = assignedHand(rawLabel);
      if (label === "left" || label === "right") {
        detected[label] = landmarks;
      }
    });
  }

  lastFrameHands = detected;

  // LEFT HAND: pinch to draw, release to register.
  const left = detected.left;
  if (left) {
    const tip = stagePoint(left[8]);
    if (isPinching(left)) {
      if (!isDrawing) {
        isDrawing = true;
        currentStroke = [tip];
        setStatus("LEFT HAND · DRAWING A STRING");
      } else {
        const last = currentStroke[currentStroke.length - 1];
        if (distance2D(last, tip) > 3.5) currentStroke.push(tip);
      }
    } else {
      finishDrawing();
    }
  } else {
    finishDrawing();
  }

  // RIGHT HAND: index fingertip trajectory plucks a string.
  const right = detected.right;
  if (right) {
    const tip = stagePoint(right[8]);
    pluckCrossings(previousRightTip, tip);
    previousRightTip = tip;
  } else {
    previousRightTip = null;
  }
}

function drawSmoothPath(ctx, points, color, width, alpha = 1) {
  if (!points || points.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
  ctx.restore();
}

function renderStage() {
  const rect = stage.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  stageCtx.clearRect(0, 0, width, height);

  // Draw registered strings and their damped vibration.
  strings.forEach((string, index) => {
    const elapsed = (performance.now() - string.lastPlayed) / 1000;
    const vibrating = elapsed >= 0 && elapsed < 0.65;
    const decay = vibrating ? Math.exp(-5.5 * elapsed) : 0;
    const path = string.path.map((point, pointIndex) => {
      const normalized = pointIndex / Math.max(1, string.path.length - 1);
      const displacement = vibrating
        ? Math.sin(normalized * Math.PI * 9 + elapsed * 48 + string.phase) * 7 * decay
        : 0;
      return { x: point.x, y: point.y + displacement };
    });

    // Subtle glow
    drawSmoothPath(stageCtx, path, vibrating ? COLORS.orange : COLORS.cyan, vibrating ? 7 : 4, 0.10);
    drawSmoothPath(stageCtx, path, vibrating ? COLORS.orange : COLORS.cyan, vibrating ? 2.5 : 1.7, 0.95);

    const first = path[0];
    const last = path[path.length - 1];
    [first, last].forEach(point => {
      stageCtx.beginPath();
      stageCtx.arc(point.x, point.y, 3.2, 0, Math.PI * 2);
      stageCtx.fillStyle = COLORS.white;
      stageCtx.fill();
    });

    const middle = path[Math.floor(path.length / 2)];
    stageCtx.font = "500 11px 'DM Mono', monospace";
    stageCtx.fillStyle = vibrating ? COLORS.orange : COLORS.white;
    stageCtx.fillText(string.note, middle.x + 10, middle.y - 12);
    stageCtx.font = "9px 'DM Mono', monospace";
    stageCtx.fillStyle = COLORS.muted;
    stageCtx.fillText(`0${index + 1}`, first.x + 8, first.y + 17);
  });

  // Live left-hand drawing preview.
  if (isDrawing && currentStroke.length > 1) {
    drawSmoothPath(stageCtx, currentStroke, COLORS.green, 2.2, 0.95);
    const tip = currentStroke[currentStroke.length - 1];
    stageCtx.beginPath();
    stageCtx.arc(tip.x, tip.y, 5, 0, Math.PI * 2);
    stageCtx.fillStyle = COLORS.green;
    stageCtx.fill();
  }

  // Right-hand fingertip cursor.
  if (lastFrameHands.right) {
    const tip = stagePoint(lastFrameHands.right[8]);
    stageCtx.beginPath();
    stageCtx.arc(tip.x, tip.y, 10, 0, Math.PI * 2);
    stageCtx.strokeStyle = COLORS.orange;
    stageCtx.lineWidth = 1.5;
    stageCtx.stroke();
    stageCtx.beginPath();
    stageCtx.arc(tip.x, tip.y, 2.5, 0, Math.PI * 2);
    stageCtx.fillStyle = COLORS.orange;
    stageCtx.fill();
  }

  requestAnimationFrame(renderStage);
}

async function loadHandLandmarker() {
  setStatus("Loading hand-tracking model…");
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm"
  );

  try {
    landmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        delegate: "GPU"
      },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55
    });
  } catch (gpuError) {
    console.warn("GPU delegate unavailable; retrying on CPU.", gpuError);
    landmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        delegate: "CPU"
      },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55
    });
  }
}

function renderLoop() {
  if (!cameraStream || !landmarker) return;

  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const now = performance.now();
    try {
      const results = landmarker.detectForVideo(video, now);
      drawHandOverlay(results);
      processHands(results);
    } catch (error) {
      console.error("Hand tracking frame failed:", error);
    }
  }

  animationFrame = requestAnimationFrame(renderLoop);
}

async function startCamera() {
  startButton.disabled = true;
  setStatus("Requesting camera permission…");

  try {
    ensureAudio();

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera access requires HTTPS or localhost in a supported browser.");
    }

    if (!landmarker) await loadHandLandmarker();

    cameraStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30, max: 30 }
      }
    });

    video.srcObject = cameraStream;
    await video.play();

    placeholder.classList.add("hidden");
    cameraState.textContent = "CONNECTED";
    cameraCard.querySelector(".camera-head").classList.add("is-live");
    systemState.textContent = "TRACKING ACTIVE";
    document.querySelector(".live-indicator").classList.add("is-live");
    startButton.disabled = true;
    stopButton.disabled = false;

    setStatus("Camera ready. Left hand draws; right index finger plucks.");
    showToast("AIR PIANO READY");
    lastVideoTime = -1;
    renderLoop();
  } catch (error) {
    console.error(error);
    setStatus(error.message || "Could not start the camera.");
    showToast("CAMERA / MODEL STARTUP FAILED");
    startButton.disabled = false;
    stopButton.disabled = true;
  }
}

function stopCamera() {
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = null;

  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  video.srcObject = null;
  handCtx.clearRect(0, 0, handCanvas.width, handCanvas.height);
  placeholder.classList.remove("hidden");
  cameraState.textContent = "NOT CONNECTED";
  cameraCard.querySelector(".camera-head").classList.remove("is-live");
  systemState.textContent = "SYSTEM IDLE";
  document.querySelector(".live-indicator").classList.remove("is-live");

  startButton.disabled = false;
  stopButton.disabled = true;
  isDrawing = false;
  currentStroke = [];
  previousRightTip = null;
  lastFrameHands = { left: null, right: null };
  setStatus("Camera stopped. Your strings are saved until you clear them.");
}

function clearInstrument() {
  strings = [];
  currentStroke = [];
  isDrawing = false;
  previousRightTip = null;
  lastPluckAt.clear();
  updateLedger();
  activeNoteName.textContent = "—";
  activeFrequency.textContent = "WAITING FOR A PLUCK";
  setStatus("Instrument cleared. Draw a new set of strings.");
  showToast("ALL STRINGS CLEARED");
}

startButton.addEventListener("click", startCamera);
stopButton.addEventListener("click", stopCamera);
clearButton.addEventListener("click", clearInstrument);

swapButton.addEventListener("click", () => {
  swapHands = !swapHands;
  isDrawing = false;
  currentStroke = [];
  previousRightTip = null;
  setStatus(swapHands ? "Hand assignments swapped." : "Default hand assignments restored.");
  showToast(swapHands ? "HAND ASSIGNMENTS SWAPPED" : "DEFAULT HANDS RESTORED");
});

document.querySelectorAll(".note-key").forEach(button => {
  button.addEventListener("click", () => playNote(button.dataset.note, 0.8));
});

window.addEventListener("beforeunload", () => {
  stopCamera();
  if (landmarker) landmarker.close();
  if (audioContext) audioContext.close();
});

updateLedger();
renderStage();
setStatus("Ready. Start the camera to begin.");
