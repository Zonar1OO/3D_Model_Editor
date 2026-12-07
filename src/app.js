import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { createExampleCatalog } from './data/examples.js';
import { BONE_LABELS, BONE_GROUPS, ALL_BONE_NAMES, EXPRESSION_PRESETS, EXPR_LABELS } from './data/rig.js';
import { uid, escapeHtml, safeFileName } from './core/utils.js';
import { normalizeImportedAnimations, createAnimationExportDocument } from './features/animations/serialization.js';
import { retargetSkinnedMeshes } from './features/clothing/rigging.js';

const MODEL_URL   = `${import.meta.env.BASE_URL}assets/Asya.vrm`;
const STORE_KEY   = 'vrm_anim_studio_v1';
const UI_KEY      = 'vrm_anim_studio_ui_v1';
const MIN_DUR     = 0.5;
const MAX_DUR     = 300;
const SNAP_STEP   = 0.1;
const RULER_H     = 22;
const MAX_CHARS   = 10;
const CHAR_GAP    = 1.3;
const IS_TOUCH    = window.matchMedia('(pointer: coarse)').matches;
const IS_SMALL    = () => window.innerWidth < 900;
const MAX_DPR     = IS_TOUCH ? 1.8 : 2;
const ZERO3       = [0, 0, 0];
const GIZMO_BASE_SIZE = 0.9;
const NO_MESH_NAME = '(меш без имени)';
const EMPTY_MAP   = new Map();

const deg2rad = THREE.MathUtils.degToRad;
const rad2deg = THREE.MathUtils.radToDeg;
const clamp   = THREE.MathUtils.clamp;
const lerp    = (a, b, t) => a + (b - a) * t;
const smoothstep = t => t * t * (3 - 2 * t);
const r4 = v => Math.round(v * 10000) / 10000;


const State = {
  characters: [],
  activeCharId: null,
  expressionNames: [],
  exprSliders: {},
  outfitNames: [],
  props: [],
  clothingItems: [],
  selectedClothingId: null,
  selectedBone: null,
  animations: [],
  currentAnimId: null,
  currentTime: 0,
  playing: false,
  loop: true,
  speed: 1,
  autoKey: false,
  selectedKeyframeId: null,
  cameraHome: null,
  settings: {
    bg: '#141a26',
    grid: true,
    shadows: !IS_TOUCH,
    fov: 30,
    modelYaw: 0,
    snap: true,
    onlySelected: false,
    skeletonVisible: true,
    gizmoMode: 'rotate',
    gizmoSpace: 'local',
    autoOpenPanel: true,
    gizmoSpeed: 1,
    hiddenLayers: [],
    hiddenLayersByCharacter: {}
  }
};

const _euler = new THREE.Euler();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _dq = new THREE.Quaternion();
const _v1 = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _AX_X = new THREE.Vector3(1, 0, 0);
const _AX_Y = new THREE.Vector3(0, 1, 0);
const _AX_Z = new THREE.Vector3(0, 0, 1);
let sliderActive = false;
let scrubWasPlaying = false;

function activeChar(){
  return State.characters.find(c => c.id === State.activeCharId) || State.characters[0] || null;
}
function activeBones(){
  const c = activeChar();
  return c ? c.bones : EMPTY_MAP;
}
function activeVrm(){
  const c = activeChar();
  return c ? c.vrm : null;
}

const $ = s => document.querySelector(s);
const canvas      = $('#scene-canvas');
const loadingScr  = $('#loading-screen');
const lsBar       = $('#ls-bar');
const lsFill      = $('#ls-fill');
const lsStatus    = $('#ls-status');
const lsError     = $('#ls-error');
const btnPickFile = $('#btn-pick-file');
const pickInput   = $('#pick-file-input');
const fpsBadge    = $('#fps-badge');
const timeDisplay = $('#time-display');
const btnPlay     = $('#btn-play');
const btnLoop     = $('#btn-loop');
const btnAutoKey  = $('#btn-autokey');
const btnUndo     = $('#btn-undo');
const btnRedo     = $('#btn-redo');
const btnHideBones= $('#btn-hide-bones');
const selSpeed    = $('#sel-speed');
const ctrlBoneName= $('#ctrl-bone-name');
const exprListEl  = $('#expr-list');
const outfitListEl= $('#outfit-list');
const animListEl  = $('#anim-list');
const charListEl  = $('#char-list');
const exampleListEl = $('#example-list');
const propListEl  = $('#prop-list');
const inpDuration = $('#inp-duration');
const selEasing   = $('#sel-easing');
const chkSnap     = $('#chk-snap');
const chkOnlySel  = $('#chk-only-selected');
const chkSkeleton = $('#chk-skeleton');
const kfCountEl   = $('#kf-count');
const track       = $('#timeline-track');
const rulerCanvas = $('#timeline-ruler');
const kfLayer     = $('#kf-layer');
const playheadEl  = $('#playhead');
const resetMenu   = $('#reset-menu');
const modalOverlay= $('#modal-overlay');
const mTitle      = $('#modal-title');
const mText       = $('#modal-text');
const mInput      = $('#modal-input');
const mOk         = $('#modal-ok');
const mCancel     = $('#modal-cancel');
const settingsOverlay = $('#settings-overlay');
const setAutoOpen = $('#set-auto-open');
const importInput = $('#import-file');
const charInput   = $('#char-file-input');
const propInput   = $('#prop-file-input');
const inpBg       = $('#inp-bg');
const chkGrid     = $('#chk-grid');
const chkShadows  = $('#chk-shadows');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !IS_TOUCH,
    powerPreference: 'high-performance'
  });
} catch (e) {
  $('#fatal-text').textContent = 'WebGL недоступен на этом устройстве/браузере. ' +
    'Попробуйте обновить браузер или включить аппаратное ускорение.';
  $('#fatal-screen').classList.remove('hidden');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  toast('WebGL-контекст потерян. Перезагрузите страницу.', true);
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

const scene = new THREE.Scene();
scene.background = new THREE.Color(State.settings.bg);

const camera = new THREE.PerspectiveCamera(
  State.settings.fov, window.innerWidth / window.innerHeight, 0.05, 120
);
camera.position.set(0, 1.4, 3.4);

const hemi = new THREE.HemisphereLight(0xffffff, 0x39415a, 1.15);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
keyLight.position.set(2.5, 4, 2.5);
keyLight.castShadow = State.settings.shadows;
keyLight.shadow.mapSize.set(IS_TOUCH ? 1024 : 2048, IS_TOUCH ? 1024 : 2048);
keyLight.shadow.camera.left = -3.5;
keyLight.shadow.camera.right = 3.5;
keyLight.shadow.camera.top = 3;
keyLight.shadow.camera.bottom = -0.5;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 14;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x88aaff, 0.6);
rimLight.position.set(-3, 2, -2.5);
scene.add(rimLight);

