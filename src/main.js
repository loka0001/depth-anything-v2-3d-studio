import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { env, pipeline, RawImage } from "@huggingface/transformers";

// Use local bundled quantized Depth Anything V2 weights & WASM runtime (100% offline)
env.allowLocalModels = true;
env.allowRemoteModels = false;
// Resolve bundled files against the page, so they load from a sub-path too.
const assetUrl = (path) => new URL(path, document.baseURI).href;
env.localModelPath = assetUrl("models/");
env.backends.onnx.wasm.wasmPaths = assetUrl("wasm/");

const SAMPLES = [
  { id: "street", label: "Neon Street", url: "samples/street.jpg" },
  { id: "arch", label: "Venice Canal", url: "samples/arch.jpg" },
  { id: "cat", label: "Cat Portrait", url: "samples/cat.jpg" },
  { id: "bridge", label: "Pier Bridge", url: "samples/bridge.jpg" },
  { id: "samoyed", label: "Samoyed", url: "samples/samoyed.jpg" },
  { id: "guitar", label: "Acoustic Guitar", url: "samples/guitar.jpg" },
];

const DEFAULT_SCALE = 0.65;

// DOM refs
const statusBadge = document.getElementById("status-badge");
const timingBadge = document.getElementById("timing-badge");
const loadingOverlay = document.getElementById("loading-overlay");
const loadingText = document.getElementById("loading-text");
const fileUpload = document.getElementById("upload");
const dropzone = document.getElementById("dropzone");
const imageContainer = document.getElementById("container");
const samplesGrid = document.getElementById("samples-grid");
const depthSlider = document.getElementById("depth-slider");
const depthVal = document.getElementById("depth-val");
const swayBtn = document.getElementById("sway-btn");
const wireBtn = document.getElementById("wire-btn");
const resetBtn = document.getElementById("reset-btn");
const downloadBtn = document.getElementById("download-btn");
const depthColorCanvas = document.getElementById("depth-color-canvas");
const depthSplitCanvas = document.getElementById("depth-split-canvas");
const origPreview = document.getElementById("orig-preview");
const segButtons = document.querySelectorAll(".seg-btn");
const errorBanner = document.getElementById("error-banner");
const errorText = document.getElementById("error-text");
document.getElementById("error-close").addEventListener("click", () => showMessage(""));
const viewPanels = {
  "3d": document.getElementById("view-3d"),
  depth: document.getElementById("view-depth"),
  split: document.getElementById("view-split"),
};

let depthEstimator = null;
let activeScene = null;
let autoMotion = true;
let wireframeMode = false;
let currentScale = DEFAULT_SCALE;
let currentName = "street";
let isBusy = false;
let pending = null; // newest request made while a prediction was running
const depthCache = new Map();

// Inferno-like colormap LUT (256 RGB stops) for vivid depth visualization
const INFERNO_STOPS = [
  [0, 0, 4],
  [40, 11, 84],
  [101, 21, 110],
  [159, 42, 99],
  [212, 72, 66],
  [245, 125, 21],
  [250, 193, 39],
  [252, 255, 164],
];

const COLOR_LUT = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const t = (i / 255) * (INFERNO_STOPS.length - 1);
  const idx = Math.min(Math.floor(t), INFERNO_STOPS.length - 2);
  const f = t - idx;
  const a = INFERNO_STOPS[idx];
  const b = INFERNO_STOPS[idx + 1];
  COLOR_LUT[i * 3] = Math.round(a[0] + (b[0] - a[0]) * f);
  COLOR_LUT[i * 3 + 1] = Math.round(a[1] + (b[1] - a[1]) * f);
  COLOR_LUT[i * 3 + 2] = Math.round(a[2] + (b[2] - a[2]) * f);
}

function renderColorizedDepth(rawDepthCanvas, targetCanvas) {
  const w = rawDepthCanvas.width;
  const h = rawDepthCanvas.height;
  targetCanvas.width = w;
  targetCanvas.height = h;
  const srcCtx = rawDepthCanvas.getContext("2d");
  const srcData = srcCtx.getImageData(0, 0, w, h).data;
  const dstCtx = targetCanvas.getContext("2d");
  const out = dstCtx.createImageData(w, h);
  const dst = out.data;

  for (let i = 0; i < srcData.length; i += 4) {
    const v = srcData[i]; // grayscale depth 0..255
    const o = v * 3;
    dst[i] = COLOR_LUT[o];
    dst[i + 1] = COLOR_LUT[o + 1];
    dst[i + 2] = COLOR_LUT[o + 2];
    dst[i + 3] = 255;
  }
  dstCtx.putImageData(out, 0, 0);
}

