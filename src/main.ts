import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Meta } from "./engine/meta";
import type { Angles } from "./engine/rig";
import { elbowAngle, loadFigure, shoulderAngle, type Figure } from "./figure";
import { movekitBySlug } from "./movekit";
import { SCENARIOS, scenarioById, type MuscleCue, type Scenario, type ScenarioKey } from "./scenarios";
import { assetUrl } from "./asset";

const canvas = document.querySelector<HTMLCanvasElement>("#stage")!;
const statusEl = document.querySelector("#status")!;
const labelsEl = document.querySelector("#labels")!;
const labelLines = document.querySelector<SVGSVGElement>("#label-lines")!;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setClearColor(0x0b0b0d, 1);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0b0b0d, 4.5, 9);

const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 30);
camera.position.set(2.85, 1.08, 2.55);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.92, 0);
controls.enableDamping = true;
controls.minDistance = 0.7;
controls.maxDistance = 4.2;
controls.maxPolarAngle = Math.PI * 0.49;

scene.add(new THREE.HemisphereLight(0x8fb4c4, 0x1a0c0c, 0.55));
const key = new THREE.DirectionalLight(0xffe2d2, 2.1);
key.position.set(1.6, 2.6, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
scene.add(key);
const rim = new THREE.DirectionalLight(0x6ec8d8, 1.1);
rim.position.set(-2.2, 1.6, -1.4);
scene.add(rim);
const fill = new THREE.DirectionalLight(0xff6a55, 0.35);
fill.position.set(-1.2, 0.8, 1.6);
scene.add(fill);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(1.35, 64),
  new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.9, metalness: 0.1 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const ring = new THREE.Mesh(
  new THREE.RingGeometry(1.28, 1.34, 64),
  new THREE.MeshBasicMaterial({ color: 0xd90429, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.002;
scene.add(ring);

let figure: Figure | null = null;
let scenario: Scenario = SCENARIOS[0];
let playing = true;
let speed = 1;
let time = 0;
let cam: "front" | "side" | "three" | "close" = "three";
let labelsOn = false;
let selected: string | null = null;
let userOrbit = false;
let snapCamera = true;
const elbowHistory: number[] = [];

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

function blendAngles(a: Angles, b: Angles, t: number): Angles {
  const out: Angles = {};
  const joints = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const joint of joints) {
    const left = a[joint] ?? {};
    const right = b[joint] ?? {};
    const names = new Set([...Object.keys(left), ...Object.keys(right)]);
    out[joint] = {};
    for (const name of names) out[joint][name] = lerp(left[name] ?? 0, right[name] ?? 0, t);
  }
  return out;
}

function sample(sc: Scenario, t: number): { key: ScenarioKey; angles: Angles; root: [number, number, number]; muscles: MuscleCue } {
  const keys = sc.keys;
  const clamped = Math.min(Math.max(t, 0), sc.duration);
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t < clamped) i++;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const span = Math.max(1e-4, b.t - a.t);
  const u = smooth(THREE.MathUtils.clamp((clamped - a.t) / span, 0, 1));
  const root: [number, number, number] = [
    lerp(a.root?.[0] ?? 0, b.root?.[0] ?? 0, u),
    lerp(a.root?.[1] ?? 0, b.root?.[1] ?? 0, u),
    lerp(a.root?.[2] ?? 0, b.root?.[2] ?? 0, u),
  ];
  return {
    key: u < 0.5 ? a : b,
    angles: blendAngles(a.angles, b.angles, u),
    root,
    muscles: u < 0.5 ? a.muscles : b.muscles,
  };
}

function setCamera(next: typeof cam) {
  cam = next;
  userOrbit = false;
  snapCamera = true;
  document.querySelectorAll<HTMLButtonElement>("[data-cam]").forEach((b) => b.classList.toggle("on", b.dataset.cam === cam));
}

function applyCamera(fig: Figure, focus: "l" | "r") {
  if (userOrbit) return;
  const target = new THREE.Vector3(0, 0.92, 0);
  let pos = new THREE.Vector3(0, 1.02, 3.9);
  if (cam === "side") pos.set(3.7, 1.02, 0.15);
  if (cam === "three") pos.set(2.85, 1.08, 2.55);
  if (cam === "front") pos.set(0.02, 1.02, 3.95);
  if (window.innerWidth < 860 && cam !== "close") {
    pos.multiplyScalar(1.48);
    target.y = 0.78;
  }
  if (cam === "close") {
    const hand = fig.world(`hand_${focus}`);
    const shoulder = fig.world(`upper_arm_${focus}`);
    target.copy(hand).lerp(shoulder, 0.4);
    pos.copy(target).add(new THREE.Vector3(focus === "l" ? 0.7 : -0.7, 0.15, 0.85));
  }
  const blend = snapCamera ? 1 : 0.12;
  snapCamera = false;
  camera.position.lerp(pos, blend);
  controls.target.lerp(target, blend);
}

function muscleName(id: string): string {
  return figure?.byId.get(id)?.names.en ?? id;
}

function renderMuscles(muscles: MuscleCue) {
  const list = document.querySelector("#muscle-list")!;
  const rows: string[] = [];
  const add = (ids: string[], role: string) => {
    for (const id of ids.slice(0, 6)) rows.push(`<li class="${role}"><i></i><span>${muscleName(id)}</span></li>`);
  };
  add(muscles.drive, "drive");
  add(muscles.assist, "assist");
  add(muscles.hold, "hold");
  list.innerHTML = rows.join("") || "<li>Guard holds the shoulders and the trunk.</li>";
}

function drawSpark() {
  const spark = document.querySelector<HTMLCanvasElement>("#spark")!;
  const ctx = spark.getContext("2d");
  if (!ctx) return;
  const w = spark.width;
  const h = spark.height;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.moveTo(0, h - 8);
  ctx.lineTo(w, h - 8);
  ctx.stroke();
  if (elbowHistory.length < 2) return;
  const min = Math.min(...elbowHistory);
  const max = Math.max(...elbowHistory);
  const span = Math.max(8, max - min);
  ctx.strokeStyle = "#d90429";
  ctx.beginPath();
  elbowHistory.forEach((v, i) => {
    const x = (i / (elbowHistory.length - 1)) * (w - 4) + 2;
    const y = h - 8 - ((v - min) / span) * (h - 16);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

let sampledHip = 0;

function updateHud(fig: Figure, key: ScenarioKey, muscles: MuscleCue) {
  document.querySelector("#scenario-name")!.textContent = scenario.name;
  document.querySelector("#scenario-copy")!.textContent = scenario.description;
  document.querySelector("#scenario-when")!.textContent = scenario.when;
  document.querySelector("#phase-kicker")!.textContent = key.phase;
  document.querySelector("#coach")!.textContent = key.note;
  const el = elbowAngle(fig, "l");
  const er = elbowAngle(fig, "r");
  document.querySelector("#m-elbow-l")!.textContent = `${el.toFixed(1)}°`;
  document.querySelector("#m-elbow-r")!.textContent = `${er.toFixed(1)}°`;
  document.querySelector("#m-shoulder-l")!.textContent = `${shoulderAngle(fig, "l").toFixed(1)}°`;
  const hip = sampledHip;
  document.querySelector("#m-hip")!.textContent = `${hip.toFixed(1)}°`;
  renderMuscles(muscles);
  const mk = scenario.movekit ? movekitBySlug(scenario.movekit) : undefined;
  const box = document.querySelector<HTMLElement>("#movekit")!;
  if (mk) {
    box.hidden = false;
    box.textContent = `MoveKit ${mk.name}: primary ${mk.primaryMuscles.join(", ")}; secondary ${mk.secondaryMuscles.join(", ")}. MET ${mk.met} is the dataset estimate, not a measurement from this model.`;
  } else {
    box.hidden = true;
  }
  const picked = document.querySelector<HTMLElement>("#picked")!;
  if (selected) {
    picked.hidden = false;
    const s = fig.byId.get(selected);
    picked.textContent = s ? `${s.names.en}${s.names.la ? ` · ${s.names.la}` : ""}` : selected;
  } else picked.hidden = true;
}

function updateLabels(fig: Figure, muscles: MuscleCue) {
  labelsEl.innerHTML = "";
  labelLines.innerHTML = "";
  if (!labelsOn) return;
  const ids = [...new Set([...muscles.drive, ...muscles.assist])].slice(0, 6);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const mobile = w < 860;
  type Item = { id: string; x: number; y: number };
  const items: Item[] = [];
  for (const id of ids) {
    const point = fig.labelPoint(id);
    if (!point) continue;
    const ndc = point.project(camera);
    if (ndc.z > 1) continue;
    items.push({ id, x: (ndc.x * 0.5 + 0.5) * w, y: (-ndc.y * 0.5 + 0.5) * h });
  }
  const leftBound = mobile ? 12 : 226;
  const rightBound = mobile ? w - 12 : w - 328;
  const columns: { side: -1 | 1; list: Item[] }[] = [
    { side: -1, list: items.filter((item) => item.x < w * 0.5).sort((a, b) => a.y - b.y) },
    { side: 1, list: items.filter((item) => item.x >= w * 0.5).sort((a, b) => a.y - b.y) },
  ];
  if (mobile) {
    columns[0].list = [...items].sort((a, b) => a.y - b.y);
    columns[1].list = [];
  }
  for (const column of columns) {
    let cursor = mobile ? 118 : 96;
    for (const item of column.list) {
      const y = Math.max(item.y, cursor);
      cursor = y + 20;
      const el = document.createElement("div");
      el.className = "label";
      el.textContent = muscleName(item.id);
      const labelX = column.side < 0 ? leftBound + 8 : rightBound - 8;
      el.style.left = `${labelX}px`;
      el.style.top = `${y}px`;
      el.style.transform = column.side < 0 ? "translate(0, -50%)" : "translate(-100%, -50%)";
      labelsEl.appendChild(el);
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(column.side < 0 ? labelX + 4 : labelX - 4));
      line.setAttribute("y1", String(y));
      line.setAttribute("x2", String(item.x));
      line.setAttribute("y2", String(item.y));
      labelLines.appendChild(line);
    }
  }
}

function buildScenarioList() {
  const list = document.querySelector("#scenario-list")!;
  list.innerHTML = "";
  for (const item of SCENARIOS) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.id = item.id;
    button.innerHTML = `${item.name}<span>${item.short}</span>`;
    button.addEventListener("click", () => selectScenario(item.id));
    list.appendChild(button);
  }
}

function selectScenario(id: string) {
  scenario = scenarioById(id);
  time = 0;
  elbowHistory.length = 0;
  selected = null;
  document.querySelectorAll<HTMLButtonElement>("#scenario-list button").forEach((b) => b.classList.toggle("on", b.dataset.id === id));
}

function bindUi() {
  buildScenarioList();
  selectScenario(SCENARIOS[0].id);
  document.querySelector("#play")!.addEventListener("click", () => {
    playing = !playing;
    document.querySelector("#play")!.textContent = playing ? "Pause" : "Play";
  });
  document.querySelector("#timeline")!.addEventListener("input", (e) => {
    const v = Number((e.target as HTMLInputElement).value) / 1000;
    time = v * scenario.duration;
    playing = false;
    document.querySelector("#play")!.textContent = "Play";
  });
  document.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((b) => {
    b.addEventListener("click", () => {
      speed = Number(b.dataset.speed);
      document.querySelectorAll("[data-speed]").forEach((x) => x.classList.toggle("on", x === b));
    });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-cam]").forEach((b) => {
    b.addEventListener("click", () => setCamera(b.dataset.cam as typeof cam));
  });
  document.querySelector("#labels-toggle")!.addEventListener("click", () => {
    labelsOn = !labelsOn;
    document.querySelector("#labels-toggle")!.classList.toggle("on", labelsOn);
  });
  const about = document.querySelector<HTMLElement>("#about")!;
  document.querySelector("#about-open")!.addEventListener("click", () => { about.hidden = false; });
  document.querySelector("#about-close")!.addEventListener("click", () => { about.hidden = true; });
  controls.addEventListener("start", () => { userOrbit = true; });
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      playing = !playing;
      document.querySelector("#play")!.textContent = playing ? "Pause" : "Play";
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!figure) return;
    const rect = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects(figure.meshes, false);
    const hit = hits.find((h) => h.uv);
    if (!hit?.uv) {
      selected = null;
      return;
    }
    const cell = Math.min(figure.meta.palette.cells - 1, Math.floor(hit.uv.x * figure.meta.palette.cells));
    selected = figure.structures.get(cell)?.id ?? null;
  });
}

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (figure) {
    if (playing) time = (time + dt * speed) % scenario.duration;
    const sampled = sample(scenario, time);
    sampledHip = sampled.angles.pelvis?.rotation ?? 0;
    figure.apply(sampled.angles, sampled.root, sampled.muscles, selected);
    applyCamera(figure, sampled.key.focus ?? "l");
    updateHud(figure, sampled.key, sampled.muscles);
    updateLabels(figure, sampled.muscles);
    elbowHistory.push(elbowAngle(figure, "l"));
    if (elbowHistory.length > 180) elbowHistory.shift();
    drawSpark();
    const timeline = document.querySelector<HTMLInputElement>("#timeline")!;
    if (document.activeElement !== timeline) timeline.value = String(Math.round((time / scenario.duration) * 1000));
  }
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

async function boot() {
  bindUi();
  try {
    const meta = (await fetch(assetUrl("rig/human-muscle-rig.json")).then((r) => {
      if (!r.ok) throw new Error("Could not load the rig metadata.");
      return r.json();
    })) as Meta;
    figure = await loadFigure(meta);
    scene.add(figure.scene);
    (statusEl as HTMLElement).hidden = true;
    (window as unknown as { __boxing: unknown }).__boxing = {
      scenarios: SCENARIOS.map((s) => s.id),
      select: selectScenario,
      seek(t: number) {
        time = t;
        playing = false;
        document.querySelector("#play")!.textContent = "Play";
      },
      camera: setCamera,
      feet() {
        if (!figure) return null;
        return {
          footL: figure.world("foot_l").toArray(),
          footR: figure.world("foot_r").toArray(),
          toeL: figure.world("toes_l").toArray(),
          toeR: figure.world("toes_r").toArray(),
          handL: figure.world("hand_l").toArray(),
          handR: figure.world("hand_r").toArray(),
        };
      },
    };
  } catch (err) {
    statusEl.textContent = err instanceof Error ? err.message : "The anatomy rig failed to load.";
    console.error(err);
  }
  requestAnimationFrame(frame);
}

boot();