const grid = new THREE.GridHelper(16, 32, 0x3a4a66, 0x232c40);
grid.material.transparent = true;
grid.material.opacity = 0.55;
grid.visible = State.settings.grid;
scene.add(grid);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(4.5, 56),
  new THREE.ShadowMaterial({ opacity: 0.32 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = 0.001;
ground.receiveShadow = true;
ground.visible = State.settings.shadows;
scene.add(ground);

const raycaster = new THREE.Raycaster();

const markerGroup = new THREE.Group();
markerGroup.name = 'BoneMarkers';
scene.add(markerGroup);

const markerGeo  = new THREE.SphereGeometry(0.014, 12, 12);
const markerMat  = new THREE.MeshBasicMaterial({
  color: 0x5ac8fa, depthTest: false, transparent: true, opacity: 0.85
});
const springMarkerMat = new THREE.MeshBasicMaterial({
  color: 0xff8fb3, depthTest: false, transparent: true, opacity: 0.85
});
const pickGeo    = new THREE.SphereGeometry(0.05, 8, 8);
const pickMat    = new THREE.MeshBasicMaterial({ visible: false });
const markerPicks = [];

function buildMarkersFor(char){
  char.markers = new Map();
  char.bones.forEach((e, name) => {
    const vis = new THREE.Mesh(markerGeo, e.kind === 'spring' ? springMarkerMat : markerMat);
    vis.renderOrder = 998;
    const pick = new THREE.Mesh(pickGeo, pickMat);
    pick.userData.charId = char.id;
    pick.userData.bone = name;
    markerGroup.add(vis);
    markerGroup.add(pick);
    markerPicks.push(pick);
    char.markers.set(name, { vis, pick });
  });
}
function removeMarkersFor(char){
  char.markers.forEach(m => {
    markerGroup.remove(m.vis);
    markerGroup.remove(m.pick);
    const i = markerPicks.indexOf(m.pick);
    if (i !== -1) markerPicks.splice(i, 1);
  });
  char.markers.clear();
}
function syncBoneMarkers(){
  markerGroup.visible = State.settings.skeletonVisible;
  if (!markerGroup.visible) return;
  for (const c of State.characters){
    c.bones.forEach((e, name) => {
      const m = c.markers.get(name);
      if (!m) return;
      e.rawNode.getWorldPosition(_v1);
      m.vis.position.copy(_v1);
      m.pick.position.copy(_v1);
    });
  }
}
function pickMarkerAt(e){
  if (!markerPicks.length) return null;
  const rect = canvas.getBoundingClientRect();
  _ndc.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(_ndc, camera);
  const hits = raycaster.intersectObjects(markerPicks, false);
  return hits.length ? hits[0] : null;
}
function isUnder(obj, root){
  let o = obj;
  while (o){
    if (o === root) return true;
    o = o.parent;
  }
  return false;
}
function raycastGizmo(e){
  if (!gizmo.visible || !gizmo.enabled || !gizmo.object) return false;
  const rect = canvas.getBoundingClientRect();
  _ndc.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(_ndc, camera);
  const hits = raycaster.intersectObject(gizmo, true);
  const gizmoRoot = gizmo.gizmo || gizmo;
  for (const h of hits){
    if (!isUnder(h.object, gizmoRoot)) continue;
    let o = h.object, vis = true;
    while (o){
      if (o.visible === false){ vis = false; break; }
      o = o.parent;
    }
    if (vis) return true;
  }
  return false;
}

/* ═══════════════════════════════════════════════════════════
   ИСПРАВЛЕННЫЕ ОБРАБОТЧИКИ СОБЫТИЙ КАМЕРЫ / ГИЗМО
   ═══════════════════════════════════════════════════════════ */
let tapInfo = null;
let tappedGizmo = false;

/* 1) capture #1: запоминаем старт жеста и попали ли мы в гизмо */
canvas.addEventListener('pointerdown', e => {
  tapInfo = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  tappedGizmo = raycastGizmo(e);
}, true);

/* 2) capture #2 (ДО OrbitControls): если попали в маркер кости —
      блокируем орбиту и выбираем кость. Камера НЕ блокируется ни в
      каких других случаях. */
canvas.addEventListener('pointerdown', e => {
  if (!State.characters.length) return;
  const hit = pickMarkerAt(e);
  if (!hit) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  const { charId, bone } = hit.object.userData;
  if (charId !== activeChar()?.id) switchCharacter(charId);
  selectBone(bone);
}, true);

/* 3) pointerup (capture): анализируем жест.
      deselectBone срабатывает ТОЛЬКО если:
        — это был короткий тап,
        — гизмо не в режиме drag,
        — в момент pointerdown мы НЕ попали в гизмо,
        — в точке отпускания нет маркера кости.
      controls.enabled здесь больше не трогаем — им управляет
      только dragging-changed у гизмо. */
canvas.addEventListener('pointerup', e => {
  if (!tapInfo || e.pointerId !== tapInfo.id) return;
  const dx = e.clientX - tapInfo.x;
  const dy = e.clientY - tapInfo.y;
  const dt = performance.now() - tapInfo.t;
  tapInfo = null;

  const wasTap = Math.hypot(dx, dy) <= 10 && dt <= 500;
  const wasGizmo = tappedGizmo;
  tappedGizmo = false;

  if (wasTap && State.characters.length && !gizmo.dragging && !wasGizmo){
    const markerHit = pickMarkerAt(e);
    if (!markerHit) deselectBone();
  }
}, true);
/* ═══════════════════════════════════════════════════════════ */

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.9, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 0.4;
controls.maxDistance = 20;
controls.maxPolarAngle = Math.PI * 0.62;

const gizmo = new TransformControls(camera, canvas);
gizmo.setMode(State.settings.gizmoMode || 'rotate');
gizmo.setSpace(State.settings.gizmoSpace || 'local');
gizmo.size = GIZMO_BASE_SIZE;
scene.add(gizmo);
gizmo.addEventListener('dragging-changed', e => {
  controls.enabled = !e.value;
  if (e.value){
    if (State.playing) pause();
  } else {
    refreshBoneSliders();
    commit();
  }
});
gizmo.addEventListener('objectChange', () => {
  const entry = State.selectedBone ? activeBones().get(State.selectedBone) : null;
  if (entry){
    if (entry.kind === 'spring'){
      entry.springQuat = entry.rawNode.quaternion.clone();
      entry.posOffset.copy(entry.rawNode.position).sub(entry.initialRawPos);
      entry.scaleV.copy(entry.rawNode.scale);
    } else if (gizmo.mode === 'translate'){
      entry.posOffset.copy(entry.rawNode.position).sub(entry.initialRawPos);
    } else if (gizmo.mode === 'scale'){
      entry.scaleV.copy(entry.rawNode.scale);
    }
  }
  refreshBoneSliders();
  onPoseEdited();
});
function applyGizmoSnap(){
  if (chkSnap.checked){
    gizmo.setTranslationSnap(0.05);
    gizmo.setRotationSnap(deg2rad(15));
    gizmo.setScaleSnap(0.1);
  } else {
    gizmo.setTranslationSnap(null);
    gizmo.setRotationSnap(null);
    gizmo.setScaleSnap(null);
  }
}
function applyGizmoSpeed(){
  const sp = clamp(State.settings.gizmoSpeed || 1, 0.25, 3);
  gizmo.size = clamp(GIZMO_BASE_SIZE / sp, 0.3, 3);
}
function setGizmoMode(mode){
  gizmo.setMode(mode);
  State.settings.gizmoMode = mode;
  document.querySelectorAll('[data-mode]').forEach(b =>
    b.classList.toggle('on', b.dataset.mode === mode));
  attachGizmo();
  markDirty();
}
function toggleGizmoSpace(){
  const sp = gizmo.space === 'local' ? 'world' : 'local';
  gizmo.setSpace(sp);
  State.settings.gizmoSpace = sp;
  toast(sp === 'local' ? '🧭 Оси: локальные (кости)' : '🧭 Оси: мировые');
  markDirty();
}
function attachGizmo(){
  if (State.playing) return;
  const e = State.selectedBone ? activeBones().get(State.selectedBone) : null;
  if (!e){ gizmo.detach(); return; }
  let node;
  if (e.kind === 'spring'){
    node = e.rawNode;
  } else {
    node = gizmo.mode === 'rotate' ? e.normNode : e.rawNode;
  }
  gizmo.attach(node);
}
function applySkeletonVisibility(){
  const on = State.settings.skeletonVisible;
  markerGroup.visible = on;
  gizmo.visible = on;
  gizmo.enabled = on;
  chkSkeleton.checked = on;
  btnHideBones.classList.toggle('on', !on);
}
btnHideBones.addEventListener('click', () => {
  State.settings.skeletonVisible = !State.settings.skeletonVisible;
  applySkeletonVisibility();
  markDirty();
  toast(State.settings.skeletonVisible ? '👁 Скелет показан' : '👁 Скелет скрыт');
});
chkSkeleton.addEventListener('change', () => {
  State.settings.skeletonVisible = chkSkeleton.checked;
  applySkeletonVisibility();
  markDirty();
});

function toast(msg, isError = false){
  const t = document.createElement('div');
  t.className = 'toast' + (isError ? ' err' : '');
  t.textContent = msg;
  $('#toast-root').appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, 2600);
}

function showModal({ title, text = '', html = '', input = null, okText = 'OK', cancelText = 'Отмена', danger = false }){
  return new Promise(resolve => {
    modalOverlay.classList.remove('hidden');
    mTitle.textContent = title;
    mText.innerHTML = html || escapeHtml(text);
    mText.classList.toggle('hidden', !text && !html);
    mInput.classList.toggle('hidden', input === null);
    if (input !== null){
      mInput.value = input;
      setTimeout(() => { mInput.focus(); mInput.select(); }, 60);
    }
    mOk.textContent = okText;
    mOk.classList.toggle('danger', danger);
    mCancel.textContent = cancelText;
    const finish = v => {
      mOk.onclick = mCancel.onclick = null;
      document.removeEventListener('keydown', onKey);
      modalOverlay.classList.add('hidden');
      resolve(v);
    };
    const onOk = () => finish(input === null ? true : mInput.value.trim());
    const onCancel = () => finish(false);
    const onKey = e => {
      if (e.key === 'Enter') onOk();
      if (e.key === 'Escape') onCancel();
    };
    mOk.onclick = onOk;
    mCancel.onclick = onCancel;
    document.addEventListener('keydown', onKey);
  });
}
const confirmBox = (title, text = '') =>
  showModal({ title, text, okText: 'Да', cancelText: 'Отмена', danger: true });

const HELP_HTML = `
<ul>
  <li><b>Выбор кости:</b> тап по маркеру (голубой — кость, розовый — пружина) или список в панели «Кости». Попадание по гизмо кость не переключает — у гизмо приоритет.</li>
  <li><b>Гизмо:</b> кольца — вращение, стрелки — перемещение, кубики — масштаб. Инструменты ⬌ (W) / ⟳ (E) / ⤢ (R), 🧭 — локальные/мировые оси. Тап в пустое место или Esc прячет гизмо; во время воспроизведения оно прячется автоматически.</li>
  <li><b>🧍 Персонажи:</b> до 10 моделей VRM. Добавляйте их кнопкой «➕ Добавить из файла». Анимации применяются к активному персонажу.</li>
  <li><b>🎒 Предметы:</b> импорт <code>.glb/.gltf</code>, прикрепление к выбранной кости, масштаб, перепривязка.</li>
  <li><b>🍒 Пружины (физика):</b> анимируются как кости; «⟲ Сброс кости» возвращает физику.</li>
  <li><b>👗 Одежда:</b> импортируйте GLB с humanoid-скелетом. Риг VRM/Mixamo/Blender сопоставляется автоматически; смещение и размер регулируются в панели. Можно экспортировать отдельную одежду или комплект в GLB.</li>
  <li><b>👁</b> (в таймлайне) — скрыть маркеры и гизмо, чтобы полюбоваться моделью.</li>
  <li><b>📚 Примеры:</b> готовые анимации (включая прыжок, дыхание и моргание); ложатся на любую хуманоид-модель автоматически.</li>
  <li><b>Отмена/повтор:</b> ↩ ↪ или Ctrl+Z / Ctrl+Y.</li>
  <li><b>⚙️ Настройки:</b> автовсплывание панели, скорость гизмо.</li>
  <li><b>Ключевой кадр:</b> «◆+ Ключ» (K). «⏺» (A) — автозапись.</li>
  <li><b>Таймлайн:</b> тяните полоску, ромбики — ключи (тап — выбрать, двойной тап — удалить).</li>
  <li><b>Панели:</b> нажмите заголовок, чтобы свернуть секцию; меню ☰ скрывает/показывает панели и таймлайн. На телефоне панель открывается поверх сцены.</li>
  <li><b>Клавиши:</b> Пробел — плей, W/E/R — инструменты, K — ключ, S — стоп, L — луп, A — автозапись, ←/→ — шаги, Delete — удалить ключ, Ctrl+Z / Ctrl+Y — отмена/повтор.</li>
</ul>`;

let saveTimer = null;
function markDirty(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 600);
}
function saveNow(){
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      animations: createAnimationExportDocument(State.animations).animations,
      currentAnimId: State.currentAnimId,
      settings: { ...State.settings, loop: State.loop, speed: State.speed }
    }));
  } catch (e) {
    toast('Не удалось сохранить (хранилище переполнено?)', true);
  }
}
function loadStored(){
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!raw) return;
    if (Array.isArray(raw.animations)){
      State.animations = normalizeImportedAnimations(raw.animations, {
        uid, minDuration: MIN_DUR, maxDuration: MAX_DUR, preserveIds: true
      });
    }
    State.currentAnimId = raw.currentAnimId || null;
    if (raw.settings && typeof raw.settings === 'object'){
      Object.assign(State.settings, raw.settings);
      State.loop = raw.settings.loop !== false;
      const speeds = [0.25, 0.5, 1, 1.5, 2];
      const requestedSpeed = Number(raw.settings.speed) || 1;
      State.speed = speeds.reduce((closest, value) =>
        Math.abs(value - requestedSpeed) < Math.abs(closest - requestedSpeed) ? value : closest, speeds[0]);
      State.settings.bg = /^#[0-9a-f]{6}$/i.test(raw.settings.bg) ? raw.settings.bg : '#141a26';
      State.settings.fov = clamp(Number(raw.settings.fov) || 30, 15, 90);
      State.settings.modelYaw = ((Number(raw.settings.modelYaw) || 0) % 360 + 360) % 360;
      State.settings.gizmoSpeed = clamp(Number(raw.settings.gizmoSpeed) || 1, 0.25, 3);
      State.settings.grid = raw.settings.grid !== false;
      State.settings.shadows = raw.settings.shadows === true;
      State.settings.snap = raw.settings.snap !== false;
      State.settings.onlySelected = raw.settings.onlySelected === true;
      State.settings.autoOpenPanel = raw.settings.autoOpenPanel !== false;
      State.settings.skeletonVisible = raw.settings.skeletonVisible ?? raw.settings.boneMarkers ?? true;
      if (!['translate', 'rotate', 'scale'].includes(State.settings.gizmoMode)) State.settings.gizmoMode = 'rotate';
      if (!['local', 'world'].includes(State.settings.gizmoSpace)) State.settings.gizmoSpace = 'local';
      if (!Array.isArray(State.settings.hiddenLayers)) State.settings.hiddenLayers = [];
      if (!State.settings.hiddenLayersByCharacter || typeof State.settings.hiddenLayersByCharacter !== 'object' || Array.isArray(State.settings.hiddenLayersByCharacter)) State.settings.hiddenLayersByCharacter = {};
    }
  } catch (e) { console.warn('Ошибка чтения сохранения:', e); }
}
function saveUIState(){
  try {
    const data = {
      collapsed: [...document.querySelectorAll('.panel.collapsed')].map(p => p.id),
      hidden: [...document.querySelectorAll('.panel.hidden-panel')].map(p => p.id),
      panelsHidden: document.body.classList.contains('panels-hidden'),
      timelineHidden: document.body.classList.contains('timeline-hidden')
    };
    localStorage.setItem(UI_KEY, JSON.stringify(data));
  } catch (e) { /* не критично */ }
}
function loadUIState(){
  try {
    const data = JSON.parse(localStorage.getItem(UI_KEY) || 'null');
    if (!data) return;
    (data.collapsed || []).forEach(id => document.getElementById(id)?.classList.add('collapsed'));
    (data.hidden || []).forEach(id => document.getElementById(id)?.classList.add('hidden-panel'));
    document.body.classList.toggle('panels-hidden', Boolean(data.panelsHidden));
    document.body.classList.toggle('timeline-hidden', Boolean(data.timelineHidden));
  } catch (e) { /* не критично */ }
}
window.addEventListener('beforeunload', saveNow);

const History = { states: [], ptr: -1, max: 60 };

function makeSnapshot(){
  const pose = {};
  activeBones().forEach((e, name) => {
    let rotArr = null;
    if (e.kind === 'bone'){
      const q = e.normNode.quaternion;
      rotArr = [r4(q.x), r4(q.y), r4(q.z), r4(q.w)];
    } else if (e.springQuat){
      rotArr = [r4(e.springQuat.x), r4(e.springQuat.y), r4(e.springQuat.z), r4(e.springQuat.w)];
    }
    pose[name] = {
      rot: rotArr,
      pos: [r4(e.posOffset.x), r4(e.posOffset.y), r4(e.posOffset.z)],
      scl: [r4(e.scaleV.x), r4(e.scaleV.y), r4(e.scaleV.z)]
    };
  });
  const expressions = {};
  const em = activeVrm()?.expressionManager;
  if (em){
    for (const n of State.expressionNames) expressions[n] = r4(em.getValue(n) || 0);
  }
  const anim = currentAnimation();
  return {
    pose,
    expressions,
    keyframes: anim ? JSON.parse(JSON.stringify(anim.keyframes)) : [],
    time: State.currentTime
  };
}
function commit(){
  if (!activeChar()) return;
  const snap = makeSnapshot();
  History.states = History.states.slice(0, History.ptr + 1);
  History.states.push(snap);
  if (History.states.length > History.max) History.states.shift();
  History.ptr = History.states.length - 1;
  updateUndoButtons();
}
function resetHistory(){
  History.states = [makeSnapshot()];
  History.ptr = 0;
  updateUndoButtons();
}
function applyEntryPose(e, d){
  if (e.kind === 'bone'){
    if (d.rot) e.normNode.quaternion.fromArray(d.rot);
    else e.normNode.quaternion.copy(e.initialQuat);
  } else {
    if (d.rot){
      if (!e.springQuat) e.springQuat = new THREE.Quaternion();
      e.springQuat.fromArray(d.rot);
      e.rawNode.quaternion.copy(e.springQuat);
    } else {
      e.springQuat = null;
    }
  }
  if (d.pos){
    e.posOffset.set(d.pos[0], d.pos[1], d.pos[2]);
    e.rawNode.position.set(
      e.initialRawPos.x + d.pos[0],
      e.initialRawPos.y + d.pos[1],
      e.initialRawPos.z + d.pos[2]);
  } else {
    e.posOffset.set(0, 0, 0);
    e.rawNode.position.copy(e.initialRawPos);
  }
  if (d.scl){
    e.scaleV.set(d.scl[0], d.scl[1], d.scl[2]);
    e.rawNode.scale.copy(e.scaleV);
  } else {
    e.scaleV.set(1, 1, 1);
    e.rawNode.scale.set(1, 1, 1);
  }
}
function applySnapshot(s){
  if (State.playing) pause();
  activeBones().forEach((e, name) => {
    const d = s.pose[name];
    if (!d){ resetEntry(e); return; }
    applyEntryPose(e, d);
  });
  const em = activeVrm()?.expressionManager;
  if (em){
    for (const n of State.expressionNames){
      em.setValue(n, (s.expressions && s.expressions[n]) || 0);
    }
  }
  const anim = currentAnimation();
  if (anim){
    anim.keyframes = JSON.parse(JSON.stringify(s.keyframes || []));
    invalidateUnion(anim);
    if (State.selectedKeyframeId &&
        !anim.keyframes.find(k => k.id === State.selectedKeyframeId)){
      State.selectedKeyframeId = null;
    }
  }
  State.currentTime = clamp(s.time || 0, 0, anim ? anim.duration : MAX_DUR);
  renderTimelineAll();
  refreshAllSliders();
  markDirty();
}
function undo(){
  if (!activeChar() || History.ptr <= 0){ toast('Нечего отменять'); return; }
  History.ptr--;
  applySnapshot(History.states[History.ptr]);
  updateUndoButtons();
  toast('↩ Отменено');
}
function redo(){
  if (!activeChar() || History.ptr >= History.states.length - 1){ toast('Нечего повторить'); return; }
  History.ptr++;
  applySnapshot(History.states[History.ptr]);
  updateUndoButtons();
  toast('↪ Повторено');
}
function updateUndoButtons(){
  btnUndo.classList.toggle('disabled', History.ptr <= 0);
  btnRedo.classList.toggle('disabled', History.ptr >= History.states.length - 1);
}
btnUndo.addEventListener('click', undo);
btnRedo.addEventListener('click', redo);

