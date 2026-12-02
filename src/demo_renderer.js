import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

const BASE_URL = import.meta.env.BASE_URL;
const angle = Number(new URLSearchParams(location.search).get('angle') || 30);
const theta = THREE.MathUtils.degToRad(angle);
const radius = 120;
const arcLength = radius * theta;
const stage = document.querySelector('#stage');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#20221f');
const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 1, 2500);
camera.position.set(240, 370, 340);
camera.lookAt(0, 5, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
stage.append(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffedcf, 0x34372f, 2.5));
const key = new THREE.DirectionalLight(0xffddb0, 4);
key.position.set(-180, 320, 190);
key.castShadow = true;
scene.add(key);
const rim = new THREE.DirectionalLight(0xc8e3e7, 2);
rim.position.set(190, 150, -220);
scene.add(rim);
const model = new THREE.Group();
model.rotation.x = -Math.PI / 2;
scene.add(model);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), new THREE.ShadowMaterial({ opacity: 0.25 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.2;
ground.receiveShadow = true;
scene.add(ground);
const grid = new THREE.GridHelper(500, 25, 0x55574e, 0x393b35);
grid.position.y = -0.1;
grid.material.transparent = true;
grid.material.opacity = 0.25;
scene.add(grid);

class FlexibleArc extends THREE.Curve {
  constructor(bend) {
    super();
    this.bend = Math.max(0.00001, bend);
    this.radius = radius / this.bend;
    this.sweep = theta * this.bend;
    this.tail = (480 - arcLength) / 2;
  }

  pointOnArc(s) {
    const a = -this.sweep / 2 + s / this.radius;
    return new THREE.Vector3(
      this.radius * Math.sin(a),
      this.radius * Math.cos(a) - this.radius + radius,
      20,
    );
  }

  getPoint(t, target = new THREE.Vector3()) {
    const s = t * 480;
    if (s < this.tail) {
      const start = this.pointOnArc(0);
      const a = -this.sweep / 2;
      const distance = this.tail - s;
      return target.set(
        start.x - Math.cos(a) * distance,
        start.y + Math.sin(a) * distance,
        20,
      );
    }
    if (s <= this.tail + arcLength) return target.copy(this.pointOnArc(s - this.tail));
    const end = this.pointOnArc(arcLength);
    const a = this.sweep / 2;
    const distance = s - this.tail - arcLength;
    return target.set(
      end.x + Math.cos(a) * distance,
      end.y - Math.sin(a) * distance,
      20,
    );
  }
}

const tpuMaterial = new THREE.MeshStandardMaterial({ color: '#f27b47', roughness: 0.65, metalness: 0 });
let tpuMesh = new THREE.Mesh(new THREE.BufferGeometry(), tpuMaterial);
model.add(tpuMesh);
const guideMaterial = new THREE.LineBasicMaterial({ color: '#f6dd9b', transparent: true, opacity: 0 });
const guides = new THREE.Group();
model.add(guides);
for (const a of [-theta / 2, theta / 2]) {
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 19.7),
    new THREE.Vector3(radius * Math.sin(a), radius * Math.cos(a), 19.7),
  ]), guideMaterial);
  guides.add(line);
}
const wedgePoints = [];
for (let i = 0; i <= 60; i += 1) {
  const a = -theta / 2 + theta * i / 60;
  wedgePoints.push(new THREE.Vector3(43 * Math.sin(a), 43 * Math.cos(a), 19.7));
}
guides.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wedgePoints), guideMaterial));

const endpointMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 });
for (const a of [-theta / 2, theta / 2]) {
  const marker = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 12), endpointMaterial);
  marker.position.set(radius * Math.sin(a), radius * Math.cos(a), 20.5);
  model.add(marker);
}