function setLoading(show, text = "") {
  if (text) loadingText.textContent = text;
  loadingOverlay.classList.toggle("hidden", !show);
}

function setStatus(text, ready = false) {
  statusBadge.textContent = text;
  statusBadge.classList.toggle("pill-ready", ready);
  statusBadge.classList.toggle("pill-loading", !ready);
}

function renderSampleButtons() {
  samplesGrid.innerHTML = "";
  for (const s of SAMPLES) {
    const btn = document.createElement("button");
    btn.className = "sample-card";
    btn.dataset.sample = s.id;
    btn.type = "button";
    btn.innerHTML = `<img src="${s.url}" alt="${s.label}" loading="lazy" /><span>${s.label}</span>`;
    btn.addEventListener("click", () => selectSample(s));
    samplesGrid.append(btn);
  }
}

function markActiveSample(id) {
  samplesGrid.querySelectorAll(".sample-card").forEach((el) => {
    el.classList.toggle("active", el.dataset.sample === id);
  });
}

function disposeActiveScene() {
  if (!activeScene) return;
  activeScene.dispose();
  activeScene = null;
}

function setupScene(url, w, h) {
  disposeActiveScene();
  imageContainer.innerHTML = "";

  const canvas = document.createElement("canvas");
  const width = imageContainer.offsetWidth || 960;
  const height = imageContainer.offsetHeight || 520;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, width / height, 0.01, 20);
  camera.position.set(0.32, 0.14, 1.85);
  scene.add(camera);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const ambient = new THREE.AmbientLight(0xffffff, 2.2);
  scene.add(ambient);

  const texture = new THREE.TextureLoader().load(url);
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    side: THREE.DoubleSide,
    displacementScale: currentScale,
    displacementBias: -currentScale * 0.4,
    wireframe: wireframeMode,
  });

  // Cap mesh resolution so even 4K uploads run smoothly at 60fps
  const [pw, ph] = w > h ? [1.15, (1.15 * h) / w] : [(1.15 * w) / h, 1.15];
  const segX = Math.min(w, 240);
  const segY = Math.min(h, 240);
  const geometry = new THREE.PlaneGeometry(pw, ph, segX, segY);
  const plane = new THREE.Mesh(geometry, material);
  scene.add(plane);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 0.7;
  controls.maxDistance = 4.2;

  let userDragging = false;
  controls.addEventListener("start", () => {
    userDragging = true;
  });
  controls.addEventListener("end", () => {
    userDragging = false;
  });

  const startTime = performance.now();
  renderer.setAnimationLoop(() => {
    if (autoMotion && !userDragging) {
      const t = (performance.now() - startTime) * 0.001;
      plane.rotation.y = Math.sin(t * 0.65) * 0.28;
      plane.rotation.x = Math.cos(t * 0.45) * 0.08;
    }
    controls.update();
    renderer.render(scene, camera);
  });

  const onResize = () => {
    const nw = imageContainer.offsetWidth;
    const nh = imageContainer.offsetHeight;
    if (!nw || !nh) return;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  };
  window.addEventListener("resize", onResize);

  imageContainer.append(canvas);

  let dispTex = null;
  const api = {
    setDisplacementMap(depthCanvas) {
      dispTex?.dispose();
      dispTex = new THREE.CanvasTexture(depthCanvas);
      material.displacementMap = dispTex;
      material.needsUpdate = true;
    },
    setScale(scale) {
      material.displacementScale = scale;
      material.displacementBias = -scale * 0.4;
      material.needsUpdate = true;
    },
    setWireframe(enabled) {
      material.wireframe = enabled;
      material.needsUpdate = true;
    },
    resetView() {
      plane.rotation.set(0, 0, 0);
      camera.position.set(0.32, 0.14, 1.85);
      controls.target.set(0, 0, 0);
      controls.update();
    },
    resize: onResize,
    dispose() {
      renderer.setAnimationLoop(null);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      geometry.dispose();
      material.dispose();
      texture.dispose();
      dispTex?.dispose();
      renderer.dispose();
    },
  };

  activeScene = api;
  return api;
}

function showMessage(text) {
  errorText.textContent = text;
  errorBanner.hidden = !text;
}