function buildBoneRegistryFor(vrm){
  const bones = new Map();
  for (const name of ALL_BONE_NAMES){
    const normNode = vrm.humanoid.getNormalizedBoneNode(name);
    if (!normNode) continue;
    const rawNode = vrm.humanoid.getRawBoneNode(name) || normNode;
    bones.set(name, {
      name, kind: 'bone', label: BONE_LABELS[name] || name,
      normNode, rawNode,
      initialQuat: normNode.quaternion.clone(),
      initialRawQuat: rawNode.quaternion.clone(),
      initialRawPos: rawNode.position.clone(),
      initialRawScale: rawNode.scale.clone(),
      posOffset: new THREE.Vector3(),
      scaleV: new THREE.Vector3(1, 1, 1),
      springQuat: null
    });
  }
  const joints = vrm.springBoneManager?.joints || [];
  let si = 0;
  for (const joint of joints){
    const node = joint.bone;
    if (!node) continue;
    let dup = false;
    bones.forEach(e => { if (e.rawNode === node) dup = true; });
    if (dup) continue;
    let key = (node.name && node.name.trim()) ? node.name.trim() : `spring_${si}`;
    if (bones.has(key)) key = key + '_sp' + si;
    bones.set(key, {
      name: key, kind: 'spring',
      label: (node.name && node.name.trim()) || `Пружина ${si + 1}`,
      normNode: null, rawNode: node,
      initialQuat: node.quaternion.clone(),
      initialRawQuat: node.quaternion.clone(),
      initialRawPos: node.position.clone(),
      initialRawScale: node.scale.clone(),
      posOffset: new THREE.Vector3(),
      scaleV: new THREE.Vector3(1, 1, 1),
      springQuat: null
    });
    si++;
  }
  return bones;
}
function resetEntry(e){
  if (e.kind === 'bone') e.normNode.quaternion.copy(e.initialQuat);
  e.rawNode.quaternion.copy(e.initialRawQuat);
  e.springQuat = null;
  e.posOffset.set(0, 0, 0);
  e.scaleV.set(1, 1, 1);
  e.rawNode.position.copy(e.initialRawPos);
  e.rawNode.scale.copy(e.initialRawScale);
}
function resetBonesOnly(){
  activeBones().forEach(resetEntry);
}
function reapplyOverrides(){
  for (const c of State.characters){
    c.bones.forEach(e => {
      if (e.posOffset.lengthSq() > 1e-12){
        e.rawNode.position.set(
          e.initialRawPos.x + e.posOffset.x,
          e.initialRawPos.y + e.posOffset.y,
          e.initialRawPos.z + e.posOffset.z);
      }
      if (Math.abs(e.scaleV.x - 1) + Math.abs(e.scaleV.y - 1) + Math.abs(e.scaleV.z - 1) > 1e-6){
        e.rawNode.scale.copy(e.scaleV);
      }
      if (e.kind === 'spring' && e.springQuat){
        e.rawNode.quaternion.copy(e.springQuat);
      }
    });
  }
}
function getBoneEuler(name){
  const e = activeBones().get(name);
  if (!e) return { x: 0, y: 0, z: 0 };
  const q = e.kind === 'spring' ? (e.springQuat || e.rawNode.quaternion) : e.normNode.quaternion;
  _euler.setFromQuaternion(q, 'XYZ');
  return { x: rad2deg(_euler.x), y: rad2deg(_euler.y), z: rad2deg(_euler.z) };
}
function setExpression(name, v){
  const em = activeVrm()?.expressionManager;
  if (!em) return;
  em.setValue(name, v);
}
function resetExpressionsOnly(){
  const em = activeVrm()?.expressionManager;
  if (!em) return;
  for (const n of State.expressionNames) em.setValue(n, 0);
}
function resetAllPose(){
  resetBonesOnly();
  resetExpressionsOnly();
  refreshAllSliders();
}
function mirrorBone(){
  const name = State.selectedBone;
  if (!name) return;
  const bones = activeBones();
  let other = null;
  if (name.startsWith('left'))  other = 'right' + name.slice(4);
  else if (name.startsWith('right')) other = 'left' + name.slice(5);
  if (!other || !bones.has(other)){
    toast('У этой кости нет парной', true);
    return;
  }
  const src = bones.get(name);
  const dst = bones.get(other);
  if (src.kind === 'bone' && dst.kind === 'bone'){
    dst.normNode.quaternion.copy(src.normNode.quaternion);
  } else if (src.kind === 'spring' && dst.kind === 'spring'){
    dst.springQuat = (src.springQuat || src.rawNode.quaternion).clone();
  } else {
    toast('Нельзя зеркалить кость и пружину', true);
    return;
  }
  toast(`Скопировано в: ${dst.label}`);
  onPoseEdited();
}

function capturePose(onlySelected){
  const bonesData = {}, springsData = {};
  activeBones().forEach((e, name) => {
    if (onlySelected && name !== State.selectedBone) return;
    const moved  = e.posOffset.lengthSq() > 1e-8;
    const scaled = Math.abs(e.scaleV.x - 1) + Math.abs(e.scaleV.y - 1) + Math.abs(e.scaleV.z - 1) > 1e-4;
    if (e.kind === 'bone'){
      const rotated = e.normNode.quaternion.angleTo(e.initialQuat) > 1e-4;
      if (!rotated && !moved && !scaled) return;
      const q = e.normNode.quaternion;
      const entry = { rot: [r4(q.x), r4(q.y), r4(q.z), r4(q.w)] };
      if (moved) entry.pos = [r4(e.posOffset.x), r4(e.posOffset.y), r4(e.posOffset.z)];
      if (scaled) entry.scl = [r4(e.scaleV.x), r4(e.scaleV.y), r4(e.scaleV.z)];
      bonesData[name] = entry;
    } else {
      if (!e.springQuat && !moved && !scaled) return;
      const entry = {};
      if (e.springQuat){
        entry.rot = [r4(e.springQuat.x), r4(e.springQuat.y), r4(e.springQuat.z), r4(e.springQuat.w)];
      }
      if (moved) entry.pos = [r4(e.posOffset.x), r4(e.posOffset.y), r4(e.posOffset.z)];
      if (scaled) entry.scl = [r4(e.scaleV.x), r4(e.scaleV.y), r4(e.scaleV.z)];
      springsData[name] = entry;
    }
  });
  const exprData = {};
  const em = activeVrm()?.expressionManager;
  if (em){
    for (const n of State.expressionNames){
      const v = em.getValue(n) || 0;
      if (v > 0.001) exprData[n] = r4(v);
    }
  }
  return { bones: bonesData, springs: springsData, expressions: exprData };
}
function writeEntryRot(e, q){
  if (e.kind === 'bone'){
    e.normNode.quaternion.copy(q);
  } else {
    if (!e.springQuat) e.springQuat = new THREE.Quaternion();
    e.springQuat.copy(q);
    e.rawNode.quaternion.copy(q);
  }
}
function writeEntryPos(e, x, y, z){
  e.posOffset.set(x, y, z);
  e.rawNode.position.set(
    e.initialRawPos.x + x,
    e.initialRawPos.y + y,
    e.initialRawPos.z + z);
}
function writeEntryScale(e, x, y, z){
  e.scaleV.set(x, y, z);
  e.rawNode.scale.set(x, y, z);
}
function applyEntryData(e, d){
  if (d.rot){
    _qa.fromArray(d.rot);
    writeEntryRot(e, _qa);
  } else if (e.kind === 'bone'){
    e.normNode.quaternion.copy(e.initialQuat);
  } else {
    e.springQuat = null;
  }
  if (d.pos) writeEntryPos(e, d.pos[0], d.pos[1], d.pos[2]);
  else writeEntryPos(e, 0, 0, 0);
  if (d.scl) writeEntryScale(e, d.scl[0], d.scl[1], d.scl[2]);
  else writeEntryScale(e, 1, 1, 1);
}
function invalidateUnion(anim){
  if (anim){ anim._boneUnion = null; anim._exprUnion = null; anim._springUnion = null; }
}
function getBoneUnion(anim){
  if (!anim._boneUnion){
    const s = new Set();
    anim.keyframes.forEach(k => Object.keys(k.bones || {}).forEach(n => s.add(n)));
    anim._boneUnion = [...s];
  }
  return anim._boneUnion;
}
function getSpringUnion(anim){
  if (!anim._springUnion){
    const s = new Set();
    anim.keyframes.forEach(k => Object.keys(k.springs || {}).forEach(n => s.add(n)));
    anim._springUnion = [...s];
  }
  return anim._springUnion;
}
function getExprUnion(anim){
  if (!anim._exprUnion){
    const s = new Set();
    anim.keyframes.forEach(k => Object.keys(k.expressions || {}).forEach(n => s.add(n)));
    anim._exprUnion = [...s];
  }
  return anim._exprUnion;
}
function interpolateTrack(anim, t, ease, union, mapKey){
  const kfs = anim.keyframes;
  const bones = activeBones();
  for (const name of union){
    const e = bones.get(name);
    if (!e) continue;
    let prev = null, next = null;
    for (let i = 0; i < kfs.length; i++){
      const d = kfs[i][mapKey] && kfs[i][mapKey][name];
      if (!d) continue;
      if (kfs[i].time <= t) prev = { kf: kfs[i], d };
      else { next = { kf: kfs[i], d }; break; }
    }
    if (!prev && !next) continue;
    if (!next){ applyEntryData(e, prev.d); continue; }
    if (!prev){ applyEntryData(e, next.d); continue; }
    const span = next.kf.time - prev.kf.time;
    const a = span > 1e-6 ? ease((t - prev.kf.time) / span) : 0;
    if (prev.d.rot && next.d.rot){
      _qa.fromArray(prev.d.rot);
      _qb.fromArray(next.d.rot);
      _qa.slerp(_qb, a);
      writeEntryRot(e, _qa);
    } else if (next.d.rot){
      _qa.fromArray(next.d.rot);
      writeEntryRot(e, _qa);
    } else if (prev.d.rot){
      _qa.fromArray(prev.d.rot);
      writeEntryRot(e, _qa);
    } else if (e.kind === 'bone'){
      e.normNode.quaternion.copy(e.initialQuat);
    } else {
      e.springQuat = null;
    }
    const p0 = prev.d.pos || ZERO3, p1 = next.d.pos || ZERO3;
    writeEntryPos(e, lerp(p0[0], p1[0], a), lerp(p0[1], p1[1], a), lerp(p0[2], p1[2], a));
    const s0 = prev.d.scl || [1, 1, 1], s1 = next.d.scl || [1, 1, 1];
    writeEntryScale(e, lerp(s0[0], s1[0], a), lerp(s0[1], s1[1], a), lerp(s0[2], s1[2], a));
  }
}
function evaluateAt(t){
  resetBonesOnly();
  resetExpressionsOnly();
  const anim = currentAnimation();
  if (!anim || !anim.keyframes.length) return;
  const ease = anim.easing === 'smooth' ? smoothstep : (x => x);
  const em   = activeVrm()?.expressionManager;

  interpolateTrack(anim, t, ease, getBoneUnion(anim), 'bones');
  interpolateTrack(anim, t, ease, getSpringUnion(anim), 'springs');

  if (em){
    for (const n of getExprUnion(anim)){
      if (!State.expressionNames.includes(n)) continue;
      let prevV = 0, prevT = -Infinity, nextV = null, nextT = null, seen = false;
      for (const kf of anim.keyframes){
        const v = kf.expressions[n];
        if (v === undefined) continue;
        seen = true;
        if (kf.time <= t){ prevV = v; prevT = kf.time; }
        else { nextV = v; nextT = kf.time; break; }
      }
      if (!seen) continue;
      let v;
      if (nextV === null) v = prevV;
      else if (prevT === -Infinity) v = nextV;
      else {
        const span = nextT - prevT;
        const a = span > 1e-6 ? ease((t - prevT) / span) : 0;
        v = lerp(prevV, nextV, a);
      }
      em.setValue(n, clamp(v, 0, 1));
    }
  }
}

function currentAnimation(){
  return State.animations.find(a => a.id === State.currentAnimId) || State.animations[0] || null;
}
function snapTime(t){
  if (!chkSnap.checked) return t;
  return Math.round(t / SNAP_STEP) * SNAP_STEP;
}
function upsertKeyframe(t, onlySelected){
  const anim = currentAnimation();
  if (!anim) return null;
  t = clamp(t, 0, anim.duration);
  const pose = capturePose(onlySelected);
  let kf = anim.keyframes.find(k => Math.abs(k.time - t) < 0.005);
  if (kf){
    if (onlySelected){
      kf.bones = kf.bones || {};
      kf.springs = kf.springs || {};
      kf.expressions = kf.expressions || {};
      Object.assign(kf.bones, pose.bones);
      Object.assign(kf.springs, pose.springs);
      Object.assign(kf.expressions, pose.expressions);
    } else {
      kf.bones = pose.bones;
      kf.springs = pose.springs;
      kf.expressions = pose.expressions;
    }
  } else {
    kf = {
      id: uid(), time: t,
      bones: pose.bones, springs: pose.springs, expressions: pose.expressions
    };
    anim.keyframes.push(kf);
    anim.keyframes.sort((a, b) => a.time - b.time);
  }
  State.selectedKeyframeId = kf.id;
  invalidateUnion(anim);
  renderKeyframes();
  markDirty();
  return kf;
}
function addKeyframe(opts = {}){
  const anim = currentAnimation();
  if (!anim){ toast('Нет активной анимации', true); return; }
  const onlySel = opts.onlySelected ?? chkOnlySel.checked;
  const t = snapTime(State.currentTime);
  upsertKeyframe(t, onlySel);
  commit();
  toast(`◆ Ключ на ${t.toFixed(2)} с`);
}
function deleteKeyframeById(id){
  const anim = currentAnimation();
  if (!anim) return;
  const i = anim.keyframes.findIndex(k => k.id === id);
  if (i === -1) return;
  anim.keyframes.splice(i, 1);
  if (State.selectedKeyframeId === id) State.selectedKeyframeId = null;
  invalidateUnion(anim);
  renderKeyframes();
  markDirty();
  if (!State.playing) evaluateAt(State.currentTime);
  commit();
  toast('Ключ удалён');
}
function deleteSelectedKeyframe(){
  if (!State.selectedKeyframeId){ toast('Сначала выберите ключ на таймлайне', true); return; }
  deleteKeyframeById(State.selectedKeyframeId);
}
async function clearAllKeyframes(){
  const anim = currentAnimation();
  if (!anim || !anim.keyframes.length) return;
  const ok = await confirmBox('Удалить ВСЕ ключи?', `Анимация «${anim.name}»: ${anim.keyframes.length} ключей.`);
  if (!ok) return;
  anim.keyframes = [];
  State.selectedKeyframeId = null;
  invalidateUnion(anim);
  renderKeyframes();
  if (!State.playing) evaluateAt(State.currentTime);
  markDirty();
  commit();
  toast('Все ключи удалены');
}
function onPoseEdited(){
  markDirty();
  if (State.autoKey) upsertKeyframe(State.currentTime, chkOnlySel.checked);
}

