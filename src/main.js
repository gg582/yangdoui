import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const BASE_URL = import.meta.env.BASE_URL;

const steps = [
  {
    kicker: 'STEP 01 · BASE',
    title: '받침판에 기준십자를 새긴다',
    description: '견고한 나무 받침판의 중심에 남북극 종선과 적도 횡선을 교차시킨다. 이 십자가 모든 환과 지시선의 중심 기준이 된다.',
    parts: '方版 · 260 × 260 mm',
    action: '중심 십자 정렬',
  },
  {
    kicker: 'STEP 02 · FIXED MERIDIAN',
    title: '자오규의 하반주를 고정한다',
    description: '두꺼운 하반주를 받침판에 놓고 출력용 M4 나사 두 개로 고정한다. 두께를 절반으로 줄인 상반주는 받침판에서 떠서 양도판이 드나들 공간을 만든다.',
    parts: '子午規 · 印刷 M4 나사 ×2',
    action: '하반주 2점 나사 체결',
  },
  {
    kicker: 'STEP 03 · PROTRACTOR',
    title: '반원 양도판을 상반주에 넣는다',
    description: '양도판의 지름을 받침판의 적도 횡선과 맞춘다. 외주의 도 눈금과 남극·북극 방향이 자오규의 상반주 눈금과 일치하는지 확인한다.',
    parts: '量度版 · 正弦比例尺',
    action: '상반주 공간에 삽입',
  },
  {
    kicker: 'STEP 04 · ROTATING RING',
    title: '유권과 십자 지시선을 맞춘다',
    description: '유권을 자오규 안에 끼운다. 천정수선의 위아래 끝이 자오규 안쪽에 닿아 회전하고, 지평경선은 천정수선과 직교해야 한다.',
    parts: '游圈 · 天頂垂綫 · 地平經綫',
    action: '중심축 회전 확인',
  },
  {
    kicker: 'STEP 05 · QUADRANT',
    title: '구십도 반주권을 얹는다',
    description: '90도 눈금을 가진 사분원 지시 부품을 중심 구멍에 맞추고 출력용 고정 나사를 체결한다. 나사 헤드 아래에 회전 여유를 남겨 사분원이 중심축에서 벗어나지 않게 한다.',
    parts: '九十半周圈 · 中心 고정 나사',
    action: '중심축에 끼우고 체결',
  },
  {
    kicker: 'STEP 06 · LATITUDE SLIDER',
    title: '분위선을 천정수선에 건다',
    description: '동편 중앙의 오목한 홈을 천정수선에 맞춰 옆에서 끼운다. 분위선은 수선을 따라 미끄러지며 위도 거리와 등거리선을 지시한다.',
    parts: '分緯綫 · 緯度距等綫',
    action: '홈에 끼워 상하 이동',
  },
  {
    kicker: 'STEP 07 · STRAIGHT RULER',
    title: '양각직선을 측정 호에 세운다',
    description: '직선 자를 구하는 호의 각 위치에 놓고 양도판의 천정수선과 평행하게 맞춘다. 직선이 외주를 가로지르는 점에서 각도를 읽는다.',
    parts: '量角直綫 · 弧度綫',
    action: '수선과 평행 정렬',
  },
  {
    kicker: 'STEP 08 · FLEXIBLE ARCS',
    title: '가변 곡선 자를 놓는다',
    description: 'TPU 95A로 출력한 양호선 두 개를 필요한 호의 곡률로 휘어 서로 교차시킨다. 원형은 480mm 길이를 유지한 출력 형태이며, 사용할 때는 측정할 구면 호에 맞춰 형태를 바꾼다.',
    parts: '量弧綫 ×2 · TPU 95A',
    action: '필요한 곡률로 휘어 사용',
  },
];

const demoLengths = { 30: '62.8', 60: '125.7', 90: '188.5' };

const sourceCaptions = {
  9: 'PDF 9쪽 · 자오규 외륜과 사분원 눈금',
  11: 'PDF 11쪽 · 천정수선, 지평경선과 분위선',
  12: 'PDF 12쪽 · 반원 양도판과 정현비례척',
  13: 'PDF 13쪽 · 구십도 반주권과 조립 관계',
  14: 'PDF 14쪽 · 양각직선과 가변 곡선 자',
};

let currentStep = 8;
let playTimer = null;
let currentVariant = 'modern';
let manifest;
let sceneParts = [];
let exploded = false;
let scene, camera, renderer, controls, modelRoot;

