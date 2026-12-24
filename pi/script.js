(() => {
  "use strict";
  const PI_API = "https://api.pi.delivery/v1/pi";
  const CHUNK = 1000;
  const SIDES = [8, 16, 32, 64, 128, 256, 512, 1024];
  const API_DIGIT_CEILING = 100000000000000;
  const field = document.getElementById("field");
  const driftHost = document.getElementById("math-drift");
  const glow = document.getElementById("cursor-glow");
  const labCanvas = document.getElementById("circle-lab");
  const radiusInput = document.getElementById("radius");
  const radiusOut = document.getElementById("radius-out");
  const sideGrid = document.getElementById("side-grid");
  const beginBtn = document.getElementById("begin-measure");
  const resetBtn = document.getElementById("reset-lab");
  const archToggle = document.getElementById("archimedes-mode");
  const digitRiver = document.getElementById("digit-river");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* ------------------------------------------------------------------ */
  /* Background field                                                    */
  /* ------------------------------------------------------------------ */
  const glyphs = [
    "π", "∫", "√", "∑", "sin θ", "cos θ", "e^{iπ}", "C/D",
    "2πr", "N sin(π/N)", "∞", "ψ", "Δs", "θ", "∮",
    "3.14159", "∇", "⟨ψ|φ⟩", "r", "φ", "lim", "∂",
  ];
  function seedDrift() {
    const count = window.innerWidth < 700 ? 18 : 32;
    driftHost.innerHTML = "";
    for (let i = 0; i < count; i += 1) {
      const el = document.createElement("span");
      el.className = "drift";
      if (i % 5 === 0) el.classList.add("spin");
      if (i % 3 === 0) el.classList.add("dim");
      el.textContent = glyphs[i % glyphs.length];
      const size = 12 + ((i * 17) % 28);
      el.style.left = `${(i * 37) % 100}%`;
      el.style.top = `${((i * 53) % 100) + 20}%`;
      el.style.fontSize = `${size}px`;
      el.style.opacity = String(0.12 + (i % 7) * 0.03);
      el.style.setProperty("--dx", `${(i % 9) * 8 - 32}px`);
      el.style.animationDuration = `${28 + (i % 20) * 3}s`;
      el.style.animationDelay = `${-(i * 1.7)}s`;
      el.style.fontStyle = i % 2 ? "italic" : "normal";
      el.style.letterSpacing = i % 4 === 0 ? "0.2em" : "0.04em";
      driftHost.appendChild(el);
    }
  }
  function drawField(ctx, w, h, t, extra) {
    ctx.clearRect(0, 0, w, h);
    const n = extra ? 90 : 48;
    for (let i = 0; i < n; i += 1) {
      const depth = 0.25 + (i % 5) * 0.12;
      const x = (Math.sin(t * 0.00013 * (1 + i * 0.07) + i) * 0.45 + 0.5) * w;
      const y = ((i * 97 + t * (0.012 + depth * 0.02)) % (h + 80)) - 40;
      ctx.beginPath();
      ctx.fillStyle = `rgba(125,255,176,${0.05 + depth * 0.12})`;
      ctx.arc(x, y, 1.1 + depth * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(61,139,92,0.18)";
    ctx.lineWidth = 0.7;
    const cx = w * 0.72;
    const cy = h * 0.28;
    const sides = 6 + Math.floor((Math.sin(t * 0.0004) + 1) * 3);
    const rad = 40 + 18 * Math.sin(t * 0.0003);
    ctx.beginPath();
    for (let i = 0; i <= sides; i += 1) {
      const a = (Math.PI * 2 * i) / sides + t * 0.0002;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.strokeStyle = "rgba(200,230,201,0.08)";
    for (let x = 80; x < w; x += 160) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 12);
    }
    ctx.stroke();
  }
  function startField() {
    const ctx = field.getContext("2d");
    const resize = () => {
      field.width = window.innerWidth;
      field.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    if (reducedMotion) {
      drawField(ctx, field.width, field.height, 0, false);
      return;
    }
    const loop = (t) => {
      drawField(ctx, field.width, field.height, t, document.body.classList.contains("searching-active"));
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  if (window.matchMedia("(pointer: fine)").matches && !reducedMotion) {
    document.body.classList.add("pointer-fine");
    window.addEventListener("pointermove", (e) => {
      glow.style.left = `${e.clientX}px`;
      glow.style.top = `${e.clientY}px`;
    });
  }
  /* ------------------------------------------------------------------ */
  /* Reveals                                                             */
  /* ------------------------------------------------------------------ */
  const revealables = document.querySelectorAll("[data-reveal], .discovery, .archimedes");
  function activateReveal(el) {
    if (el.classList.contains("visible")) return;