function drawRuler(){
  const w = track.clientWidth;
  if (w <= 0) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  rulerCanvas.width  = Math.floor(w * dpr);
  rulerCanvas.height = Math.floor(RULER_H * dpr);
  rulerCanvas.style.width  = w + 'px';
  rulerCanvas.style.height = RULER_H + 'px';
  const ctx = rulerCanvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, RULER_H);

  const anim = currentAnimation();
  const dur = anim ? anim.duration : 5;
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60];
  let step = 60;
  for (const s of steps){
    if (w * s / dur >= 70){ step = s; break; }
  }
  const minor = step >= 1 ? step / 5 : step / 2;

  ctx.strokeStyle = '#2c3a55';
  ctx.beginPath();
  for (let i = 0; i * minor <= dur + 1e-6; i++){
    const t = i * minor;
    const isMajor = Math.abs(t / step - Math.round(t / step)) < 1e-6;
    if (isMajor) continue;
    const x = Math.round(t / dur * w) + 0.5;
    ctx.moveTo(x, RULER_H);
    ctx.lineTo(x, RULER_H - 6);
  }
  ctx.stroke();

  ctx.strokeStyle = '#3b4c6e';
  ctx.beginPath();
  for (let i = 0; i * step <= dur + 1e-6; i++){
    const x = Math.round(i * step / dur * w) + 0.5;
    ctx.moveTo(x, RULER_H);
    ctx.lineTo(x, RULER_H - 13);
  }
  ctx.stroke();

  ctx.fillStyle = '#8fa0bd';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  for (let i = 0; i * step <= dur + 1e-6; i++){
    const t = i * step;
    const x = t / dur * w;
    ctx.fillText(t.toFixed(step < 1 ? 1 : 0) + 'с', Math.min(x + 3, w - 26), 2);
  }
}
function renderKeyframes(){
  kfLayer.innerHTML = '';
  const anim = currentAnimation();
  kfCountEl.textContent = `Ключей: ${anim ? anim.keyframes.length : 0}`;
  if (!anim) return;
  for (const kf of anim.keyframes){
    const m = document.createElement('div');
    m.className = 'kf' + (kf.id === State.selectedKeyframeId ? ' sel' : '');
    m.style.left = (kf.time / anim.duration * 100) + '%';
    m.dataset.id = kf.id;
    m.title = `Ключ ${kf.time.toFixed(2)} с (двойной клик — удалить)`;
    kfLayer.appendChild(m);
  }
}
function updatePlayhead(){
  const anim = currentAnimation();
  const dur = anim ? anim.duration : 5;
  playheadEl.style.left = clamp(State.currentTime / dur * 100, 0, 100) + '%';
}
function updateTimeUI(){
  const anim = currentAnimation();
  const dur = anim ? anim.duration : 5;
  timeDisplay.textContent = `${State.currentTime.toFixed(2)} / ${dur.toFixed(2)}`;
}
function renderTimelineAll(){
  drawRuler();
  renderKeyframes();
  updatePlayhead();
  updateTimeUI();
}
function setTimeFromEvent(e){
  const rect = track.getBoundingClientRect();
  const frac = clamp((e.clientX - rect.left) / rect.width, 0, 1);
  const anim = currentAnimation();
  const dur = anim ? anim.duration : 5;
  State.currentTime = frac * dur;
  evaluateAt(State.currentTime);
  updateTimeUI();
  updatePlayhead();
  refreshAllSliders();
}

let scrubbing = false;
track.addEventListener('pointerdown', e => {
  if (e.target.closest('.kf')) return;
  scrubbing = true;
  scrubWasPlaying = State.playing;
  if (State.playing) pause();
  try { track.setPointerCapture(e.pointerId); } catch (err) {}
  setTimeFromEvent(e);
});
track.addEventListener('pointermove', e => { if (scrubbing) setTimeFromEvent(e); });
track.addEventListener('pointerup', () => {
  if (!scrubbing) return;
  scrubbing = false;
  if (scrubWasPlaying) play();
});
track.addEventListener('pointercancel', () => { scrubbing = false; });

kfLayer.addEventListener('pointerdown', e => {
  const m = e.target.closest('.kf');
  if (!m) return;
  e.stopPropagation();
  const anim = currentAnimation();
  const kf = anim?.keyframes.find(k => k.id === m.dataset.id);
  if (!kf) return;
  State.selectedKeyframeId = kf.id;
  State.currentTime = kf.time;
  if (!State.playing) evaluateAt(kf.time);
  updateTimeUI();
  updatePlayhead();
  renderKeyframes();
  refreshAllSliders();
});
kfLayer.addEventListener('dblclick', e => {
  const m = e.target.closest('.kf');
  if (m) deleteKeyframeById(m.dataset.id);
});

function updatePlayButton(){
  btnPlay.textContent = State.playing ? '⏸' : '▶';
  btnPlay.classList.toggle('on', State.playing);
}
function play(){
  const anim = currentAnimation();
  if (!anim) return;
  if (State.currentTime >= anim.duration - 1e-4) State.currentTime = 0;
  State.playing = true;
  gizmo.detach();
  updatePlayButton();
}
function pause(){
  State.playing = false;
  updatePlayButton();
  attachGizmo();
  refreshAllSliders();
}
function stopPlayback(){
  State.playing = false;
  State.currentTime = 0;
  evaluateAt(0);
  updatePlayButton();
  updateTimeUI();
  updatePlayhead();
  attachGizmo();
  refreshAllSliders();
}
function togglePlay(){ State.playing ? pause() : play(); }
function goToStart(){
  State.currentTime = 0;
  if (!State.playing) evaluateAt(0);
  updateTimeUI();
  updatePlayhead();
  refreshAllSliders();
}
function stepTime(delta){
  const anim = currentAnimation();
  const dur = anim ? anim.duration : 5;
  if (State.playing) pause();
  State.currentTime = clamp(State.currentTime + delta, 0, dur);
  evaluateAt(State.currentTime);
  updateTimeUI();
  updatePlayhead();
  refreshAllSliders();
}

function makeBoneRow(name, label, tech, isSpring){
  const row = document.createElement('button');
  row.className = 'bone-row' + (isSpring ? ' spring' : '');
  row.dataset.bone = name;
  row.innerHTML =
    `<span class="bone-dot"></span>` +
    `<span class="bone-name">${escapeHtml(label)}</span>` +
    `<span class="bone-tech">${escapeHtml(tech)}</span>`;
  return row;
}
function buildBonesUI(){
  const root = $('#bones-list');
  root.innerHTML = '';
  const bones = activeBones();
  if (!bones.size){
    root.innerHTML = '<div class="muted">Модель ещё не загружена…</div>';
    return;
  }
  for (const group of BONE_GROUPS){
    const items = group.bones.filter(n => bones.has(n));
    if (!items.length) continue;
    const g = document.createElement('div');
    g.className = 'bone-group';
    g.innerHTML =
      `<div class="bone-group-head"><span>${escapeHtml(group.name)}</span>` +
      `<span class="bone-count">${items.length}</span></div>`;
    const body = document.createElement('div');
    body.className = 'bone-group-body';
    for (const n of items){
      body.appendChild(makeBoneRow(n, BONE_LABELS[n] || n, n, false));
    }
    g.appendChild(body);
    root.appendChild(g);
    g.querySelector('.bone-group-head').addEventListener('click', () => g.classList.toggle('closed'));
  }
  const springs = [...bones.values()].filter(e => e.kind === 'spring');
  if (springs.length){
    const g = document.createElement('div');
    g.className = 'bone-group';
    g.innerHTML =
      `<div class="bone-group-head"><span>🍒 Пружины (физика)</span>` +
      `<span class="bone-count">${springs.length}</span></div>`;
    const body = document.createElement('div');
    body.className = 'bone-group-body';
    for (const e of springs){
      body.appendChild(makeBoneRow(e.name, e.label, 'spring', true));
    }
    g.appendChild(body);
    root.appendChild(g);
    g.querySelector('.bone-group-head').addEventListener('click', () => g.classList.toggle('closed'));
  }
  root.onclick = e => {
    const row = e.target.closest('.bone-row');
    if (row) selectBone(row.dataset.bone);
  };
}
function selectBone(name){
  const bones = activeBones();
  if (!bones.has(name)) return;
  State.selectedBone = name;
  document.querySelectorAll('.bone-row').forEach(r =>
    r.classList.toggle('active', r.dataset.bone === name));
  ctrlBoneName.textContent = bones.get(name).label;
  attachGizmo();
  refreshBoneSliders();
  if (IS_SMALL() && State.settings.autoOpenPanel){
    const panel = $('#panel-controls');
    const col = panel.closest('.panel-col');
    if (!col.classList.contains('open')){
      document.querySelectorAll('.panel-col').forEach(c => { if (c !== col) c.classList.remove('open'); });
      col.classList.add('open');
      col.dataset.focus = 'panel-controls';
      col.querySelectorAll('.panel').forEach(p => p.classList.toggle('collapsed', p.id !== 'panel-controls'));
      updatePanelButtons();
    }
  }
}
function deselectBone(){
  if (!State.selectedBone) return;
  State.selectedBone = null;
  gizmo.detach();
  ctrlBoneName.textContent = '—';
  document.querySelectorAll('.bone-row').forEach(r => r.classList.remove('active'));
  for (const axis of ['x', 'y', 'z']){
    setSlider(rotSliders[axis], 0);
    setSlider(posSliders[axis], 0);
  }
}

function createSliderRow(parent, opt){
  const row = document.createElement('div');
  row.className = 'slider-row';
  row.innerHTML =
    `<div class="slider-head"><span class="slider-label">${escapeHtml(opt.label)}</span>` +
    `<span class="slider-val"></span></div>`;
  const input = document.createElement('input');
  input.type = 'range';
  input.min = opt.min; input.max = opt.max; input.step = opt.step;
  input.value = opt.value ?? 0;
  row.appendChild(input);
  parent.appendChild(row);
  const disp = row.querySelector('.slider-val');
  const fmt = v => (+v).toFixed(opt.step < 1 ? 2 : 0) + (opt.unit || '');
  disp.textContent = fmt(input.value);
  input.addEventListener('input', () => {
    disp.textContent = fmt(input.value);
    opt.onInput(parseFloat(input.value));
  });
  input.addEventListener('change', () => { if (opt.onCommit) opt.onCommit(); });
  input.addEventListener('pointerdown', () => { sliderActive = true; });
  return { input, disp, fmt, min: opt.min, max: opt.max, _last: parseFloat(input.value) };
}
window.addEventListener('pointerup',     () => { sliderActive = false; });
window.addEventListener('pointercancel', () => { sliderActive = false; });

const rotSliders = {}, posSliders = {}, clothingFitSliders = {};
let yawSlider = null, fovSlider = null, gizmoSpeedSlider = null;

