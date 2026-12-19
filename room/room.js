import * as THREE from "./vendor/three.module.min.js";
import { SparkRenderer, SplatMesh } from "./vendor/spark.module.min.js";

// Which splat to show; config.json lets the quick and high-quality versions swap without code changes.
const cfg = await fetch("/room/config.json").then((r) => r.json());

const host = document.getElementById("host");
const status = document.getElementById("status");
document.getElementById("label").textContent = cfg.label || "Room";

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d10);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.02, 200);
scene.add(new SparkRenderer({ renderer }));

// ?v=<name> previews another splat from /room/scenes (e.g. ?v=room_quick for the ungraded one).
const alt = new URLSearchParams(location.search).get("v");
const url = alt && /^[a-z0-9_]+$/.test(alt) ? `/room/scenes/${alt}.spz` : cfg.splat;
const splat = new SplatMesh({ url });
scene.add(splat);
Promise.resolve(splat.initialized)
  .then(() => (status.style.display = "none"))
  .catch((e) => (status.textContent = "Couldn't load the splat: " + (e?.message || e)));

// First-person look-around from the capture position.
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const q = new URLSearchParams(location.search);
const start = { ...(cfg.start || { pos: [0, 0, 0], yaw: 0, pitch: 0 }) };
// ?pos=x,y,z&yaw=&pitch= overrides the start pose (for picking a good one).
if (q.get("pos")) start.pos = q.get("pos").split(",").map(Number);
if (q.get("yaw")) start.yaw = Number(q.get("yaw"));
if (q.get("pitch")) start.pitch = Number(q.get("pitch"));
function reset() {
  camera.position.fromArray(start.pos);
  euler.set(start.pitch || 0, start.yaw || 0, 0);
  camera.quaternion.setFromEuler(euler);
}
reset();

const keys = new Set();
addEventListener("keydown", (e) => keys.add(e.key.toLowerCase()));
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());

const pointers = new Map();
let pinch = 0;
const el = renderer.domElement;
el.addEventListener("pointerdown", (e) => { el.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); });
el.addEventListener("pointerup", (e) => { pointers.delete(e.pointerId); pinch = 0; });
el.addEventListener("pointercancel", (e) => { pointers.delete(e.pointerId); pinch = 0; });
el.addEventListener("pointermove", (e) => {
  const prev = pointers.get(e.pointerId);
  if (!prev) return;
  if (pointers.size === 1) {
    const k = 0.0035;
    euler.y += (e.clientX - prev[0]) * k;
    euler.x = Math.max(-1.5, Math.min(1.5, euler.x + (e.clientY - prev[1]) * k));
    camera.quaternion.setFromEuler(euler);
  }
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) move(0, 0, (d - pinch) * 0.004 * (cfg.speed || 1.2));
    pinch = d;
  }
});
el.addEventListener("wheel", (e) => { e.preventDefault(); move(0, 0, -e.deltaY * 0.0015 * (cfg.speed || 1.2)); }, { passive: false });
el.addEventListener("dblclick", reset);

const v = new THREE.Vector3();
function move(x, y, fwd) {
  v.set(x, 0, -fwd).applyQuaternion(camera.quaternion);
  v.y += y;
  camera.position.add(v);
}

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

let last = performance.now();
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  const s = (keys.has("shift") ? 2.5 : 1) * (cfg.speed || 1.2) * dt;
  move((keys.has("d") || keys.has("arrowright") ? s : 0) - (keys.has("a") || keys.has("arrowleft") ? s : 0),
       (keys.has("e") ? s : 0) - (keys.has("q") ? s : 0),
       (keys.has("w") || keys.has("arrowup") ? s : 0) - (keys.has("s") || keys.has("arrowdown") ? s : 0));
  renderer.render(scene, camera);
});