async function predict(url, name = "custom") {
  if (!depthEstimator) return;
  if (isBusy) {
    pending = [url, name];
    return;
  }
  showMessage("");
  isBusy = true;
  currentName = name;
  setStatus("Estimating depth…", false);
  setLoading(true, "Running Depth Anything V2 Vision Transformer…");

  try {
    const image = await RawImage.fromURL(url);
    origPreview.src = url;

    const sceneApi = setupScene(url, image.width, image.height);

    let rawDepthCanvas;
    let elapsed = 0;
    if (depthCache.has(url)) {
      rawDepthCanvas = depthCache.get(url);
    } else {
      const t0 = performance.now();
      const { depth } = await depthEstimator(image);
      elapsed = Math.round(performance.now() - t0);
      rawDepthCanvas = depth.toCanvas();
      depthCache.set(url, rawDepthCanvas);
    }

    sceneApi.setDisplacementMap(rawDepthCanvas);

    renderColorizedDepth(rawDepthCanvas, depthColorCanvas);
    renderColorizedDepth(rawDepthCanvas, depthSplitCanvas);

    downloadBtn.disabled = false;
    timingBadge.textContent = elapsed > 0 ? `${elapsed} ms` : "Cached (instant)";
    timingBadge.hidden = false;
    setStatus("Ready · Depth Anything V2", true);
  } catch (err) {
    console.error(err);
    setStatus("Ready · Depth Anything V2", true);
    showMessage("That image could not be processed. Try a JPG or PNG photo.");
  } finally {
    setLoading(false);
    isBusy = false;
    if (pending) {
      const [nextUrl, nextName] = pending;
      pending = null;
      predict(nextUrl, nextName);
    }
  }
}

function selectSample(sample) {
  markActiveSample(sample.id);
  predict(sample.url, sample.id);
}

// View mode tabs
segButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    segButtons.forEach((b) => {
      const active = b.dataset.mode === mode;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    Object.entries(viewPanels).forEach(([k, panel]) => {
      panel.classList.toggle("active", k === mode);
    });
    if (mode === "3d" && activeScene) {
      requestAnimationFrame(() => activeScene.resize());
    }
  });
});

// 3D controls
depthSlider.addEventListener("input", (e) => {
  currentScale = parseFloat(e.target.value);
  depthVal.textContent = currentScale.toFixed(2);
  if (activeScene) activeScene.setScale(currentScale);
});

swayBtn.addEventListener("click", () => {
  autoMotion = !autoMotion;
  swayBtn.classList.toggle("active", autoMotion);
  swayBtn.textContent = autoMotion ? "Auto-Motion: ON" : "Auto-Motion: OFF";
});

wireBtn.addEventListener("click", () => {
  wireframeMode = !wireframeMode;
  wireBtn.classList.toggle("active", wireframeMode);
  if (activeScene) activeScene.setWireframe(wireframeMode);
});

resetBtn.addEventListener("click", () => {
  if (activeScene) activeScene.resetView();
});

downloadBtn.addEventListener("click", () => {
  const link = document.createElement("a");
  link.download = `depth-${currentName}.png`;
  link.href = depthColorCanvas.toDataURL("image/png");
  link.click();
});

// Upload & Drag-Drop
function handleFile(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showMessage(`"${file.name}" is not an image. Choose a JPG or PNG photo.`);
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    markActiveSample("");
    predict(e.target.result, file.name.replace(/\.[^.]+$/, ""));
  };
  reader.readAsDataURL(file);
}

fileUpload.addEventListener("change", (e) => {
  handleFile(e.target.files[0]);
  e.target.value = "";
});

dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("drag-over");
});

dropzone.addEventListener("dragleave", (e) => {
  // Moving between child elements also fires dragleave.
  if (!dropzone.contains(e.relatedTarget)) dropzone.classList.remove("drag-over");
});

dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("drag-over");
  handleFile(e.dataTransfer.files[0]);
});

// Init
if (window.matchMedia("(pointer: coarse)").matches) {
  document.querySelector(".hint-chip").textContent = "Drag to rotate · Pinch to zoom · Two fingers to pan";
}
renderSampleButtons();

async function init() {
  setLoading(true, "Loading Depth Anything V2 (26 MB Quantized ONNX)…");
  setStatus("Loading model…", false);
  try {
    depthEstimator = await pipeline("depth-estimation", "onnx-community/depth-anything-v2-small", {
      dtype: "q8",
      progress_callback: (p) => {
        if (p.status === "progress" && p.file.endsWith(".onnx")) {
          setLoading(true, `Loading the model… ${Math.round(p.progress)}%`);
        }
      },
    });
    setStatus("Ready · Depth Anything V2", true);
    selectSample(SAMPLES[0]);
  } catch (err) {
    console.error(err);
    setStatus(`Load error: ${err.message}`, false);
    setLoading(true, `Failed to load model: ${err.message}`);
  }
}

init();