function buildSliders(){
  const rotRoot = $('#sliders-rot');
  const posRoot = $('#sliders-pos');
  for (const axis of ['x', 'y', 'z']){
    rotSliders[axis] = createSliderRow(rotRoot, {
      label: `Вращение ${axis.toUpperCase()}`,
      min: -180, max: 180, step: 1, unit: '°',
      onInput: v => onRotSlider(axis, v),
      onCommit: () => commit()
    });
    posSliders[axis] = createSliderRow(posRoot, {
      label: `Позиция ${axis.toUpperCase()}`,
      min: -1, max: 1, step: 0.01, unit: ' м',
      onInput: v => onPosSlider(axis, v),
      onCommit: () => commit()
    });
    clothingFitSliders[axis] = createSliderRow($('#clothing-fit-sliders'), {
      label: `Смещение ${axis.toUpperCase()}`,
      min: -0.5, max: 0.5, step: 0.01, unit: ' м',
      onInput: v => updateClothingFitFromSlider(axis, v)
    });
    clothingFitSliders[`rot${axis}`] = createSliderRow($('#clothing-fit-sliders'), {
      label: `Поворот ${axis.toUpperCase()}`,
      min: -180, max: 180, step: 1, unit: '°',
      onInput: v => updateClothingFitFromSlider(`rot${axis}`, v)
    });
  }
  clothingFitSliders.scale = createSliderRow($('#clothing-fit-sliders'), {
    label: 'Размер одежды', min: 0.5, max: 1.5, step: 0.01, unit: '×', value: 1,
    onInput: v => updateClothingFitFromSlider('scale', v)
  });
  yawSlider = createSliderRow($('#slider-yaw'), {
    label: 'Поворот персонажей', min: 0, max: 360, step: 1, unit: '°',
    value: State.settings.modelYaw,
    onInput: v => {
      State.settings.modelYaw = v;
      for (const c of State.characters) c.group.rotation.y = deg2rad(v);
      markDirty();
    }
  });
  fovSlider = createSliderRow($('#slider-fov'), {
    label: 'FOV камеры', min: 15, max: 90, step: 1, unit: '°',
    value: State.settings.fov,
    onInput: v => {
      State.settings.fov = v;
      camera.fov = v;
      camera.updateProjectionMatrix();
      markDirty();
    }
  });
  gizmoSpeedSlider = createSliderRow($('#set-speed-wrap'), {
    label: 'Скорость гизмо', min: 0.25, max: 3, step: 0.05, unit: '×',
    value: State.settings.gizmoSpeed,
    onInput: v => {
      State.settings.gizmoSpeed = v;
      applyGizmoSpeed();
      markDirty();
    }
  });
}
function onRotSlider(axis, vDeg){
  const name = State.selectedBone;
  if (!name) return;
  const s = rotSliders[axis];
  const last = (s._last === undefined || s._last === null) ? vDeg : s._last;
  const delta = vDeg - last;
  s._last = vDeg;
  if (Math.abs(delta) < 1e-6) return;
  const e = activeBones().get(name);
  if (!e) return;
  const ax = axis === 'x' ? _AX_X : (axis === 'y' ? _AX_Y : _AX_Z);
  _dq.setFromAxisAngle(ax, deg2rad(delta));
  if (e.kind === 'spring'){
    const base = e.springQuat ? e.springQuat : e.rawNode.quaternion.clone();
    base.multiply(_dq);
    base.normalize();
    e.springQuat = base;
    e.rawNode.quaternion.copy(base);
  } else {
    e.normNode.quaternion.multiply(_dq);
    e.normNode.quaternion.normalize();
  }
  onPoseEdited();
}
function onPosSlider(axis, v){
  const name = State.selectedBone;
  if (!name) return;
  const e = activeBones().get(name);
  if (!e) return;
  const o = { x: e.posOffset.x, y: e.posOffset.y, z: e.posOffset.z };
  o[axis] = v;
  writeEntryPos(e, o.x, o.y, o.z);
  onPoseEdited();
}
function setSlider(s, v){
  const val = clamp(v, s.min, s.max);
  s.input.value = val;
  s.disp.textContent = s.fmt(val);
  s._last = val;
}
function refreshBoneSliders(){
  const name = State.selectedBone;
  if (!name || !activeBones().has(name) || sliderActive) return;
  const e = activeBones().get(name);
  const eu = getBoneEuler(name);
  setSlider(rotSliders.x, eu.x);
  setSlider(rotSliders.y, eu.y);
  setSlider(rotSliders.z, eu.z);
  setSlider(posSliders.x, e.posOffset.x);
  setSlider(posSliders.y, e.posOffset.y);
  setSlider(posSliders.z, e.posOffset.z);
}
function refreshExpressionSliders(){
  if (sliderActive || !activeVrm()) return;
  const em = activeVrm().expressionManager;
  if (!em) return;
  for (const n of State.expressionNames){
    const s = State.exprSliders[n];
    if (s) setSlider(s, em.getValue(n) || 0);
  }
}
function refreshAllSliders(){
  refreshBoneSliders();
  refreshExpressionSliders();
}

function buildExpressionsUI(){
  const em = activeVrm()?.expressionManager;
  exprListEl.innerHTML = '';
  State.exprSliders = {};
  if (!em){
    exprListEl.innerHTML = '<div class="muted">У модели нет выражений</div>';
    return;
  }
  const names = [];
  for (const n of EXPRESSION_PRESETS){
    try { if (em.getExpression(n)) names.push(n); } catch (e) {}
  }
  for (const ex of (em.customExpressions || [])){
    const n = ex.expressionName ?? ex.name;
    if (n && !names.includes(n)) names.push(n);
  }
  State.expressionNames = names;
  if (!names.length){
    exprListEl.innerHTML = '<div class="muted">Выражения не найдены</div>';
    return;
  }
  for (const n of names){
    State.exprSliders[n] = createSliderRow(exprListEl, {
      label: EXPR_LABELS[n] || n,
      min: 0, max: 1, step: 0.01, unit: '',
      onInput: v => { setExpression(n, v); onPoseEdited(); },
      onCommit: () => commit()
    });
  }
}

function characterStorageKey(name, sourceKey = ''){
  const base = String(sourceKey || name || 'character')
    .split(/[\\/]/).pop().replace(/\.[^.]+$/, '').trim().toLowerCase()
    .replace(/[^\wа-яёА-ЯЁ-]+/g, '-') || 'character';
  let key = base;
  let suffix = 2;
  while (State.characters.some(character => character.storageKey === key)) key = `${base}-${suffix++}`;
  return key;
}
function hiddenLayersFor(character){
  if (!character) return new Set();
  const saved = State.settings.hiddenLayersByCharacter[character.storageKey];
  if (Array.isArray(saved)) return new Set(saved);
  // One-time migration for projects saved before layers were scoped per character.
  return new Set((State.settings.hiddenLayers || []).map(name =>
    String(name).startsWith('mesh:') ? name : `mesh:${name}`));
}
function setHiddenLayersFor(character, values){
  if (!character) return;
  State.settings.hiddenLayersByCharacter[character.storageKey] = [...new Set(values)];
  State.settings.hiddenLayers = [];
}
function getOutfitLayer(mesh){
  const clothingId = mesh.userData?.clothingId;
  if (clothingId){
    const item = State.clothingItems.find(entry => entry.id === clothingId);
    return { key: `clothing:${clothingId}`, label: item?.name || 'Одежда', clothingId };
  }
  const meshName = (mesh.name && mesh.name.trim()) || '';
  if (meshName) return { key: `mesh:${meshName}`, label: meshName };
  mesh.userData.outfitFallbackId ||= uid();
  return { key: `mesh:unnamed:${mesh.userData.outfitFallbackId}`, label: NO_MESH_NAME };
}
function buildOutfitUI(){
  const c = activeChar();
  const layers = new Map();
  if (c){
    c.group.traverse(object => {
      if (!object.isMesh) return;
      const layer = getOutfitLayer(object);
      const entry = layers.get(layer.key) || { ...layer, count: 0 };
      entry.count++;
      layers.set(layer.key, entry);
    });
  }
  State.outfitNames = [...layers.values()];
  outfitListEl.innerHTML = '';
  if (!State.outfitNames.length){
    outfitListEl.innerHTML = '<div class="muted">Меши не найдены</div>';
  } else {
    const hidden = hiddenLayersFor(c);
    for (const layer of State.outfitNames){
      const row = document.createElement('label');
      row.className = 'outfit-row';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !hidden.has(layer.key);
      cb.setAttribute('aria-label', `Показать слой: ${layer.label}`);
      cb.addEventListener('change', () => toggleLayer(layer.key, cb.checked));
      const span = document.createElement('span');
      span.className = 'outfit-name';
      span.textContent = layer.label;
      const count = document.createElement('span');
      count.className = 'outfit-count';
      count.textContent = String(layer.count);
      row.append(cb, span, count);
      outfitListEl.appendChild(row);
    }
  }
  renderClothingUI();
}
function toggleLayer(key, visible){
  const c = activeChar();
  if (!c) return;
  const hidden = hiddenLayersFor(c);
  if (visible) hidden.delete(key); else hidden.add(key);
  setHiddenLayersFor(c, hidden);
  applyOutfit();
  markDirty();
}
function applyOutfit(){
  for (const character of State.characters){
    const hidden = hiddenLayersFor(character);
    character.group.traverse(object => {
      if (object.isMesh) object.visible = !hidden.has(getOutfitLayer(object).key);
    });
  }
}
function setAllLayers(visible){
  const c = activeChar();
  if (!c) return;
  setHiddenLayersFor(c, visible ? [] : State.outfitNames.map(layer => layer.key));
  applyOutfit();
  buildOutfitUI();
  markDirty();
  toast(visible ? '👁 Все слои показаны' : '🚫 Все слои скрыты');
}
$('#btn-outfit-show-all').addEventListener('click', () => setAllLayers(true));
$('#btn-outfit-hide-all').addEventListener('click', () => setAllLayers(false));

