import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.module.js';
import { STLLoader } from './vendor/STLLoader.module.js';

const viewer = document.getElementById('viewer');
const select = document.getElementById('part');
const status = document.getElementById('status');
const files = new Map(['print-layout', 'base', 'lid'].map(name => [name, `./assets/${name}.stl`]));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf1f5f9);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1500);
camera.up.set(0, 0, 1);
scene.add(new THREE.HemisphereLight(0xffffff, 0x66758a, 2.2));
const key = new THREE.DirectionalLight(0xffffff, 2.4);
key.position.set(-40, -60, 120);
scene.add(key);
const fill = new THREE.DirectionalLight(0xffffff, 1.2);
fill.position.set(50, 80, 40);
scene.add(fill);
let renderer;
let controls;
let mesh;
let revision = 0;
let frame = 0;

function draw() {
  frame = 0;
  controls.update();
  renderer.render(scene, camera);
}

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function fit() {
  if (!mesh) return;
  const bounds = mesh.geometry.boundingBox;
  const size = bounds.getSize(new THREE.Vector3());
  const target = bounds.getCenter(new THREE.Vector3());
  const distance = Math.max(size.x / Math.min(camera.aspect, 1), size.y, size.z) * 1.8;
  camera.position.copy(target).add(new THREE.Vector3(distance * 0.6, -distance * 0.85, distance * 0.85));
  controls.target.copy(target);
  controls.maxDistance = distance * 5;
  controls.minDistance = distance * 0.15;
  controls.update();
  requestDraw();
}

async function load() {
  const current = ++revision;
  status.textContent = 'Loading saved geometry…';
  try {
    const geometry = await new STLLoader().loadAsync(files.get(select.value));
    if (current !== revision) {
      geometry.dispose();
      return;
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x3f7fbd, roughness: 0.65, metalness: 0 }));
    scene.add(mesh);
    fit();
    status.textContent = 'Saved STL loaded. Dimensions are millimeters.';
  } catch (error) {
    if (current !== revision) return;
    status.textContent = 'Preview could not load. Downloads and CAD review remain available.';
    console.error(error);
  }
}

try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  viewer.replaceChildren(renderer.domElement);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.addEventListener('change', requestDraw);
  const resize = () => {
    const width = viewer.clientWidth;
    const height = Math.max(viewer.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    fit();
    requestDraw();
  };
  new ResizeObserver(resize).observe(viewer);
  resize();
  select.addEventListener('change', load);
  document.getElementById('reset').addEventListener('click', fit);
  load();
} catch (error) {
  renderer?.dispose();
  status.textContent = 'WebGL unavailable. Use the CAD review image and downloads.';
  const fallback = document.createElement('img');
  fallback.src = './assets/review.png';
  fallback.alt = 'Generated CAD review of base and print layout.';
  viewer.replaceChildren(fallback);
  select.disabled = true;
  document.getElementById('reset').disabled = true;
  console.error(error);
}