function initViewer() {
  const container = $('#viewer');
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, container.clientWidth / container.clientHeight, 1, 2500);
  camera.position.set(265, 310, 340);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.prepend(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 8, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 180;
  controls.maxDistance = 900;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.update();

  scene.add(new THREE.HemisphereLight(0xfff4dc, 0x34352f, 2.4));
  const key = new THREE.DirectionalLight(0xffe3ba, 4.2);
  key.position.set(-160, 300, 200);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -230;
  key.shadow.camera.right = 230;
  key.shadow.camera.top = 230;
  key.shadow.camera.bottom = -230;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd6e1e5, 2.0);
  rim.position.set(200, 130, -240);
  scene.add(rim);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(800, 800),
    new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.28 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.25;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(400, 20, 0x55564e, 0x3c3d37);
  grid.position.y = -0.15;
  grid.material.opacity = 0.22;
  grid.material.transparent = true;
  scene.add(grid);

  modelRoot = new THREE.Group();
  modelRoot.rotation.x = -Math.PI / 2;
  scene.add(modelRoot);

  new ResizeObserver(() => {
    if (!container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  }).observe(container);

  renderer.setAnimationLoop(() => {
    for (const part of sceneParts) {
      const target = exploded ? part.userData.explode : new THREE.Vector3();
      part.position.lerp(target, 0.09);
      part.visible = exploded || part.userData.step <= currentStep;
    }
    controls.update();
    renderer.render(scene, camera);
  });
}