function disposeObject(root){
  root.traverse(object => {
    if (object.geometry) object.geometry.dispose();
    if (!object.material) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials){
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    }
  });
}
function renderClothingUI(){
  const list = $('#clothing-list');
  const character = activeChar();
  const items = State.clothingItems.filter(item => item.charId === character?.id);
  list.innerHTML = '';
  if (!items.length){
    list.innerHTML = '<div class="muted small">Одежда ещё не добавлена.</div>';
    $('#btn-clothing-export-all').disabled = true;
  } else {
    $('#btn-clothing-export-all').disabled = false;
    for (const item of items){
      const row = document.createElement('div');
      row.className = 'clothing-item' + (item.id === State.selectedClothingId ? ' active' : '');
      row.dataset.id = item.id;
      const details = document.createElement('button');
      details.className = 'clothing-select';
      details.type = 'button';
      details.innerHTML = `<b>${escapeHtml(item.name)}</b><span>${item.retargeted ? `🦴 ${item.jointCount} костей` : 'Статический меш'}</span>`;
      details.addEventListener('click', () => selectClothing(item.id));
      const exportButton = document.createElement('button');
      exportButton.className = 'clothing-action';
      exportButton.type = 'button';
      exportButton.textContent = '⬇';
      exportButton.title = 'Экспортировать одежду в GLB';
      exportButton.setAttribute('aria-label', `Экспортировать ${item.name}`);
      exportButton.addEventListener('click', () => exportClothing(item.id));
      const deleteButton = document.createElement('button');
      deleteButton.className = 'clothing-action danger-text';
      deleteButton.type = 'button';
      deleteButton.textContent = '✕';
      deleteButton.title = 'Удалить одежду';
      deleteButton.setAttribute('aria-label', `Удалить ${item.name}`);
      deleteButton.addEventListener('click', () => deleteClothing(item.id));
      row.append(details, exportButton, deleteButton);
      list.appendChild(row);
    }
  }
  const selected = State.clothingItems.find(item => item.id === State.selectedClothingId && item.charId === character?.id);
  $('#clothing-fit-controls').classList.toggle('hidden', !selected);
  if (selected) refreshClothingFitSliders(selected);
}
function selectClothing(id){
  const item = State.clothingItems.find(entry => entry.id === id && entry.charId === activeChar()?.id);
  if (!item) return;
  State.selectedClothingId = item.id;
  renderClothingUI();
}
function applyClothingFit(item){
  const { basePosition, baseRotation, baseScale, fit } = item;
  item.root.position.set(
    basePosition.x + fit.offset[0],
    basePosition.y + fit.offset[1],
    basePosition.z + fit.offset[2]
  );
  item.root.rotation.set(
    baseRotation.x + deg2rad(fit.rotation[0]),
    baseRotation.y + deg2rad(fit.rotation[1]),
    baseRotation.z + deg2rad(fit.rotation[2])
  );
  item.root.scale.copy(baseScale).multiplyScalar(fit.scale);
  item.root.updateMatrixWorld(true);
}
function updateClothingFitFromSlider(property, value){
  const item = State.clothingItems.find(entry => entry.id === State.selectedClothingId);
  if (!item) return;
  if (property === 'scale') item.fit.scale = value;
  else if (property.startsWith('rot')) item.fit.rotation['xyz'.indexOf(property.at(-1))] = value;
  else item.fit.offset['xyz'.indexOf(property)] = value;
  applyClothingFit(item);
}
function refreshClothingFitSliders(item){
  if (!item || !clothingFitSliders.x) return;
  for (const axis of ['x', 'y', 'z']){
    setSlider(clothingFitSliders[axis], item.fit.offset['xyz'.indexOf(axis)]);
    setSlider(clothingFitSliders[`rot${axis}`], item.fit.rotation['xyz'.indexOf(axis)]);
  }
  setSlider(clothingFitSliders.scale, item.fit.scale);
}
function resetClothingFit(){
  const item = State.clothingItems.find(entry => entry.id === State.selectedClothingId);
  if (!item) return;
  item.fit = { offset: [0, 0, 0], rotation: [0, 0, 0], scale: 1 };
  applyClothingFit(item);
  refreshClothingFitSliders(item);
}
function deleteClothing(id){
  const index = State.clothingItems.findIndex(item => item.id === id);
  if (index < 0) return;
  const [item] = State.clothingItems.splice(index, 1);
  item.root.parent?.remove(item.root);
  if (State.selectedClothingId === id) State.selectedClothingId = null;
  disposeObject(item.root);
  buildOutfitUI();
  markDirty();
  toast(`Одежда «${item.name}» удалена`);
}
function mapTree(source, clone, target = new Map()){
  target.set(source, clone);
  source.children.forEach((child, index) => {
    if (clone.children[index]) mapTree(child, clone.children[index], target);
  });
  return target;
}
function resetExportCloneToRestPose(sourceCharacter, exportRoot, sourceToClone){
  exportRoot.position.set(0, 0, 0);
  exportRoot.rotation.set(0, 0, 0);
  exportRoot.updateMatrixWorld(true);
  for (const entry of sourceCharacter.bones.values()){
    const clonedBone = sourceToClone.get(entry.rawNode);
    if (!clonedBone) continue;
    clonedBone.position.copy(entry.initialRawPos);
    clonedBone.quaternion.copy(entry.initialRawQuat || entry.rawNode.quaternion);
    clonedBone.scale.copy(entry.initialRawScale || entry.rawNode.scale);
  }
  exportRoot.updateMatrixWorld(true);
  exportRoot.traverse(object => {
    if (!object.isSkinnedMesh || !object.skeleton) return;
    object.skeleton.calculateInverses();
    object.updateWorldMatrix(true, false);
    object.bind(object.skeleton, object.matrixWorld.clone());
  });
}
async function exportClothingItems(items, filename){
  const character = State.characters.find(entry => entry.id === items[0]?.charId);
  if (!character || !items.length) return;
  try {
    const exportRoot = cloneSkinned(character.group);
    const sourceToClone = mapTree(character.group, exportRoot);
    const included = new Set(items.map(item => item.id));
    resetExportCloneToRestPose(character, exportRoot, sourceToClone);
    exportRoot.traverse(object => {
      if (object.isMesh) object.visible = included.has(object.userData.clothingId);
    });
    exportRoot.updateMatrixWorld(true);
    const exporter = new GLTFExporter();
    const result = await new Promise((resolve, reject) => {
      exporter.parse(exportRoot, resolve, reject, { binary: true, onlyVisible: true });
    });
    const blob = new Blob([result], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast(`Экспортировано: ${filename}`);
  } catch (error) {
    console.error('Ошибка экспорта одежды:', error);
    toast(`Не удалось экспортировать одежду: ${error.message || error}`, true);
  }
}
function exportClothing(id){
  const item = State.clothingItems.find(entry => entry.id === id);
  if (!item) return;
  exportClothingItems([item], `${safeFileName(item.name)}.glb`);
}
function exportAllClothing(){
  const character = activeChar();
  const hidden = hiddenLayersFor(character);
  const items = State.clothingItems.filter(item =>
    item.charId === character?.id && !hidden.has(`clothing:${item.id}`));
  if (!items.length){ toast('Нет видимой одежды для экспорта', true); return; }
  exportClothingItems(items, 'vrm_outfit.glb');
}
async function addClothingFile(file){
  const character = activeChar();
  if (!character){ toast('Сначала загрузите VRM-персонажа', true); return; }
  const url = URL.createObjectURL(file);
  let root = null;
  try {
    const gltf = await gltfLoader.loadAsync(url);
    root = gltf.scene || gltf.scenes?.[0];
    if (!root) throw new Error('В файле нет сцены glTF');
    let meshCount = 0;
    root.traverse(object => { if (object.isMesh) meshCount++; });
    if (!meshCount) throw new Error('В файле не найдено мешей');

    const id = uid();
    const name = file.name.replace(/\.[^.]+$/, '') || 'Одежда';
    root.name = `Clothing_${name}`;
    character.group.add(root);
    root.traverse(object => {
      if (!object.isMesh) return;
      object.userData.clothingId = id;
      object.castShadow = State.settings.shadows;
      object.frustumCulled = false;
    });
    const mapping = retargetSkinnedMeshes(root, character, THREE);
    if (mapping.unmapped.length){
      character.group.remove(root);
      disposeObject(root);
      root = null;
      const preview = mapping.unmapped.slice(0, 5).join(', ');
      throw new Error(`Не удалось сопоставить кости: ${preview}${mapping.unmapped.length > 5 ? '…' : ''}. Используйте GLB со скелетом humanoid (VRM/Mixamo).`);
    }

    const item = {
      id, name, root, charId: character.id,
      retargeted: mapping.skinnedMeshCount > 0,
      jointCount: mapping.mappedJointCount,
      basePosition: root.position.clone(),
      baseRotation: root.rotation.clone(),
      baseScale: root.scale.clone(),
      fit: { offset: [0, 0, 0], rotation: [0, 0, 0], scale: 1 }
    };
    State.clothingItems.push(item);
    State.selectedClothingId = item.id;
    applyOutfit();
    buildOutfitUI();
    markDirty();
    toast(mapping.skinnedMeshCount
      ? `Одежда привязана к скелету (${mapping.mappedJointCount} связей)`
      : 'Одежда добавлена как статический меш');
  } catch (error){
    console.error('Ошибка импорта одежды:', error);
    toast(error.message || 'Не удалось загрузить одежду', true);
  } finally {
    URL.revokeObjectURL(url);
  }
}
$('#btn-clothing-add').addEventListener('click', () => $('#clothing-file-input').click());
$('#clothing-file-input').addEventListener('change', async () => {
  const files = [...$('#clothing-file-input').files];
  $('#clothing-file-input').value = '';
  for (const file of files) await addClothingFile(file);
});
$('#btn-clothing-export-all').addEventListener('click', exportAllClothing);
$('#btn-clothing-fit-reset').addEventListener('click', resetClothingFit);

function setupCharacter(vrm, name, sourceKey = ''){
  if (vrm.meta && vrm.meta.metaVersion === '0') VRMUtils.rotateVRM0(vrm);
  const group = new THREE.Group();
  group.name = 'Character_' + name;
  group.rotation.y = deg2rad(State.settings.modelYaw);
  group.add(vrm.scene);
  group.traverse(obj => {
    if (obj.isMesh){
      obj.castShadow = State.settings.shadows;
      obj.frustumCulled = false;
    }
  });
  const bones = buildBoneRegistryFor(vrm);
  const char = { id: uid(), name, storageKey: characterStorageKey(name, sourceKey), vrm, group, bones, markers: new Map() };
  State.characters.push(char);
  scene.add(group);
  buildMarkersFor(char);
  applyOutfit();
  return char;
}
function layoutCharacters(){
  const n = State.characters.length;
  State.characters.forEach((c, i) => {
    c.group.position.x = (i - (n - 1) / 2) * CHAR_GAP;
  });
}
function switchCharacter(id){
  const c = State.characters.find(x => x.id === id);
  if (!c || c.id === State.activeCharId) return;
  State.activeCharId = c.id;
  if (State.selectedClothingId && !State.clothingItems.some(item => item.id === State.selectedClothingId && item.charId === c.id)) State.selectedClothingId = null;
  buildBonesUI();
  buildExpressionsUI();
  buildOutfitUI();
  renderCharactersUI();
  if (State.selectedBone && !c.bones.has(State.selectedBone)){
    deselectBone();
  } else {
    attachGizmo();
  }
  refreshAllSliders();
  resetHistory();
  toast(`Активен: ${c.name}`);
}
async function deleteCharacter(id){
  const c = State.characters.find(x => x.id === id);
  if (!c) return;
  if (State.characters.length <= 1){
    toast('Нельзя удалить единственного персонажа', true);
    return;
  }
  const ok = await confirmBox('Удалить персонажа?', `«${c.name}» исчезнет из сцены вместе со своими предметами.`);
  if (!ok) return;
  State.props = State.props.filter(p => {
    if (p.charId === c.id){
      if (p.object.parent) p.object.parent.remove(p.object);
      disposeObject(p.object);
      return false;
    }
    return true;
  });
  State.clothingItems = State.clothingItems.filter(item => {
    if (item.charId === c.id){
      item.root.parent?.remove(item.root);
      disposeObject(item.root);
      return false;
    }
    return true;
  });
  if (State.selectedClothingId && !State.clothingItems.some(item => item.id === State.selectedClothingId)) State.selectedClothingId = null;
  renderPropsUI();
  renderClothingUI();
  removeMarkersFor(c);
  scene.remove(c.group);
  VRMUtils.deepDispose(c.group);
  State.characters.splice(State.characters.indexOf(c), 1);
  layoutCharacters();
  if (State.activeCharId === id){
    State.activeCharId = State.characters[0].id;
    buildBonesUI();
    buildExpressionsUI();
    buildOutfitUI();
    if (State.selectedBone && !State.characters[0].bones.has(State.selectedBone)){
      deselectBone();
    } else {
      attachGizmo();
    }
    refreshAllSliders();
  }
  renderCharactersUI();
  resetHistory();
  toast('Персонаж удалён');
}
function renderCharactersUI(){
  charListEl.innerHTML = '';
  for (const c of State.characters){
    const springs = [...c.bones.values()].filter(e => e.kind === 'spring').length;
    const row = document.createElement('div');
    row.className = 'char-item' + (c.id === State.activeCharId ? ' active' : '');
    row.innerHTML =
      `<div class="char-info">` +
        `<div class="char-name">${escapeHtml(c.name)}</div>` +
        `<div class="char-meta">костей: ${c.bones.size - springs} · пружин: ${springs}</div>` +
      `</div>` +
      `<div class="char-actions">` +
        `<button data-act="del" title="Удалить">🗑</button>` +
      `</div>`;
    row.addEventListener('click', e => {
      if (e.target.closest('[data-act="del"]')){
        e.stopPropagation();
        deleteCharacter(c.id);
        return;
      }
      switchCharacter(c.id);
    });
    charListEl.appendChild(row);
  }
}
function loadCharacterFile(url, fallbackName, opts = {}){
  return new Promise((resolve, reject) => {
    gltfLoader.load(url, gltf => {
      const vrm = gltf.userData.vrm;
      if (!vrm){
        if (!opts.silent) toast('Файл не похож на VRM: ' + fallbackName, true);
        reject(new Error('Не VRM'));
        return;
      }
      if (State.characters.length >= MAX_CHARS){
        toast(`Максимум ${MAX_CHARS} персонажей`, true);
        reject(new Error('Лимит'));
        return;
      }
      const char = setupCharacter(vrm, vrm.meta?.name || fallbackName, opts.sourceKey || fallbackName);
      layoutCharacters();
      renderCharactersUI();
      resolve(char);
    }, undefined, err => {
      if (!opts.silent) toast('Не удалось загрузить персонажа', true);
      reject(err);
    });
  });
}
async function tryAutoLoadExtras(){
  for (let i = 2; i <= MAX_CHARS; i++){
    const url = `${import.meta.env.BASE_URL}assets/${i}.vrm`;
    try {
      const response = await fetch(url, { method: 'HEAD' });
      if (response.ok) await loadCharacterFile(url, `Персонаж ${i}`, { silent: true, sourceKey: url });
    } catch (e) { /* дополнительный файл не обязателен */ }
  }
  if (State.characters.length > 1){
    layoutCharacters();
    renderCharactersUI();
    toast(`Персонажей в сцене: ${State.characters.length}`);
  }
}
$('#btn-char-add').addEventListener('click', () => charInput.click());
charInput.addEventListener('change', async () => {
  const files = [...charInput.files];
  charInput.value = '';
  for (const file of files){
    if (State.characters.length >= MAX_CHARS){
      toast(`Максимум ${MAX_CHARS} персонажей`, true);
      break;
    }
    const url = URL.createObjectURL(file);
    try {
      await loadCharacterFile(url, file.name.replace(/\.[^.]+$/, ''), { sourceKey: file.name });
    } catch (e) { /* сообщение уже показано */ }
    finally { URL.revokeObjectURL(url); }
  }
});

function attachProp(obj, name){
  const c = activeChar();
  if (!c) return;
  const boneName = (State.selectedBone && c.bones.has(State.selectedBone)) ? State.selectedBone : 'hips';
  const entry = c.bones.get(boneName);
  const target = entry ? entry.rawNode : c.group;
  obj.traverse(o => {
    if (o.isMesh){
      o.castShadow = State.settings.shadows;
      o.frustumCulled = false;
    }
  });
  obj.position.set(0, 0, 0);
  obj.rotation.set(0, 0, 0);
  target.add(obj);
  State.props.push({ id: uid(), name, object: obj, charId: c.id, boneName, scale: 1 });
  renderPropsUI();
  toast(`🎒 «${name}» прикреплён к «${entry ? entry.label : boneName}»`);
}
function reattachProp(propId){
  const p = State.props.find(x => x.id === propId);
  if (!p) return;
  const c = State.characters.find(x => x.id === p.charId);
  if (!c){ toast('Персонаж предмета не найден', true); return; }
  const boneName = (State.selectedBone && c.bones.has(State.selectedBone)) ? State.selectedBone : 'hips';
  if (c.id !== State.activeCharId){ toast('Сначала выберите персонажа, к которому привязан предмет', true); return; }
  const entry = c.bones.get(boneName);
  const target = entry ? entry.rawNode : c.group;
  if (p.object.parent) p.object.parent.remove(p.object);
  p.object.position.set(0, 0, 0);
  target.add(p.object);
  p.boneName = boneName;
  renderPropsUI();
  toast(`Предмет перепривязан к «${entry ? entry.label : boneName}»`);
}
function deleteProp(propId){
  const i = State.props.findIndex(x => x.id === propId);
  if (i === -1) return;
  const p = State.props[i];
  if (p.object.parent) p.object.parent.remove(p.object);
  disposeObject(p.object);
  State.props.splice(i, 1);
  renderPropsUI();
  toast('Предмет удалён');
}
function renderPropsUI(){
  propListEl.innerHTML = '';
  if (!State.props.length){
    propListEl.innerHTML = '<div class="muted">Предметов пока нет</div>';
    return;
  }
  for (const p of State.props){
    const c = State.characters.find(x => x.id === p.charId);
    const boneLabel = c && c.bones.has(p.boneName) ? c.bones.get(p.boneName).label : p.boneName;
    const row = document.createElement('div');
    row.className = 'prop-row';
    row.innerHTML =
      `<div class="prop-info">` +
        `<div class="char-name">${escapeHtml(p.name)}</div>` +
        `<div class="char-meta">${escapeHtml(c ? c.name : '?')} → ${escapeHtml(boneLabel)}</div>` +
      `</div>` +
      `<input type="range" class="prop-scale" min="0.05" max="3" step="0.05" value="${p.scale}" title="Размер">` +
      `<div class="char-actions">` +
        `<button data-act="re" title="Привязать к текущей выбранной кости">🔁</button>` +
        `<button data-act="del" title="Удалить">🗑</button>` +
      `</div>`;
    row.querySelector('.prop-scale').addEventListener('input', e => {
      const v = parseFloat(e.target.value) || 1;
      p.scale = v;
      p.object.scale.setScalar(v);
    });
    row.querySelector('[data-act="re"]').addEventListener('click', () => reattachProp(p.id));
    row.querySelector('[data-act="del"]').addEventListener('click', () => deleteProp(p.id));
    propListEl.appendChild(row);
  }
}
$('#btn-prop-add').addEventListener('click', () => propInput.click());
propInput.addEventListener('change', async () => {
  const files = [...propInput.files];
  propInput.value = '';
  for (const f of files){
    const url = URL.createObjectURL(f);
    try {
      const gltf = await gltfLoader.loadAsync(url);
      attachProp(gltf.scene, f.name.replace(/\.[^.]+$/, ''));
    } catch (e){
      toast('Не удалось загрузить предмет: ' + (e.message || e), true);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
});

const { examples: EXAMPLES, buildExampleAnimation } = createExampleCatalog({ THREE, uid, r4 });

function renderExamplesUI(){
  exampleListEl.innerHTML = '';
  EXAMPLES.forEach(ex => {
    const row = document.createElement('div');
    row.className = 'example-item';
    row.innerHTML =
      `<div class="example-info">` +
        `<div class="char-name">${escapeHtml(ex.name)}</div>` +
        `<div class="example-desc">${escapeHtml(ex.desc)} · ${ex.duration} с</div>` +
      `</div>` +
      `<div class="example-actions">` +
        `<button title="Добавить в анимации">➕</button>` +
      `</div>`;
    row.querySelector('button').addEventListener('click', e => {
      e.stopPropagation();
      const anim = buildExampleAnimation(ex);
      State.animations.push(anim);
      invalidateUnion(anim);
      selectAnimation(anim.id);
      markDirty();
      toast(`Пример добавлен: ${anim.name}. Нажмите ▶ — он уже подстроен под активного персонажа.`);
    });
    exampleListEl.appendChild(row);
  });
}

function createAnimation(name){
  const a = {
    id: uid(),
    name: name || `Анимация ${State.animations.length + 1}`,
    duration: 5,
    easing: 'linear',
    keyframes: []
  };
  State.animations.push(a);
  selectAnimation(a.id);
  markDirty();
  toast(`Создана анимация «${a.name}»`);
}
function selectAnimation(id){
  const anim = State.animations.find(a => a.id === id);
  if (!anim) return;
  State.playing = false;
  State.currentAnimId = anim.id;
  State.currentTime = 0;
  State.selectedKeyframeId = null;
  updatePlayButton();
  evaluateAt(0);
  inpDuration.value = anim.duration;
  selEasing.value = anim.easing;
  renderAnimList();
  renderTimelineAll();
  refreshAllSliders();
  markDirty();
  if (activeChar()) resetHistory();
}
function duplicateAnimation(id){
  const src = State.animations.find(a => a.id === id);
  if (!src) return;
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = uid();
  copy.name = src.name + ' (копия)';
  copy.keyframes.forEach(k => { k.id = uid(); });
  invalidateUnion(copy);
  State.animations.push(copy);
  selectAnimation(copy.id);
  markDirty();
  toast('Анимация продублирована');
}
async function deleteAnimation(id){
  const anim = State.animations.find(a => a.id === id);
  if (!anim) return;
  const ok = await confirmBox('Удалить анимацию?', `«${anim.name}» будет удалена безвозвратно.`);
  if (!ok) return;
  const i = State.animations.indexOf(anim);
  State.animations.splice(i, 1);
  if (!State.animations.length) createAnimation();
  else if (State.currentAnimId === id) selectAnimation(State.animations[0].id);
  else renderAnimList();
  markDirty();
  toast('Анимация удалена');
}
async function renameAnimation(id){
  const anim = State.animations.find(a => a.id === id);
  if (!anim) return;
  const name = await showModal({
    title: 'Переименовать анимацию',
    input: anim.name, okText: 'Сохранить'
  });
  if (name === false || !name) return;
  anim.name = name;
  renderAnimList();
  markDirty();
}
function renderAnimList(){
  animListEl.innerHTML = '';
  for (const a of State.animations){
    const li = document.createElement('li');
    li.className = 'anim-item' + (a.id === State.currentAnimId ? ' active' : '');
    li.dataset.id = a.id;
    li.innerHTML =
      `<div class="anim-info">` +
        `<div class="anim-name">${escapeHtml(a.name)}</div>` +
        `<div class="anim-meta">${a.duration.toFixed(1)} с · ключей: ${a.keyframes.length}</div>` +
      `</div>` +
      `<div class="anim-actions">` +
        `<button data-act="play"   title="Проиграть">▶</button>` +
        `<button data-act="rename" title="Переименовать">✎</button>` +
        `<button data-act="dup"    title="Дублировать">⧉</button>` +
        `<button data-act="export" title="Экспорт в файл">⬇</button>` +
        `<button data-act="del"    title="Удалить">🗑</button>` +
      `</div>`;
    animListEl.appendChild(li);
  }
}
animListEl.addEventListener('click', e => {
  const li = e.target.closest('.anim-item');
  if (!li) return;
  const id = li.dataset.id;
  const btn = e.target.closest('button[data-act]');
  if (!btn){ selectAnimation(id); return; }
  e.stopPropagation();
  switch (btn.dataset.act){
    case 'play':   selectAnimation(id); play(); break;
    case 'rename': renameAnimation(id); break;
    case 'dup':    duplicateAnimation(id); break;
    case 'export': exportAnimation(id); break;
    case 'del':    deleteAnimation(id); break;
  }
});

function downloadJson(fileName, data){
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function exportAnimation(id){
  const anim = State.animations.find(a => a.id === id);
  if (!anim) return;
  downloadJson(safeFileName(anim.name) + '.json', createAnimationExportDocument([anim]));
  toast(`Экспортировано: ${anim.name}`);
}
function exportAllAnimations(){
  if (!State.animations.length){ toast('Нечего экспортировать', true); return; }
  downloadJson('vrm_animations_all.json', createAnimationExportDocument(State.animations));
  toast('Экспортированы все анимации');
}
function importAnimationsData(data){
  const imported = normalizeImportedAnimations(data, {
    uid,
    minDuration: MIN_DUR,
    maxDuration: MAX_DUR
  });
  if (!imported.length){
    toast('Не удалось импортировать: неверный формат', true);
    return;
  }
  State.animations.push(...imported);
  toast(`Импортировано анимаций: ${imported.length}`);
  selectAnimation(imported.at(-1).id);
  markDirty();
}
importInput.addEventListener('change', async () => {
  const file = importInput.files[0];
  importInput.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    importAnimationsData(JSON.parse(text));
  } catch (e){
    toast('Ошибка чтения файла: ' + e.message, true);
  }
});

function togglePanelCollapsed(panel){
  panel.classList.toggle('collapsed');
  const button = panel.querySelector('.panel-toggle');
  if (button) button.setAttribute('aria-expanded', String(!panel.classList.contains('collapsed')));
  if (IS_SMALL() && !panel.classList.contains('collapsed')) panel.closest('.panel-col').dataset.focus = panel.id;
  updatePanelButtons();
  saveUIState();
}
document.querySelectorAll('.panel-head').forEach(head => {
  head.addEventListener('click', event => {
    if (event.target.closest('.panel-toggle')) return;
    togglePanelCollapsed(head.parentElement);
  });
});
document.querySelectorAll('.panel-toggle').forEach(button => {
  button.setAttribute('aria-expanded', String(!button.closest('.panel').classList.contains('collapsed')));
  button.addEventListener('click', event => {
    event.stopPropagation();
    togglePanelCollapsed(button.closest('.panel'));
  });
});
const quickMenu = $('#quick-menu');
const quickMenuButton = $('#btn-quick-menu');
function closeQuickMenu(){
  quickMenu.classList.add('hidden');
  quickMenuButton.setAttribute('aria-expanded', 'false');
}
quickMenuButton.addEventListener('click', event => {
  event.stopPropagation();
  const open = quickMenu.classList.toggle('hidden') === false;
  quickMenuButton.setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', event => {
  if (!quickMenu.classList.contains('hidden') && !event.target.closest('#quick-menu') && !event.target.closest('#btn-quick-menu')) closeQuickMenu();
});
function togglePanel(id){
  const panel = document.getElementById(id);
  if (!panel) return;
  const col = panel.closest('.panel-col');
  document.body.classList.remove('panels-hidden');
  if (IS_SMALL()){
    const isOpen = col.classList.contains('open') && col.dataset.focus === id && !panel.classList.contains('collapsed');
    document.querySelectorAll('.panel-col').forEach(column => column.classList.remove('open'));
    if (!isOpen){
      col.classList.add('open');
      col.dataset.focus = id;
      col.querySelectorAll('.panel').forEach(candidate => {
        candidate.classList.toggle('collapsed', candidate.id !== id);
        candidate.querySelector('.panel-toggle')?.setAttribute('aria-expanded', String(candidate.id === id));
      });
    }
  } else {
    panel.classList.toggle('hidden-panel');
  }
  updatePanelButtons();
  updateViewVisibilityButtons();
  saveUIState();
}
function showAllPanels(){
  document.body.classList.remove('panels-hidden');
  document.querySelectorAll('.panel').forEach(panel => {
    panel.classList.remove('hidden-panel', 'collapsed');
    panel.querySelector('.panel-toggle')?.setAttribute('aria-expanded', 'true');
  });
  if (IS_SMALL()){
    const column = $('#col-left');
    column.classList.add('open');
    column.dataset.focus = 'panel-bones';
  }
  updatePanelButtons();
  updateViewVisibilityButtons();
  saveUIState();
  toast('Все панели показаны');
}
function updatePanelButtons(){
  document.querySelectorAll('.pbtn[data-panel]').forEach(button => {
    const panel = document.getElementById(button.dataset.panel);
    if (!panel) return;
    const column = panel.closest('.panel-col');
    const on = !document.body.classList.contains('panels-hidden') && (IS_SMALL()
      ? column.classList.contains('open') && column.dataset.focus === panel.id
      : !panel.classList.contains('hidden-panel'));
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', String(on));
  });
}
function updateViewVisibilityButtons(){
  const panelsHidden = document.body.classList.contains('panels-hidden');
  const timelineHidden = document.body.classList.contains('timeline-hidden');
  $('#btn-panels-toggle').textContent = panelsHidden ? '🪟 Показать все панели' : '🪟 Скрыть все панели';
  $('#btn-panels-toggle').dataset.hidden = String(panelsHidden);
  $('#btn-timeline-toggle').textContent = timelineHidden ? '⏱ Показать таймлайн' : '⏱ Скрыть таймлайн';
  $('#btn-timeline-toggle').dataset.hidden = String(timelineHidden);
}
document.querySelectorAll('.pbtn[data-panel]').forEach(button =>
  button.addEventListener('click', () => { togglePanel(button.dataset.panel); closeQuickMenu(); }));
$('#btn-panels-toggle').addEventListener('click', () => {
  const hidden = document.body.classList.toggle('panels-hidden');
  if (hidden) document.querySelectorAll('.panel-col').forEach(column => column.classList.remove('open'));
  updatePanelButtons();
  updateViewVisibilityButtons();
  saveUIState();
  closeQuickMenu();
});
$('#btn-timeline-toggle').addEventListener('click', () => {
  document.body.classList.toggle('timeline-hidden');
  updateViewVisibilityButtons();
  saveUIState();
  closeQuickMenu();
});
canvas.addEventListener('pointerdown', () => {
  if (IS_SMALL()){
    let anyOpen = false;
    document.querySelectorAll('.panel-col').forEach(c => {
      if (c.classList.contains('open')) anyOpen = true;
      c.classList.remove('open');
    });
    if (anyOpen) updatePanelButtons();
  }
}, true);

$('#btn-reset-menu').addEventListener('click', e => {
  e.stopPropagation();
  closeQuickMenu();
  resetMenu.classList.toggle('hidden');
});
document.addEventListener('click', e => {
  if (!resetMenu.classList.contains('hidden') && !e.target.closest('#reset-menu')){
    resetMenu.classList.add('hidden');
  }
});
resetMenu.addEventListener('click', async e => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  resetMenu.classList.add('hidden');
  switch (btn.dataset.act){
    case 'panels':
      showAllPanels();
      break;
    case 'pose':
      resetBonesOnly();
      refreshBoneSliders();
      commit();
      toast('Поза сброшена в исходную');
      break;
    case 'expr':
      resetExpressionsOnly();
      refreshExpressionSliders();
      commit();
      toast('Выражения сброшены');
      break;
    case 'time':
      goToStart();
      toast('Таймлайн в начале');
      break;
    case 'keys':
      await clearAllKeyframes();
      break;
    case 'camera':
      resetCamera();
      toast('Камера сброшена');
      break;
    case 'model':
      State.settings.modelYaw = 0;
      for (const c of State.characters) c.group.rotation.y = 0;
      if (yawSlider) setSlider(yawSlider, 0);
      markDirty();
      toast('Поворот персонажей сброшен');
      break;
    case 'outfit':
      setAllLayers(true);
      break;
    case 'all': {
      const ok = await confirmBox(
        'Полный сброс приложения?',
        'Будут удалены ВСЕ анимации, ключи и настройки. Страница перезагрузится.'
      );
      if (!ok) return;
      try {
        localStorage.removeItem(STORE_KEY);
        localStorage.removeItem(UI_KEY);
      } catch (err) {}
      location.reload();
      break;
    }
  }
});

$('#btn-settings').addEventListener('click', () => {
  closeQuickMenu();
  settingsOverlay.classList.remove('hidden');
});
$('#btn-settings-close').addEventListener('click', () => {
  settingsOverlay.classList.add('hidden');
});
settingsOverlay.addEventListener('click', e => {
  if (e.target === settingsOverlay) settingsOverlay.classList.add('hidden');
});
setAutoOpen.addEventListener('change', () => {
  State.settings.autoOpenPanel = setAutoOpen.checked;
  markDirty();
});

$('#btn-help').addEventListener('click', () => {
  closeQuickMenu();
  showModal({ title: '❓ Как пользоваться', html: HELP_HTML, okText: 'Понятно' });
});

$('#btn-to-start').addEventListener('click', goToStart);
btnPlay.addEventListener('click', togglePlay);
$('#btn-stop').addEventListener('click', stopPlayback);
btnLoop.addEventListener('click', () => {
  State.loop = !State.loop;
  btnLoop.classList.toggle('on', State.loop);
  markDirty();
});
selSpeed.addEventListener('change', () => {
  State.speed = parseFloat(selSpeed.value) || 1;
  markDirty();
});
$('#btn-key').addEventListener('click', () => addKeyframe());
btnAutoKey.addEventListener('click', () => {
  State.autoKey = !State.autoKey;
  btnAutoKey.classList.toggle('on', State.autoKey);
  toast(State.autoKey ? '⏺ Автозапись ВКЛЮЧЕНА' : 'Автозапись выключена');
});
document.querySelectorAll('[data-mode]').forEach(b =>
  b.addEventListener('click', () => setGizmoMode(b.dataset.mode)));
$('#btn-gizmo-space').addEventListener('click', toggleGizmoSpace);

$('#btn-kf-add').addEventListener('click', () => addKeyframe());
$('#btn-kf-del').addEventListener('click', deleteSelectedKeyframe);
chkSnap.addEventListener('change', () => {
  State.settings.snap = chkSnap.checked;
  applyGizmoSnap();
  markDirty();
});
chkOnlySel.addEventListener('change', () => { State.settings.onlySelected = chkOnlySel.checked; markDirty(); });
inpDuration.addEventListener('change', () => {
  const anim = currentAnimation();
  if (!anim) return;
  const d = clamp(parseFloat(inpDuration.value) || 5, MIN_DUR, MAX_DUR);
  anim.duration = d;
  inpDuration.value = d;
  anim.keyframes.forEach(k => { k.time = Math.min(k.time, d); });
  State.currentTime = Math.min(State.currentTime, d);
  renderTimelineAll();
  markDirty();
});
selEasing.addEventListener('change', () => {
  const anim = currentAnimation();
  if (!anim) return;
  anim.easing = selEasing.value === 'smooth' ? 'smooth' : 'linear';
  markDirty();
});

$('#btn-bone-reset').addEventListener('click', () => {
  if (!State.selectedBone) return;
  const e = activeBones().get(State.selectedBone);
  resetEntry(e);
  refreshBoneSliders();
  onPoseEdited();
  commit();
  toast(`«${e.label}» сброшена` + (e.kind === 'spring' ? ' (физика включена)' : ''));
});
$('#btn-bone-mirror').addEventListener('click', () => {
  mirrorBone();
  commit();
});
$('#btn-bone-key').addEventListener('click', () => {
  if (!State.selectedBone) return;
  upsertKeyframe(snapTime(State.currentTime), true);
  commit();
  toast(`◆ Ключ для «${activeBones().get(State.selectedBone).label}»`);
});
$('#btn-reset-all-bones').addEventListener('click', () => {
  resetBonesOnly();
  refreshBoneSliders();
  commit();
  toast('Все кости и пружины сброшены (физика включена)');
});
$('#btn-reset-all-expr').addEventListener('click', () => {
  resetExpressionsOnly();
  refreshExpressionSliders();
  commit();
  toast('Все выражения сброшены');
});

$('#btn-anim-new').addEventListener('click', () => createAnimation());
$('#btn-anim-import').addEventListener('click', () => importInput.click());
$('#btn-anim-export-all').addEventListener('click', exportAllAnimations);

inpBg.addEventListener('input', () => {
  State.settings.bg = inpBg.value;
  scene.background.set(inpBg.value);
  markDirty();
});
chkGrid.addEventListener('change', () => {
  State.settings.grid = chkGrid.checked;
  grid.visible = chkGrid.checked;
  markDirty();
});
chkShadows.addEventListener('change', () => {
  State.settings.shadows = chkShadows.checked;
  applyShadows();
  markDirty();
});
$('#btn-cam-reset').addEventListener('click', () => {
  resetCamera();
  toast('Камера сброшена');
});
function applyShadows(){
  const on = State.settings.shadows;
  keyLight.castShadow = on;
  ground.visible = on;
  for (const c of State.characters){
    c.group.traverse(o => { if (o.isMesh) o.castShadow = on; });
  }
}
function resetCamera(){
  if (!State.cameraHome) return;
  camera.position.copy(State.cameraHome.pos);
  controls.target.copy(State.cameraHome.target);
  controls.update();
}
function saveCameraHome(){
  State.cameraHome = { pos: camera.position.clone(), target: controls.target.clone() };
}

$('#btn-shot').addEventListener('click', () => {
  closeQuickMenu();
  renderer.render(scene, camera);
  const dataURL = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataURL;
  a.download = `vrm_frame_${State.currentTime.toFixed(2)}.png`;
  a.click();
  toast('📷 Скриншот сохранён');
});
$('#btn-fullscreen').addEventListener('click', () => {
  closeQuickMenu();
  if (!document.fullscreenElement){
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.();
  }
});

document.addEventListener('keydown', e => {
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (!modalOverlay.classList.contains('hidden')) return;
  if (!settingsOverlay.classList.contains('hidden')){
    if (e.key === 'Escape') settingsOverlay.classList.add('hidden');
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ'){
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY'){
    e.preventDefault();
    redo();
    return;
  }
  switch (e.code){
    case 'Space':      e.preventDefault(); togglePlay(); break;
    case 'KeyK':       addKeyframe(); break;
    case 'KeyS':       stopPlayback(); break;
    case 'KeyL':       btnLoop.click(); break;
    case 'KeyA':       btnAutoKey.click(); break;
    case 'KeyW':       setGizmoMode('translate'); break;
    case 'KeyE':       setGizmoMode('rotate'); break;
    case 'KeyR':       setGizmoMode('scale'); break;
    case 'Escape':
      if (!quickMenu.classList.contains('hidden')) closeQuickMenu();
      else deselectBone();
      break;
    case 'Home':       goToStart(); break;
    case 'ArrowLeft':  e.preventDefault(); stepTime(e.shiftKey ? -0.5 : -1/30); break;
    case 'ArrowRight': e.preventDefault(); stepTime(e.shiftKey ?  0.5 :  1/30); break;
    case 'Delete':
    case 'Backspace':
      if (State.selectedKeyframeId){ e.preventDefault(); deleteSelectedKeyframe(); }
      break;
  }
});

const gltfLoader = new GLTFLoader();
gltfLoader.register(parser => new VRMLoaderPlugin(parser));

function fmtMB(bytes){ return (bytes / 1048576).toFixed(1); }
function onModelProgress(e){
  if (e.total && e.total > 0){
    const pct = Math.min(100, Math.round(e.loaded / e.total * 100));
    lsFill.style.width = pct + '%';
    lsBar.classList.remove('indeterminate');
    lsStatus.textContent = `Модель: ${fmtMB(e.loaded)} МБ из ${fmtMB(e.total)} МБ (${pct}%)`;
  } else {
    lsBar.classList.add('indeterminate');
    lsStatus.textContent = `Модель: загружено ${fmtMB(e.loaded)} МБ…`;
  }
}
function onModelError(err){
  console.error('Ошибка загрузки модели:', err);
  lsError.classList.remove('hidden');
  lsError.textContent = `Не удалось загрузить модель: ${err?.message || err || 'неизвестная ошибка'}. Выберите файл .vrm вручную.`;
  btnPickFile.classList.remove('hidden');
  lsBar.classList.remove('indeterminate');
  lsStatus.textContent = 'Нужен файл персонажа';
}
function fitCameraToModel(){
  const c = activeChar();
  if (!c) return;
  const box = new THREE.Box3().setFromObject(c.group);
  const size = box.getSize(new THREE.Vector3());
  const h = size.y || 1.5;
  controls.target.set(0, h * 0.52, 0);
  camera.position.set(0, h * 0.56, h * 1.7);
  camera.near = Math.max(0.01, h * 0.01);
  camera.far  = Math.max(50, h * 40);
  camera.updateProjectionMatrix();
}
function onModelLoaded(gltf, options = {}){
  const vrm = gltf.userData.vrm;
  if (!vrm){
    onModelError(new Error('Файл не похож на VRM'));
    return;
  }
  window.__bootLog('Регистрация костей, пружин и построение интерфейса…');
  const charName = vrm.meta?.name || options.fallbackName || 'Персонаж';
  const char = setupCharacter(vrm, charName, options.sourceKey || MODEL_URL);
  State.activeCharId = char.id;
  fitCameraToModel();
  saveCameraHome();

  buildBonesUI();
  buildExpressionsUI();
  buildOutfitUI();
  renderCharactersUI();
  renderExamplesUI();
  renderPropsUI();
  applySkeletonVisibility();

  selectBone('hips');
  setGizmoMode(State.settings.gizmoMode || 'rotate');
  gizmo.setSpace(State.settings.gizmoSpace || 'local');
  applyGizmoSnap();
  applyGizmoSpeed();

  evaluateAt(0);
  renderTimelineAll();
  refreshAllSliders();
  resetHistory();

  loadingScr.classList.add('done');
  setTimeout(() => loadingScr.classList.add('hidden'), 600);
  const springs = [...char.bones.values()].filter(e => e.kind === 'spring').length;
  toast(`Модель загружена: ${char.name} · костей: ${char.bones.size - springs} · пружин: ${springs}`);

  tryAutoLoadExtras().catch(() => {});
}
function loadModel(url, options = {}){
  loadingScr.classList.remove('done', 'hidden');
  lsError.classList.add('hidden');
  btnPickFile.classList.add('hidden');
  lsFill.style.width = '0%';
  window.__bootLog('Загрузка VRM-модели…');
  const releaseUrl = () => { if (options.revokeUrl) URL.revokeObjectURL(url); };
  gltfLoader.load(url, gltf => {
    try { onModelLoaded(gltf, options); }
    catch (error){ onModelError(error); }
    finally { releaseUrl(); }
  }, onModelProgress, error => {
    onModelError(error);
    releaseUrl();
  });
}
btnPickFile.addEventListener('click', () => pickInput.click());
pickInput.addEventListener('change', () => {
  const file = pickInput.files[0];
  pickInput.value = '';
  if (!file) return;
  loadModel(URL.createObjectURL(file), {
    revokeUrl: true,
    sourceKey: file.name,
    fallbackName: file.name.replace(/\.[^.]+$/, '')
  });
});

const clock = new THREE.Clock();
let fpsFrames = 0, fpsLast = performance.now();
let lowFpsMs = 0, qualityReduced = false;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);

  if (State.playing){
    const anim = currentAnimation();
    const dur = anim ? anim.duration : 5;
    let t = State.currentTime + dt * State.speed;
    if (t >= dur){
      if (State.loop){
        t = dur > 0 ? t % dur : 0;
      } else {
        t = dur;
        State.playing = false;
        updatePlayButton();
        attachGizmo();
      }
    }
    State.currentTime = t;
    evaluateAt(t);
    updateTimeUI();
    updatePlayhead();
    refreshAllSliders();
  }

  for (const c of State.characters) c.vrm.update(dt);
  reapplyOverrides();
  syncBoneMarkers();
  controls.update();
  renderer.render(scene, camera);

  fpsFrames++;
  const now = performance.now();
  if (now - fpsLast >= 500){
    const fps = Math.round(fpsFrames * 1000 / (now - fpsLast));
    fpsBadge.textContent = fps + ' FPS';
    fpsFrames = 0;
    fpsLast = now;
  }

  if (dt > 0 && !qualityReduced){
    if (1 / dt < 26) lowFpsMs += dt * 1000;
    else lowFpsMs = Math.max(0, lowFpsMs - dt * 500);
    if (lowFpsMs > 3000){
      qualityReduced = true;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.2));
      toast('⚙️ Разрешение снижено для плавности');
    }
  }
});