const shots = [
  {
    index: 'VIEW 1 / 4', title: '전체 · 자를 외륜 위에 놓기',
    description: 'TPU 자의 중심선이 외륜 중심선에 오도록 맞춥니다.',
    position: [240, 370, 340], target: [0, 5, 0], fov: 34, up: [0, 1, 0],
  },
  {
    index: 'VIEW 2 / 4', title: '정면 상단 · 각도와 두 끝점',
    description: `두 흰색 끝점이 ${angle}°를 이루는지 위에서 확인합니다.`,
    position: [0, 620, 0.01], target: [0, 0, 0], fov: 34, up: [0, 0, -1],
  },
  {
    index: 'VIEW 3 / 4', title: '눈금 확대 · 끝점을 도 눈금에 맞추기',
    description: `자의 끝이 ${angle}° 눈금과 방사형 지시선에 맞는지 봅니다.`,
    position: [110, 185, 95], target: [radius * Math.sin(theta / 2), 20, -radius * Math.cos(theta / 2)], fov: 25, up: [0, 1, 0],
  },
  {
    index: 'VIEW 4 / 4', title: '측면 · 자를 눈금면에 밀착',
    description: '자가 뜨지 않게 눌러 밀착하고 남은 자는 접선 방향으로 둡니다.',
    position: [300, 95, 220], target: [0, 15, -40], fov: 38, up: [0, 1, 0],
  },
];
let activeShot = -1;
function setShot(index) {
  if (index === activeShot) return;
  activeShot = index;
  const shot = shots[index];
  camera.position.set(...shot.position);
  camera.up.set(...shot.up);
  camera.fov = shot.fov;
  camera.lookAt(...shot.target);
  camera.updateProjectionMatrix();
  document.querySelector('#shot-index').textContent = shot.index;
  document.querySelector('#shot-title').textContent = shot.title;
  document.querySelector('#shot-description').textContent = shot.description;
}

document.querySelector('#title').textContent = `TPU 자 · ${angle}°`;
document.querySelector('#formula-result').textContent = `사용 ${arcLength.toFixed(1)} mm / 전체 480 mm`;
let started;
let lastBend = -1;
window.demoReady = false;
window.posterReady = false;
window.demoComplete = false;

function animate(now) {
  if (!started) started = now;
  const elapsed = now - started;
  setShot(Math.min(3, Math.floor(elapsed / 3000)));
  const linear = THREE.MathUtils.clamp((elapsed - 1000) / 5000, 0, 1);
  const bend = linear * linear * (3 - 2 * linear);
  if (Math.abs(bend - lastBend) > 0.001 || (bend === 1 && lastBend !== 1)) {
    lastBend = bend;
    tpuMesh.geometry.dispose();
    tpuMesh.geometry = new THREE.TubeGeometry(new FlexibleArc(bend), 240, 1, 8, false);
  }
  guideMaterial.opacity = THREE.MathUtils.clamp((bend - 0.82) / 0.18, 0, 1);
  endpointMaterial.opacity = guideMaterial.opacity;
  document.querySelector('#angle-readout').textContent = `${(angle * bend).toFixed(1)}°`;
  document.querySelector('#length-readout').textContent = `사용 호 ${(arcLength * bend).toFixed(1)} mm`;
  document.querySelector('#progress').style.width = `${Math.min(100, elapsed / 12000 * 100)}%`;
  renderer.render(scene, camera);
  if (elapsed >= 7000) window.posterReady = true;
  if (elapsed >= 12000) window.demoComplete = true;
  requestAnimationFrame(animate);
}

async function load() {
  const manifest = await fetch(`${BASE_URL}models/manifest.json`).then((response) => response.json());
  const loader = new STLLoader();
  const rigidParts = manifest.parts.filter((part) => !part.id.startsWith('curved_ruler'));
  await Promise.all(rigidParts.map(async (part) => {
    const geometry = await loader.loadAsync(`${BASE_URL}models/modern/parts/${part.id}.stl`);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color: part.color,
      roughness: 0.52,
      metalness: part.id === 'base_plate' ? 0.05 : 0.4,
    }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    model.add(mesh);
  }));
  window.demoReady = true;
  requestAnimationFrame(animate);
}

load().catch((error) => {
  document.querySelector('.sub').textContent = error.message;
  console.error(error);
});