async function loadVariant(variant) {
  currentVariant = variant;
  $('#loading').classList.remove('hidden');
  $('#loading p').textContent = '기하 구조를 불러오는 중';
  for (const part of sceneParts) {
    modelRoot.remove(part);
    part.geometry.dispose();
    part.material.dispose();
  }
  sceneParts = [];
  try {
    const loader = new STLLoader();
    const geometries = await Promise.all(
      manifest.parts.map((part) => loader.loadAsync(`${BASE_URL}models/${variant}/parts/${part.id}.stl`)),
    );
    geometries.forEach((geometry, index) => {
      const data = manifest.parts[index];
      geometry.computeVertexNormals();
      const material = new THREE.MeshStandardMaterial({
        color: data.color,
        metalness: data.id === 'base_plate' ? 0.05 : 0.48,
        roughness: data.id === 'base_plate' ? 0.83 : 0.48,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = {
        step: data.step,
        explode: new THREE.Vector3(...data.explode),
      };
      modelRoot.add(mesh);
      sceneParts.push(mesh);
    });
    $('#model-index').textContent = variant === 'modern' ? 'MODEL 01' : 'MODEL 02';
    $('#model-scale').textContent = variant === 'modern'
      ? 'CONTINUOUS DEGREES · 0—360°'
      : 'QUADRANT SCALE · 0—90° ×4';
    $('#mesh-status').textContent = `${sceneParts.length} COMPONENTS / MM`;
    $('#loading').classList.add('hidden');
  } catch (error) {
    console.error(error);
    $('#loading p').textContent = '모델을 불러오지 못했습니다. npm run models 후 다시 시도하세요.';
  }
}

function resetCamera() {
  camera.position.set(265, 310, 340);
  controls.target.set(0, 8, 0);
  controls.update();
}

function iconForStep(step) {
  const common = 'fill="none" stroke="#df5934" stroke-width="1.5" vector-effect="non-scaling-stroke"';
  const faint = 'fill="none" stroke="#a6a298" stroke-width="1"';
  const icons = {
    1: `<path ${common} d="M35 25h160v150H35z"/><path ${faint} d="M115 25v150M35 100h160"/><circle ${common} cx="115" cy="100" r="4"/>`,
    2: `<circle ${common} cx="115" cy="100" r="78"/><circle ${common} cx="115" cy="100" r="70"/><path ${faint} d="M37 100h156M115 22v156"/><path ${common} d="M49 145l12 12M169 145l12 12"/>`,
    3: `<circle ${faint} cx="115" cy="100" r="78"/><path ${common} d="M37 100a78 78 0 0 1 156 0z"/><path ${faint} d="M115 100V22M115 100L52 47M115 100l63-53M51 100a64 64 0 0 1 128 0M72 100a43 43 0 0 1 86 0"/>`,
    4: `<circle ${common} cx="115" cy="100" r="78"/><circle ${common} cx="115" cy="100" r="70"/><path ${common} d="M45 100h140M115 30v140"/><circle ${faint} cx="115" cy="100" r="6"/>`,
    5: `<circle ${faint} cx="115" cy="100" r="70"/><path ${common} d="M115 100V22a78 78 0 0 1 78 78z"/><path ${common} d="M115 35a65 65 0 0 1 65 65M115 50a50 50 0 0 1 50 50M115 65a35 35 0 0 1 35 35"/><path ${faint} d="M115 22v78h78"/>`,
    6: `<circle ${faint} cx="115" cy="100" r="70"/><path ${common} d="M115 30v140M43 75h64v-8h16v8h64v10h-64v8h-16v-8H43z"/><path ${common} d="M99 43l16-13 16 13M99 157l16 13 16-13"/>`,
    7: `<path ${faint} d="M37 100a78 78 0 0 1 156 0zM115 100V22"/><path ${common} d="M145 26h5v92h-5zM142 26h11"/><path ${common} stroke-dasharray="3 4" d="M115 26h30"/>`,
    8: `<circle ${faint} cx="115" cy="100" r="70"/><path ${common} d="M52 55a70 70 0 1 1-5 75M178 55a70 70 0 1 0 5 75"/><circle ${common} cx="115" cy="100" r="3"/><path ${faint} d="M55 45l120 110M175 45L55 155"/>`,
  };
  return `<svg viewBox="0 0 230 200" role="img" aria-label="조립 ${step}단계 부품 도해"><g class="draw">${icons[step]}</g></svg>`;
}

function setStep(step, { stopPlayback = true } = {}) {
  currentStep = Math.max(1, Math.min(8, Number(step)));
  if (stopPlayback && playTimer) stopAssembly();
  const data = steps[currentStep - 1];
  $('#step-current').textContent = String(currentStep).padStart(2, '0');
  $('#step-kicker').textContent = data.kicker;
  $('#step-title').textContent = data.title;
  $('#step-description').textContent = data.description;
  $('#step-parts').textContent = data.parts;
  $('#step-action').textContent = data.action;
  $('#step-icon').innerHTML = iconForStep(currentStep);
  $('#assembly-range').value = currentStep;
  $$('#step-dots button').forEach((button, index) => {
    button.classList.toggle('active', index + 1 === currentStep);
    button.classList.toggle('completed', index + 1 < currentStep);
    button.setAttribute('aria-current', index + 1 === currentStep ? 'step' : 'false');
  });
}

function stopAssembly() {
  clearInterval(playTimer);
  playTimer = null;
  $('#play-assembly').innerHTML = '▶ <span>조립 재생</span>';
  $('#play-assembly').setAttribute('aria-label', '조립 자동 재생');
}

function playAssembly() {
  if (playTimer) {
    stopAssembly();
    return;
  }
  if (currentStep === 8) setStep(1, { stopPlayback: false });
  exploded = false;
  $('#explode-button').setAttribute('aria-pressed', 'false');
  $('#play-assembly').innerHTML = 'Ⅱ <span>일시 정지</span>';
  $('#play-assembly').setAttribute('aria-label', '조립 재생 일시 정지');
  playTimer = setInterval(() => {
    if (currentStep >= 8) {
      stopAssembly();
      return;
    }
    setStep(currentStep + 1, { stopPlayback: false });
  }, 1500);
}

function updateAngle(rawValue) {
  const value = Math.max(0, Math.min(360, Number(rawValue) || 0));
  const radians = value * Math.PI / 180;
  const original = 90 - Math.abs(90 - (value % 180));
  const degrees = Math.floor(original);
  const minutes = Math.round((original - degrees) * 60);
  const quadrant = value === 360 ? 4 : Math.floor(value / 90) + 1;
  $('#angle-input').value = value;
  $('#angle-range').value = value;
  $('#original-result').textContent = `${degrees}° ${String(minutes).padStart(2, '0')}′`;
  $('#radian-result').textContent = `${radians.toFixed(6)} rad`;
  $('#sine-result').textContent = Math.sin(radians).toFixed(6);
  $('#quadrant-result').textContent = `Q${quadrant} · ${(quadrant - 1) * 90}—${quadrant * 90}°`;
}

function bindInterface() {
  steps.forEach((_, index) => {
    const button = document.createElement('button');
    button.textContent = String(index + 1).padStart(2, '0');
    button.setAttribute('aria-label', `${index + 1}단계: ${steps[index].title}`);
    button.addEventListener('click', () => setStep(index + 1));
    $('#step-dots').append(button);
  });
  setStep(8);

  $$('.variant-button').forEach((button) => {
    button.addEventListener('click', async () => {
      if (button.dataset.variant === currentVariant) return;
      $$('.variant-button').forEach((item) => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      await loadVariant(button.dataset.variant);
    });
  });
  $('#reset-camera').addEventListener('click', resetCamera);
  $('#explode-button').addEventListener('click', () => {
    exploded = !exploded;
    $('#explode-button').setAttribute('aria-pressed', String(exploded));
  });
  $('#download-current').addEventListener('click', () => {
    const anchor = document.createElement('a');
    anchor.href = `${BASE_URL}models/yangdoui_${currentVariant}.stl`;
    anchor.download = `yangdoui_${currentVariant}.stl`;
    anchor.click();
  });
  $('#download-parts').addEventListener('click', () => {
    const anchor = document.createElement('a');
    anchor.href = `${BASE_URL}models/yangdoui_parts.zip`;
    anchor.download = 'yangdoui_parts.zip';
    anchor.click();
  });

  $('#previous-step').addEventListener('click', () => setStep(currentStep - 1));
  $('#next-step').addEventListener('click', () => setStep(currentStep + 1));
  $('#assembly-range').addEventListener('input', (event) => setStep(event.target.value));
  $('#play-assembly').addEventListener('click', playAssembly);
  $('#view-current-step').addEventListener('click', () => {
    exploded = false;
    $('#explode-button').setAttribute('aria-pressed', 'false');
    $('#instrument').scrollIntoView({ behavior: 'smooth' });
  });

  $$('.demo-tab').forEach((button) => {
    button.addEventListener('click', () => {
      const angle = button.dataset.angle;
      const video = $('#tpu-demo');
      video.pause();
      video.src = `${BASE_URL}media/tpu_arc_${angle}.mp4`;
      video.poster = `${BASE_URL}media/tpu_arc_${angle}.jpg`;
      video.load();
      $('#demo-angle').textContent = `${angle}°`;
      $('#demo-length').textContent = `${demoLengths[angle]} mm`;
      $$('.demo-tab').forEach((item) => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      video.play().catch(() => {});
    });
  });

  $$('[data-demo-time]').forEach((button) => {
    button.addEventListener('click', () => {
      const video = $('#tpu-demo');
      video.currentTime = Number(button.dataset.demoTime);
      video.play().catch(() => {});
      $$('[data-demo-time]').forEach((item) => item.classList.toggle('active', item === button));
    });
  });
  $('#tpu-demo').addEventListener('timeupdate', (event) => {
    const time = event.target.currentTime;
    const shot = time >= 11.5 ? '11.5' : time >= 8.5 ? '8.5' : time >= 5.5 ? '5.5' : '0';
    $$('[data-demo-time]').forEach((item) => item.classList.toggle('active', item.dataset.demoTime === shot));
  });
  $('#demo-speed').addEventListener('click', () => {
    const video = $('#tpu-demo');
    const slow = video.playbackRate === 1;
    video.playbackRate = slow ? 0.5 : 1;
    $('#demo-speed').textContent = slow ? '1× 원래 속도' : '0.5× 느리게';
    $('#demo-speed').setAttribute('aria-pressed', String(slow));
  });
  $('#demo-fullscreen').addEventListener('click', async () => {
    const video = $('#tpu-demo');
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (video.requestFullscreen) {
      await video.requestFullscreen();
    } else if (video.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    }
  });

  $$('.source-tab').forEach((button) => {
    button.addEventListener('click', () => {
      const page = button.dataset.page;
      const path = `${BASE_URL}reference/page_${page.padStart(3, '0')}.jpg`;
      $$('.source-tab').forEach((item) => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-selected', String(active));
      });
      $('#source-image').src = path;
      $('#source-image').alt = `양도의도설 ${page}쪽 · ${sourceCaptions[page]}`;
      $('#source-caption').textContent = sourceCaptions[page];
      $('#source-full').href = path;
    });
  });

  const dialog = $('#calculator-dialog');
  $('#open-calculator').addEventListener('click', () => dialog.showModal());
  $('#close-calculator').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  $('#angle-input').addEventListener('input', (event) => updateAngle(event.target.value));
  $('#angle-range').addEventListener('input', (event) => updateAngle(event.target.value));
  updateAngle(67.5);
}

async function start() {
  bindInterface();
  initViewer();
  try {
    manifest = await fetch(`${BASE_URL}models/manifest.json`).then((response) => {
      if (!response.ok) throw new Error('Model manifest not found');
      return response.json();
    });
    await loadVariant('modern');
  } catch (error) {
    console.error(error);
    $('#loading p').textContent = '모델 정보를 불러오지 못했습니다.';
  }
}

start();