function onResize(){
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityReduced ? 1.2 : MAX_DPR));
  drawRuler();
  updatePlayhead();
  updatePanelButtons();
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 250));

function applySettingsToUI(){
  inpBg.value = State.settings.bg;
  scene.background.set(State.settings.bg);
  chkGrid.checked = State.settings.grid;
  grid.visible = State.settings.grid;
  chkShadows.checked = State.settings.shadows;
  chkSkeleton.checked = State.settings.skeletonVisible !== false;
  chkSnap.checked = State.settings.snap;
  chkOnlySel.checked = State.settings.onlySelected;
  setAutoOpen.checked = State.settings.autoOpenPanel !== false;
  btnLoop.classList.toggle('on', State.loop);
  selSpeed.value = String(State.speed);
  camera.fov = State.settings.fov;
  camera.updateProjectionMatrix();
  if (fovSlider) setSlider(fovSlider, State.settings.fov);
  if (gizmoSpeedSlider) setSlider(gizmoSpeedSlider, State.settings.gizmoSpeed ?? 1);
  document.querySelectorAll('[data-mode]').forEach(b =>
    b.classList.toggle('on', b.dataset.mode === (State.settings.gizmoMode || 'rotate')));
}
function ensureDefaultAnimation(){
  if (!State.animations.length){
    State.animations.push({
      id: uid(), name: 'Анимация 1', duration: 5, easing: 'linear', keyframes: []
    });
  }
  if (!State.animations.find(a => a.id === State.currentAnimId)){
    State.currentAnimId = State.animations[0].id;
  }
  const anim = currentAnimation();
  inpDuration.value = anim.duration;
  selEasing.value = anim.easing;
}

try {
  loadStored();
  buildSliders();
  applySettingsToUI();
  applyGizmoSpeed();
  ensureDefaultAnimation();
  renderAnimList();
  renderExamplesUI();
  renderPropsUI();
  loadUIState();
  updatePanelButtons();
  updateViewVisibilityButtons();
  updateUndoButtons();
  applyGizmoSnap();
  requestAnimationFrame(() => renderTimelineAll());

  window.__APP_READY = true;
  window.__bootLog('Интерфейс готов. Загружаем модель…');

  loadModel(MODEL_URL);
} catch (err) {
  console.error('Ошибка инициализации:', err);
  window.__showBootError(`Ошибка инициализации приложения: ${err?.message || err}`);
  throw err;
}
