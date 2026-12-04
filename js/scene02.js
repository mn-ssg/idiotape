// 02 거실 (14 – 28%)
// 검은 공간에 물체 다섯이 차례로 날아와 돌고 다가왔다가 멀어진다(카메라는 고정, 물체가 움직임).
// WHO 사진 세 겹 16% · SOUND 세 악기 19% · NAME 카세트 22% · RECORDS 음반 상자 25% · AWARD 상패 27% 에서 멈춤. 글은 왼쪽.
// RECORDS는 음반 여섯 장마다 붙는 자리가 있다(25 – 26%): 지금 음반이 상자 위로 올라오고 그 음반의 대표곡이 나온다.
import * as THREE from 'three';
import { glb } from './loaders.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { cue, clips } from './audio.js';

const FOV = 30;                                   // 물체를 보는 카메라 세로 시야각
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const TILT = 15;                                  // 마우스를 따라 물체가 기우는 최대 각도
const FILL = 0.6;                                 // 물체가 멈추면 큰 글자가 채워지는 시간(초)
const PAPER = 0xf2efe9;
// 음반 여섯 장 · 상자 앞에서부터: [재킷 노드 이름, 음반 줄(음반 · 종류 · 연도), 대표곡 제목, 곡 파일, 들려주는 길이(초)]. 곡 파일을 비운 음반은 곡 없이 넘어간다.
// 곡 파일은 assets/audio/에 이 이름으로 넣는다(하이라이트 30초로 잘라 둔 조각 · 전체 곡은 assets/audio/full/에 두고 저장소에는 올리지 않는다).
// 파일이 더 길어도 앞에서부터 이 길이만 나오고, 없으면 그 곡만 소리 없이 넘어간다.
const ALBUMS = [
  ['sleeve_0805', '0805 · EP · 2010', '0805', 'assets/audio/0805.mp3', 30],
  ['sleeve_11111101', '11111101 · 정규 1집 · 2011', 'MELODIE', 'assets/audio/melodie.mp3', 30],
  ['sleeve_TOURS', 'TOURS · 정규 2집 · 2014', 'AIRDROME', 'assets/audio/airdrome.mp3', 30],
  ['sleeve_RE', 'RE · EP · 2016', '단발머리', 'assets/audio/re.mp3', 30],
  ['sleeve_DYSTOPIAN', 'DYSTOPIAN · 정규 3집 · 2017', 'DYSTOPIAN', 'assets/audio/dystopian.mp3', 30],
  ['sleeve_SUBHUMAN', 'SUBHUMAN · 정규 4집 · 2026', 'TABOO (FEAT. SUMIN)', 'assets/audio/taboo.mp3', 30],
];
const FIRST = 25, STEP = 0.2;                     // 음반마다 붙는 자리: 25.0 · 25.2 · … · 26.0 %(js/scroll.js의 붙는 자리와 같다)
const LISTEN = [24.85, 26.3];                     // 곡이 나오는 구간: 상자가 멈출 무렵부터 AWARD로 떠나기 전까지
const SWAP = 0.6, LEAVE = 1;                      // 곡이 겹쳐 바뀌는 시간 · 칸을 떠날 때 줄어드는 시간(초)
const SETTLE = 0.25;                              // 이만큼 머문 음반의 곡만 튼다(빨리 넘길 때 곡이 한 장마다 튀어나오지 않게)
const RAISE = 0.19, RAISE_LAST = 0.1;             // 지금 음반이 상자 위로 올라오는 높이(모델 단위 · 재킷 한 변 ≈ 0.31) · 마지막 SUBHUMAN(LP가 더 빠져나옴)
const LOAD_AT = 16;                               // WHO 앞(16%)에 오면 곡 파일을 읽기 시작

// 자세 열쇠: [진행 %, 가로, 세로, 크기, 숙임°, 돌림°, 기울임°, 초점]
// 가로 · 세로는 화면 가운데에서 화면 높이의 절반을 1로 잰 자리, 크기는 물체의 큰 변이 화면 높이에서 차지하는 비율.
// 초점은 그 자리에 놓을 물체 부분(없으면 물체 가운데).
const WHO = [
  [13.95, 0.0, 0.0, 0.02, 0, 58, 0],             // V12의 빛이 꺼진 화면 가운데에서
  [15.0, 0.86, 0.04, 0.42, 3, 58, -3],           // 1 오른쪽 뒤 · 옆으로 58°: 겹 사이가 벌어져 보임
  [16.0, 0.74, 0.0, 0.66, 0, 0, 0],              // 2 정면 · 멈춤: 세 겹이 한 장으로
  [17.3, -2.3, -0.25, 2.6, 0, -38, 5],           // 3 왼쪽 앞으로 다가와 카메라 옆을 스침
];
const SOUND = [
  [16.8, 2.9, 0.9, 0.4, 34, -80, 0],
  [17.7, 1.5, 0.35, 0.55, 34, -60, 0],
  [19.0, 0.66, -0.04, 0.96, 34, -24, 0],         // 1 무리 전체 · 위에서 34° · 멈춤
  [19.8, 0.95, -0.1, 3.0, 40, 28, 0, 'synthA'],  // 2 신시사이저만 아주 가까이 · 건반 위를 낮게 스침
  [20.4, -0.55, -0.1, 3.0, 40, 28, 0, 'synthA'],
  [21.0, 0.25, 0.0, 3.4, 58, 0, 0, 'snare'],     // 3 드럼이 58° 기울며 다가옴: 드럼 면이 화면을 채움
  [21.6, -0.2, 0.6, 0.02, 80, 120, 0, 'snare'],  // 돌아서 멀어짐
];
const NAME = [
  [20.9, 2.8, 0.2, 0.3, 0, 78, 0],
  [21.4, 1.25, 0.1, 0.5, 0, 78, -4],             // 1 얇은 옆면 78°
  [22.0, 0.74, 0.0, 0.7, 5, -10, -4],            // 2 앞면 · 살짝 기울임 · 멈춤
  [23.2, 0.15, 0.1, 3.0, 0, 8, -3, 'window'],    // 3 릴 창 앞까지 다가감
  [23.9, -0.4, 0.5, 0.02, 0, 150, 0],            // 돌아서 멀어짐
];
const RECORDS = [
  [23.7, 0.7, -2.4, 0.6, 46, -30, 0],
  [24.4, 0.74, -0.1, 0.62, 46, -18, 0],          // 1 아래에서 올라옴 · 위에서 46° 내려다봄
  [25.0, 0.76, -0.2, 0.74, 38, -8, 0],           // 2 조금 가까이 · 멈춤 · 맨 앞 0805가 올라옴(올라온 재킷 · 연도 꼬리표가 화면 위로 잘리지 않을 만큼만 상자를 내려 둔다)
  [25.8, 0.76, -0.2, 0.74, 38, -8, 0],           // 다섯 장을 넘기는 동안 같은 구도
  [26.0, 0.62, -0.47, 0.68, 16, 6, 0],           // 3 덜 내려다보며 마지막 음반이 올라옴(빠져나온 LP까지 화면에 들어오게)
  [26.9, 1.3, -2.6, 0.5, 30, 60, 0],             // 아래로 내려감
];
const AWARD = [
  [26.2, 0.6, 2.0, 0.6, -24, 50, 0],
  [27.0, 0.66, 0.06, 0.72, -22, -12, 0],         // 1 위에서 내려옴 · 아래에서 올려다봄 · 멈춤
  [27.5, 0.5, 0.02, 0.76, -8, 68, 0],            // 2 옆으로 68° 돎: 두께가 보임
  [28.0, 0.3, 0.0, 0.9, 0, 0, 0],                // 3 정면으로 돌아오며 블록으로 부서짐
];

// 멈춤 자리와 글이 보이는 구간 [멈춤 %, 글 시작, 글 끝]
const STOPS = [[16, 15.5, 16.5], [19, 18.5, 19.4], [22, 21.6, 22.5], [25, 24.6, 26.35], [27, 26.75, 27.3]];

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rad = THREE.MathUtils.degToRad;

// 열쇠 사이를 부드럽게 잇는다(멈춤 없이 지나가는 곡선). 처음과 끝에서는 속도 0
function sample(keys, p, focus) {
  let i = 1;
  while (i < keys.length - 1 && p > keys[i][0]) i++;
  const a = keys[i - 1], b = keys[i], span = b[0] - a[0], t = clamp((p - a[0]) / span);
  const before = keys[i - 2], after = keys[i + 1];
  const out = [];
  for (let c = 1; c <= 6; c++) {
    const ma = before ? (b[c] - before[c]) / (b[0] - before[0]) * span : 0;
    const mb = after ? (after[c] - a[c]) / (after[0] - a[0]) * span : 0;
    const t2 = t * t, t3 = t2 * t;
    out.push((2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b[c] + (t3 - t2) * mb);
  }
  const e = t * t * (3 - 2 * t);
  out.push(new THREE.Vector3().lerpVectors(focus[a[7]] || ZERO, focus[b[7]] || ZERO, e));
  return out;
}
const ZERO = new THREE.Vector3();

export function createScene02(stage, textLight) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 80);
  const layer = stage.layer(scene, camera);
  // 유리 너머(카세트 창 · 상패 블록)는 레티나에서 절반 크기로 그린다. 4K에서 제 크기로 그리면 프레임이 떨어짐
  if (stage.renderer.getPixelRatio() >= 2) stage.renderer.transmissionResolutionScale = 0.5;

  // 빛: 둘레 빛(방 모양 환경) + 오른쪽 위 앞의 큰 빛 + 물체가 돌 때 옆면을 스치는 뒤쪽 빛
  const pmrem = new THREE.PMREMGenerator(stage.renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;
  const key = new THREE.DirectionalLight(0xfff4e6, 1.5);
  key.position.set(2.5, 3, 4);
  const rim = new THREE.DirectionalLight(0xdfe9ff, 1.8);
  rim.position.set(-3, 1.5, -3.5);
  scene.add(key, rim);

  // ── 물체 ──
  const loader = glb(stage.renderer);

  // ── 십자 표시를 잇는 선(edolus 위성 장면의 그물) ──
  // 물체마다 자기 그물이 있다. 십자 표시들이 물체 둘레에 붙어서 물체와 같이 움직이고 천천히 떠다니며, 가까운 것끼리 선이 이어지고 멀어지면 끊긴다.
  // 물체가 날아들면 그물도 아래에서 위로 훑듯 나타나며 펼쳐지고, 물체가 떠나면 같이 걷힌다.
  // 마우스가 지나가면 그 둘레 십자가 지나간 방향으로 밀렸다가 천천히 돌아온다.
  const COUNT = 22;              // 그물 하나의 십자 표시 수
  const SPREAD = 0.56;           // 멈춤 자리에서 그물이 화면에 차지하는 반지름(화면 높이 기준)
  const TIGHT = 0.55;            // 날아드는 동안은 이만큼 오므라져 있다가 멈추며 다 펼쳐짐
  const REACH = 0.85;            // 이 거리 안이면 선으로 이어짐(그물 반지름 = 1)
  const SOFT = 0.35;             // 이어지고 끊기는 부드러움: REACH × (1 ± SOFT) 사이에서 옅어짐
  const LINKS = 3;               // 십자 하나에서 나가는 선 수(가까운 것부터)
  const DRIFT = 0.1;             // 떠다니는 폭
  const SPEED = 0.5;             // 떠다니는 빠르기
  const SWEEP = 0.3;             // 나타나고 걷힐 때 훑는 경계의 부드러움
  const PUSH = 0.9;              // 마우스가 미는 세기
  const PUSH_RADIUS = 0.45;      // 마우스가 닿는 범위
  const WAKE = 0.9;              // 밀린 십자가 돌아오는 데 걸리는 시간(초)
  const LINE = 1, CROSS = 1.2;   // 선 · 십자 굵기(px)
  const paper = new THREE.Color(PAPER);
  const cursor = { x: 0, y: 0, dx: 0, dy: 0, seen: false };

  function web(seed) {
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const rest = [];                                                         // 제자리(물체 가운데 기준, 그물 반지름 = 1)
    for (let i = 0; i < COUNT; i++) {
      // 화면에서 보면 물체를 가리지 않게 둘레(반지름의 62 – 100%)에, 깊이는 물체 조금 앞에서 뒤쪽까지
      const t = (i + rnd() * 0.8) / COUNT * 6.283, r = 0.62 + 0.38 * rnd();
      rest.push([Math.cos(t) * r, Math.sin(t) * r, 0.15 - rnd() * 0.95, rnd() * 40, 0.02 + rnd() * 0.012]);   // x, y, z, 어긋남, 십자 크기(화면 높이 절반 기준)
    }
    const pairs = [], seen = new Set();
    rest.forEach((a, i) => {
      const near = rest.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), j]).filter(([d, j]) => j !== i && d < REACH * (1 + SOFT)).sort((x, y) => x[0] - y[0]);
      for (const [, j] of near.slice(0, LINKS)) { const k = i < j ? `${i}-${j}` : `${j}-${i}`; if (!seen.has(k)) { seen.add(k); pairs.push([i, j]); } }
    });

    // 선 하나 = 화면을 보는 가는 띠(네 점). 굵기를 px로 정할 수 있고 선마다 따로 옅어진다
    const SEGS = pairs.length + COUNT * 2;                                   // 잇는 선 + 십자(가로 · 세로)
    const buffer = (size) => new THREE.BufferAttribute(new Float32Array(SEGS * 4 * size), size).setUsage(THREE.DynamicDrawUsage);
    const geo = new THREE.BufferGeometry().setAttribute('position', buffer(3)).setAttribute('color', buffer(4));
    geo.setIndex(Array.from({ length: SEGS }, (_, k) => [k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3]).flat());
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false; mesh.visible = false;
    scene.add(mesh);
    const pos = geo.attributes.position, col = geo.attributes.color;
    const at = new Float32Array(COUNT * 3), lit = new Float32Array(COUNT), push = new Float32Array(COUNT * 2);
    let px = 0;                                                              // 거리 1에서 1px의 크기
    const segment = (k, ax, ay, az, bx, by, bz, width, alpha) => {
      if (az > -0.1 || bz > -0.1) alpha = 0;                                 // 카메라를 지나친 선은 안 그림
      let nx = -(by / -bz - ay / -az), ny = bx / -bz - ax / -az;             // 화면에서 선에 직각인 방향
      const len = Math.hypot(nx, ny) || 1, ha = width / 2 * px * -az / len, hb = width / 2 * px * -bz / len;
      pos.setXYZ(k * 4, ax + nx * ha, ay + ny * ha, az); pos.setXYZ(k * 4 + 1, ax - nx * ha, ay - ny * ha, az);
      pos.setXYZ(k * 4 + 2, bx + nx * hb, by + ny * hb, bz); pos.setXYZ(k * 4 + 3, bx - nx * hb, by - ny * hb, bz);
      for (let c = 0; c < 4; c++) col.setXYZW(k * 4 + c, paper.r, paper.g, paper.b, alpha);
    };

    // center: 물체 자리 · radius: 그물 반지름 · reveal: 나타난 정도 0 – 1(아래에서 위로 훑음) · open: 펼쳐진 정도 0 – 1
    return (dt, time, center, radius, reveal, open) => {
      mesh.visible = reveal > 0.001;
      if (!mesh.visible) return;
      const size = radius * (TIGHT + (1 - TIGHT) * open);
      const back = Math.exp(-dt / WAKE), reach = PUSH_RADIUS * size, edge = -SWEEP + (1 + SWEEP) * reveal;
      px = 2 * TAN / window.innerHeight;
      for (let i = 0; i < COUNT; i++) {
        const r = rest[i], t = time * SPEED + r[3], n = i * 3, m = i * 2;
        const x = center.x + (r[0] + DRIFT * (Math.sin(t * 0.9 + r[1] * 2.1) + 0.5 * Math.sin(t * 1.7 + r[2] * 3.7)) + push[m]) * size;
        const y = center.y + (r[1] + DRIFT * (Math.sin(t * 1.1 + r[2] * 1.9) + 0.5 * Math.sin(t * 1.3 + r[0] * 3.1)) + push[m + 1]) * size;
        const z = center.z + (r[2] + DRIFT * (Math.sin(t * 0.7 + r[0] * 2.3) + 0.5 * Math.sin(t * 1.9 + r[1] * 2.9))) * size;
        // 마우스가 움직인 만큼(그 십자 깊이에서의 거리) 둘레 십자를 민다
        const halfH = -z * TAN, halfW = halfH * camera.aspect, dx = x - mouse.tx * halfW, dy = y + mouse.ty * halfH;
        const hit = Math.exp(-(dx * dx + dy * dy) / (reach * reach));
        push[m] = (push[m] + cursor.dx * halfW / size * hit * PUSH) * back;
        push[m + 1] = (push[m + 1] - cursor.dy * halfH / size * hit * PUSH) * back;
        const far = Math.hypot(push[m], push[m + 1]);
        if (far > 0.5) { push[m] *= 0.5 / far; push[m + 1] *= 0.5 / far; }
        at[n] = x; at[n + 1] = y; at[n + 2] = z;
        lit[i] = 1 - smooth(edge, edge + SWEEP, r[1] * 0.5 + 0.5);            // 아래쪽 십자부터 켜짐(걷힐 때는 위부터)
      }
      pairs.forEach(([i, j], k) => {
        const a = i * 3, b = j * 3;
        const gap = Math.hypot(at[a] - at[b], at[a + 1] - at[b + 1], at[a + 2] - at[b + 2]) / size;
        segment(k, at[a], at[a + 1], at[a + 2], at[b], at[b + 1], at[b + 2], LINE, (1 - smooth(REACH * (1 - SOFT), REACH * (1 + SOFT), gap)) * Math.min(lit[i], lit[j]) * 0.45);
      });
      for (let i = 0; i < COUNT; i++) {
        const n = i * 3, k = pairs.length + i * 2, arm = rest[i][4] * -at[n + 2] * TAN, x = at[n], y = at[n + 1], z = at[n + 2];   // 십자 크기는 화면 기준
        const alpha = lit[i] * (0.72 + 0.16 * Math.sin(time * 3 + rest[i][3]));                                                  // 조금씩 반짝임
        segment(k, x - arm, y, z, x + arm, y, z, CROSS, alpha);
        segment(k + 1, x, y - arm, z, x, y + arm, z, CROSS, alpha);
      }
      pos.needsUpdate = col.needsUpdate = true;
    };
  }

  // 물체 하나: 가운데로 옮기고 큰 변을 1로 맞춘 뒤, 자세 열쇠를 따라 움직인다
  function actor(src, keys, stop, leave, setup, rest = stop) {
    const hold = new THREE.Group(), turn = new THREE.Group();   // hold: 자리 + 마우스 기울임 · turn: 자세
    hold.add(turn); hold.visible = false; scene.add(hold);
    const a = { hold, turn, keys, stop, rest, leave, focus: {}, ready: false, extra: null, web: web(stop * 7 + 3) };   // rest: 멈춤이 이어지는 끝 자리(대개 stop과 같다)
    a.spread = SPREAD / keys.find((k) => k[0] === stop)[3];              // 멈춤 자리에서 화면 반지름이 SPREAD가 되는 그물 크기
    loader.loadAsync(src).then(({ scene: root }) => {
      const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
      const k = 1 / Math.max(size.x, size.y);
      root.scale.setScalar(k);
      root.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-k);
      turn.add(root);
      turn.updateMatrixWorld(true);
      a.root = root;
      root.traverse((o) => {                                               // 유리: 비친 빛이 사진을 덮을 만큼 세지 않게
        if (o.isMesh && o.material.name === 'P_clear') o.material.specularIntensity = 0.3;
      });
      a.part = (name) => root.getObjectByName(name);
      a.center = (name) => new THREE.Box3().setFromObject(a.part(name)).getCenter(new THREE.Vector3());   // 부분의 가운데(맞춘 좌표)
      if (setup) a.extra = setup(a);
      // 처음 화면에 나올 때 멈칫하지 않게 그림을 미리 올려 둔다
      root.traverse((o) => {
        if (!o.isMesh) return;
        for (const v of Object.values(o.material)) if (v && v.isTexture) stage.renderer.initTexture(v);
      });
      a.ready = true;
    });
    return a;
  }

  const actors = [
    //                                멈춤  그물이 걷히는 구간(물체가 떠나기 시작 → 클로즈업 전)
    actor('assets/models/M1.glb', WHO, 16, [16.25, 16.75], who),
    actor('assets/models/M2.glb', SOUND, 19, [19.25, 19.7], sound),
    actor('assets/models/M3.glb', NAME, 22, [22.3, 22.75], name),
    actor('assets/models/M4.glb', RECORDS, 25, [26.25, 26.7], records, FIRST + 5 * STEP),
    actor('assets/models/M5.glb', AWARD, 27, [27.55, 27.9], award),
  ];

  // 화면에 뜨는 이름표: 물체의 한 점에서 선이 나와 글자로 이어진다(십자 표시)
  const pins = document.querySelector('#s02 .pins');
  const spot = new THREE.Vector3();
  function pin(text, dx, dy) {
    const el = document.createElement('div');
    el.className = 'pin';
    el.innerHTML = '<i class="mark"></i><i class="lead"></i><span></span>';
    const label = el.querySelector('span'), lead = el.querySelector('.lead');
    label.textContent = text;
    pins.append(el);
    return {
      set text(v) { if (label.textContent !== v) label.textContent = v; },
      // 물체 안의 점(world)을 화면 자리로 옮겨 붙인다
      place(world, show) {
        el.classList.toggle('show', show);
        if (!show) return;
        spot.copy(world).project(camera);
        const u = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
        const x = (spot.x + 1) / 2 * window.innerWidth, y = (1 - spot.y) / 2 * window.innerHeight;
        el.style.transform = `translate(${x}px, ${y}px)`;
        lead.style.width = `${Math.hypot(dx, dy) * u}px`;
        lead.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
        label.style.transform = `translate(${dx * u}px, ${dy * u}px) translate(${dx < 0 ? '-100%' : '0'}, -50%)`;
      },
    };
  }

  // ── 배경: 먼지 ──
  const backdrop = (() => {
    const g = new THREE.Group();
    scene.add(g);
    let seed = 11;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const dust = Array.from({ length: 260 }, () => [(rnd() * 2 - 1) * 9, (rnd() * 2 - 1) * 5, -3 - rnd() * 14, 0.02 + rnd() * 0.05]);
    const dustGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dust.flatMap(([x, y, z]) => [x, y, z]), 3));
    g.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: PAPER, size: 0.03, transparent: true, opacity: 0.4, depthWrite: false })));
    return (pct, dt) => {
      const pos = dustGeo.attributes.position;
      dust.forEach((d, i) => { d[1] += d[3] * dt; if (d[1] > 5) d[1] = -5; pos.setY(i, d[1]); });   // 먼지는 천천히 떠오름
      pos.needsUpdate = true;
      g.position.set(-mouse.x * 0.5, mouse.y * 0.3 + (pct - 21) * 0.12, 0);                         // 스크롤 · 마우스를 따라 조금 밀림
    };
  })();

  // ── 02-1 WHO: 사진 위 주사선 · 글리치(멈출 때 셔터 세 번에 맞춰 세 번, 그 뒤 가끔) ──
  function who(a) {
    const glitch = { value: 0 }, seed = { value: 0 };
    a.root.traverse((o) => {
      // 유리판 세 장은 화면을 크게 덮어서, 뒤를 굴절시켜 그리는 대신 옅게 비치는 판으로 그린다(레티나에서 60fps 유지)
      if (o.isMesh && o.material.name === 'P_clear') Object.assign(o.material, { transmission: 0, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.FrontSide });
      if (!o.isMesh || !o.material.name.startsWith('I_photo')) return;
      o.material.onBeforeCompile = (sh) => {
        sh.uniforms.uGlitch = glitch; sh.uniforms.uSeed = seed;
        sh.fragmentShader = 'uniform float uGlitch, uSeed;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
          vec2 gUv = vMapUv;
          float band = floor(gUv.y * 26.0);
          float pick = step(0.6, fract(sin(band * 91.7 + uSeed) * 43758.5));
          gUv.x += uGlitch * pick * (fract(sin(band * 12.9 + uSeed) * 4375.8) - 0.5) * 0.22;         // 띠 몇 줄이 옆으로 밀림
          vec4 sampledDiffuseColor = texture2D(map, gUv);
          diffuseColor *= sampledDiffuseColor;
          diffuseColor.rgb *= 0.9 + 0.1 * sin(vMapUv.y * 720.0);                                    // 주사선
        `);
      };
    });
    let next = 0, bursts = [], near = false;
    return (pct, dt, time) => {
      const at = Math.abs(pct - 16) < 0.25;
      if (at && !near) { bursts = [time, time + 0.18, time + 0.36]; next = time + 4 + Math.random() * 3; cue('shutter'); }
      near = at;
      if (at && time > next) { bursts = [time]; next = time + 4 + Math.random() * 3; }
      const on = bursts.some((t) => time >= t && time < t + 0.09);
      glitch.value = on ? 1 : 0;
      if (on) seed.value = Math.floor(time * 30);
    };
  }

  // ── 02-2 SOUND: 악기마다 이름표, 드럼 면에서 소리 파동 고리 ──
  function sound(a) {
    a.focus.synthA = a.center('synthA'); a.focus.snare = a.center('snare');
    const tags = [['synthA', 'DGURU  ·  SYNTH', -200, 150], ['synthB', 'ZEZE  ·  SYNTH', -190, -80], ['snare', 'DR  ·  DRUMS', 80, -150]]
      .map(([part, text, dx, dy]) => ({ node: a.part(part), at: a.center(part), pin: pin(text, dx, dy) }));
    for (const t of tags) t.node.worldToLocal(t.at);                       // 악기에 붙은 점

    // 드럼 면: 드럼 통의 윗면 가운데와 반지름(드럼 좌표)
    // 통의 아래쪽 절반으로 축을 잡고(위에는 스틱이 얹혀 있음), 높이는 면에 찍힌 로고로 잡는다
    const snare = a.part('snare'), box = new THREE.Box3(), low = new THREE.Box3(), v = new THREE.Vector3();
    let top = null;
    snare.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox);
      if (o.material.name.startsWith('P_logo')) top = o.geometry.boundingBox.max.y;
    });
    const half = (box.min.y + box.max.y) / 2;
    snare.traverse((o) => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) if (v.fromBufferAttribute(pos, i).y < half) low.expandByPoint(v);
    });
    const mid = low.getCenter(new THREE.Vector3()), radius = (low.max.x - low.min.x) / 2;
    const ringGeo = new THREE.RingGeometry(0.985, 1, 96).rotateX(-Math.PI / 2);
    const rings = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: PAPER, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(mid.x, top ?? box.max.y, mid.z);
      snare.add(m);
      return m;
    });
    const world = new THREE.Vector3();
    let beat = false;
    return (pct, dt, time) => {
      const show = Math.abs(pct - 19) < 0.35;
      for (const t of tags) t.pin.place(world.copy(t.at).applyMatrix4(t.node.matrixWorld), show);
      const wave = smooth(20.6, 20.95, pct) * (1 - smooth(21.15, 21.4, pct));   // 드럼이 다가왔을 때만
      rings.forEach((r, i) => {
        const t = (time * 0.55 + i / 3) % 1;                                    // 면에서 밖으로 퍼지며 옅어짐
        r.scale.setScalar(radius * (0.15 + t * 1.5));
        r.material.opacity = wave * (1 - t) * 0.8;
        r.visible = wave > 0;
      });
      if (show && !beat) cue('chord');
      beat = show;
    };
  }

  // ── 02-3 NAME: 릴이 돌고, 릴 창까지 다가가면 테이프가 풀려 나와 카세트 앞을 가로지른다 ──
  function name(a) {
    a.focus.window = a.center('reelA_L').lerp(a.center('reelA_R'), 0.5);
    const reels = ['reelA_L', 'reelA_R', 'reelB_L', 'reelB_R'].map((n) => a.part(n));
    // 풀려 나오는 테이프(코드): 카세트 아래에서 나와 앞을 가로지르는 띠
    const path = new THREE.CatmullRomCurve3([[0.02, -0.3, 0.02], [0.2, -0.42, 0.1], [0.46, -0.3, 0.2], [0.4, -0.05, 0.26], [0.05, 0.02, 0.24], [-0.4, -0.12, 0.2], [-0.9, -0.34, 0.14], [-1.5, -0.6, 0.1]]
      .map((v) => new THREE.Vector3(...v)));
    const N = 160, W = 0.026, verts = [], index = [];
    for (let i = 0; i <= N; i++) {
      const c = path.getPoint(i / N), t = path.getTangent(i / N);
      const side = new THREE.Vector3(0, 1, 0.35 * Math.sin(i / N * 9)).cross(t).cross(t).normalize().multiplyScalar(W / 2);   // 띠가 조금씩 꼬임
      verts.push(c.x + side.x, c.y + side.y, c.z + side.z, c.x - side.x, c.y - side.y, c.z - side.z);
      if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const tapeGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    tapeGeo.setIndex(index); tapeGeo.computeVertexNormals();
    const tape = new THREE.Mesh(tapeGeo, new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.28, metalness: 0.5, side: THREE.DoubleSide }));
    a.turn.add(tape);
    let near = false;
    return (pct, dt) => {
      const close = smooth(22.5, 23.2, pct);
      const speed = (0.6 + close * 7) * dt;                                // 다가갈수록 빨리 돎
      reels.forEach((r, i) => r.rotateZ(i < 2 ? speed : -speed));
      const out = smooth(22.6, 23.3, pct) * (1 - smooth(23.35, 23.65, pct));   // 떠날 때는 다시 감겨 들어감
      tape.visible = out > 0;
      tapeGeo.setDrawRange(0, Math.floor(out * N) * 6);
      const at = Math.abs(pct - 22) < 0.25;
      if (at && !near) cue('cassette');
      near = at;
    };
  }

  // ── 02-4 RECORDS: 지금 음반이 상자 위로 올라와 재킷이 다 보이고, 넘기면 내려가며 앞으로 넘어가 상자 앞판에 기댄다. 마지막 SUBHUMAN은 올라오며 LP가 빠져나온다 ──
  // 자료 줄 자리의 NOW 줄에는 지금 음반의 대표곡 · 음반 줄이 나오고, 곡이 흐른 만큼 가는 선이 찬다(곡은 아래 listen()이 튼다).
  const music = clips(ALBUMS.map(([, , , file, seconds]) => (file ? [file, seconds] : null)));
  const albumAt = (pct) => Math.min(Math.max(Math.round((pct - FIRST) / STEP), 0), 5);   // 그 자리에서 올라와 있는 음반
  let held = -1, heldFor = 0, playing = -1;                                // 머무는 음반 · 머문 시간 · 곡을 튼 음반(-1 = 없음)
  function listen(album, dt) {
    heldFor = album === held ? heldFor + dt : 0;
    held = album;
    if (held === playing) return;
    if (held < 0) { music.stop(LEAVE); playing = -1; return; }             // 칸을 떠남: 1초 동안 줄어듦
    if (heldFor < SETTLE) return;
    if (!ALBUMS[held][3]) { music.stop(SWAP); playing = held; return; }    // 곡 파일을 비운 음반: 곡 없이 넘어감
    if (music.play(held, SWAP)) playing = held;                            // 0.6초 겹쳐 바뀜(아직 못 읽은 곡은 읽히는 대로)
  }

  function records(a) {
    a.root.updateMatrixWorld(true);
    const hinge = (node) => {                                              // 아래 모서리를 축으로 넘어가게 감쌈
      const box = new THREE.Box3().setFromObject(node), c = box.getCenter(new THREE.Vector3());
      const pivot = new THREE.Group();
      node.parent.add(pivot);
      pivot.position.copy(node.parent.worldToLocal(new THREE.Vector3(c.x, box.min.y, c.z)));
      pivot.updateMatrixWorld(true);
      pivot.attach(node);
      return pivot;
    };
    const last = a.part('sleeve_SUBHUMAN'), lp = a.part('LP');
    const pull = new THREE.Vector3(0, 1, 0).applyQuaternion(last.quaternion);   // 재킷이 꽂힌 면을 따라 위로(뒤로 5° 기대 있다) → 옆 재킷에 닿지 않고 뽑혀 올라온다
    const flips = ALBUMS.slice(0, 5).map(([n]) => hinge(a.part(n)));
    const homes = flips.map((f) => f.position.clone()), lastAt = last.position.clone();
    // LP는 재킷 안에 다 들어가 있다가(반지름 0.15, 재킷 바닥에서 조금 띄움) 재킷 면을 따라 위로만 빠져나온다
    const lpSpin = lp.quaternion.clone(), spin = new THREE.Quaternion(), axis = new THREE.Vector3(0, 1, 0);
    const lpX = 0, lpY = 0.156, lpZ = lp.position.z;
    // LP 홈을 스치는 빛
    const glint = new THREE.PointLight(0xffffff, 0, 1.2, 2);
    last.add(glint);
    const now = document.querySelector('#s02 .now'), songEl = now.querySelector('.song b'), albumEl = now.querySelector('.album'), bar = now.querySelector('.bar i');
    let count = 0, near = false, shown = -1;
    const ko = (text) => text.replace(/[가-힣]+/g, '<i>$&</i>');   // 한글은 조금 키워 영문 · 숫자와 크기를 맞춘다(css .now i)
    return (pct, dt, time) => {
      let done = 0;
      flips.forEach((f, i) => {
        const at = FIRST + i * STEP;
        const rise = i ? smooth(at - 0.1, at - 0.02, pct) : smooth(24.72, 24.98, pct);   // 맨 앞 0805는 상자가 멈추며 올라옴
        const down = smooth(at + 0.02, at + 0.1, pct), over = smooth(at + 0.03, at + 0.13, pct);   // 다음 장으로 넘기면 내려가며 앞으로 넘어감
        f.position.copy(homes[i]).addScaledVector(pull, RAISE * rise * (1 - down));
        f.rotation.x = over * rad(17 - i * 0.5);                           // 뒤로 5° 기대 있다가 앞으로 12° 넘어가 상자 앞판에 기댐(더 넘기면 앞판을 뚫음)
        if (over > 0.5) done = i + 1;
      });
      const at = FIRST + 5 * STEP;
      const up = smooth(at - 0.1, at - 0.02, pct);
      last.position.copy(lastAt).addScaledVector(pull, up * RAISE_LAST);
      lp.position.set(lpX, lpY + up * 0.19, lpZ);
      lp.quaternion.copy(lpSpin).multiply(spin.setFromAxisAngle(axis, up * 1.2));   // 판이 제 축으로 돎(재킷 면과 나란히)
      glint.position.set(-0.25 + up * 0.5, 0.42, 0.2);
      glint.intensity = Math.sin(up * Math.PI) * 0.05;                     // 가까이 있는 빛이라 약하게(세면 하얀 덩어리로 보임)
      if (done !== count) { if (done > count) cue('flip'); count = done; }
      // NOW 줄: 지금 올라와 있는 음반
      const album = albumAt(pct);
      if (album !== shown) { shown = album; songEl.innerHTML = ko(ALBUMS[album][2] || '—'); albumEl.innerHTML = ko(ALBUMS[album][1]); }
      bar.style.transform = `scaleX(${playing === album && ALBUMS[album][3] ? music.progress : 0})`;
      const stop = Math.abs(pct - 25) < 0.25;
      if (stop && !near) cue('needle');
      near = stop;
    };
  }

  // ── 02-5 AWARD: 위에서 내려오는 빛줄기, 정면으로 돌아오며 블록으로 부서져 앞으로 흩어진다 ──
  function award(a) {
    let seed = 5;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const blocks = [], text = [];
    a.part('slab').traverse((o) => {
      if (o.name.startsWith('blk_')) {
        const turnAt = rnd() * 6.283, far = 0.25 + rnd() * 0.5;
        blocks.push({ o, home: o.position.clone(), fly: new THREE.Vector3(Math.cos(turnAt) * far, Math.sin(turnAt) * far + 0.08, 0.4 + rnd() * 1.3),
          spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(9), late: rnd() * 0.45 });
      }
      if (o.isMesh && o.material.name === 'P_crystal') { o.material.envMap = scene.environment; o.material.envMapIntensity = 0.12; }   // 유리 블록에 비친 둘레 빛을 줄임(안 줄이면 정면에서 하얗게 날아감)
    });
    a.part('slab_text').traverse((o) => { if (o.isMesh) { o.material.transparent = true; text.push(o.material); } });

    // 빛줄기: 위에서 부채꼴로 내려오는 빛 판(더하기)
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d'), down = g.createLinearGradient(0, 0, 0, 256), across = g.createLinearGradient(0, 0, 64, 0);
    down.addColorStop(0, '#fff'); down.addColorStop(1, '#000');
    g.fillStyle = down; g.fillRect(0, 0, 64, 256);
    across.addColorStop(0, '#000'); across.addColorStop(0.5, 'rgba(0,0,0,0)'); across.addColorStop(1, '#000');
    g.fillStyle = across; g.fillRect(0, 0, 64, 256);
    const rayMap = new THREE.CanvasTexture(c);
    const rays = [-26, -13, -3, 8, 19, 30].map((deg, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16 + (i % 3) * 0.09, 2.6).translate(0, -1.3, 0),
        new THREE.MeshBasicMaterial({ map: rayMap, color: 0xdff3ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set(0.1, 1.5, -0.25);
      m.rotation.z = rad(deg);
      a.hold.add(m);
      return m;
    });
    let near = false, broken = false;
    return (pct, dt, time) => {
      const u = clamp((pct - 27.55) / 0.45);
      for (const b of blocks) {
        const e = clamp((u - b.late * 0.5) / (1 - b.late * 0.5)), e2 = e * e;
        b.o.position.copy(b.home).addScaledVector(b.fly, e2 * 0.4);
        b.o.rotation.set(b.spin.x * e, b.spin.y * e, b.spin.z * e);
      }
      for (const m of text) m.opacity = 1 - smooth(0.05, 0.45, u);
      const lit = smooth(26.6, 27, pct);
      rays.forEach((r, i) => { r.material.opacity = lit * (0.1 + 0.04 * Math.sin(time * 0.7 + i * 1.7)); });
      const at = Math.abs(pct - 27) < 0.2;
      if (at && !near) cue('award');
      near = at;
      if (u > 0.15 && !broken) cue('shatter');
      broken = u > 0.15;
    };
  }

  // ── 글 ──
  // NAME 큰 글자는 글자마다 흩어져 있다가 모인다(두 겹이 같은 자리로)
  for (const layer of document.querySelectorAll('#s02 .scatter span')) {
    let n = 0;
    for (const node of [...layer.childNodes]) {
      if (node.nodeType !== 3) continue;
      node.replaceWith(...[...node.textContent].map((ch) => {
        if (ch === ' ') return ' ';
        const el = document.createElement('i'), r = (k) => Math.sin(++n * 12.9898 * k) * 43758.5453 % 1;
        el.className = 'ch'; el.textContent = ch;
        el.style.cssText = `--dx:${(r(1) * 2.4).toFixed(2)}em;--dy:${(r(2) * 1.8).toFixed(2)}em;--rot:${(r(3) * 70).toFixed(0)}deg;--d:${(Math.abs(r(4)) * 0.25).toFixed(2)}s`;
        return el;
      }));
    }
  }
  const panels = [...document.querySelectorAll('#s02 .panel')].map((el, i) => ({ el, title: el.querySelector('.title'), lit: 0, stop: STOPS[i] }));

  // ── 마우스: 물체가 최대 15° 기울어짐(천천히 따라감) ──
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => { mouse.tx = e.clientX / window.innerWidth * 2 - 1; mouse.ty = e.clientY / window.innerHeight * 2 - 1; });
  document.documentElement.addEventListener('pointerleave', () => { mouse.tx = mouse.ty = 0; });

  const screen = new THREE.Vector3();
  let last = 0;
  function update(p, dt, time) {
    const on = stage.blank;                        // 01의 빛이 다 꺼진 뒤부터, 03의 문이 화면을 이어받기 전까지
    layer.on = on;
    if (on) textLight.steady = true;               // 02에는 창 불빛 떨림이 없다
    const pct = Math.min(p * 100, 28);             // 28%를 넘으면 부서진 상패 그대로 검게 꺼진다(js/scene03.js)
    for (const pan of panels) {
      const [at, from, to] = pan.stop;
      pan.el.classList.toggle('show', on && pct > from && pct < to);
      const lit = on && pct > from + 0.2 && pct < to - 0.15;
      pan.el.classList.toggle('lit-on', lit);
      pan.lit = clamp(pan.lit + (lit ? dt : -dt) / FILL);
    }
    document.querySelector('#s02').classList.toggle('on', on);
    if (pct >= LOAD_AT) music.load();
    listen(on && pct > LISTEN[0] && pct < LISTEN[1] ? albumAt(pct) : -1, dt);
    if (!on) return;

    const follow = 1 - Math.pow(1 - 0.06, dt * 60);
    mouse.x += (mouse.tx - mouse.x) * follow;
    mouse.y += (mouse.ty - mouse.y) * follow;
    const squeeze = Math.min(camera.aspect / (16 / 9), 1);   // 좁은 화면에서는 가운데로 모음
    backdrop(pct, dt);
    actors.forEach((a) => {                                  // 물체가 날아들 때 짧은 바람 소리
      const coming = pct > a.stop - 1.1 && pct < a.stop - 0.3;
      if (coming && !a.coming && pct > last) cue('whoosh');
      a.coming = coming;
    });
    last = pct;

    actors.forEach((a, i) => {
      a.hold.visible = a.ready && pct >= a.keys[0][0] && pct <= a.keys[a.keys.length - 1][0];
      if (!a.hold.visible) return;
      const [x, y, s, rx, ry, rz, f] = sample(a.keys, pct, a.focus);
      const d = 1 / (s * 2 * TAN);
      const still = 1 - smooth(0.15, 0.8, Math.max(a.stop - pct, pct - a.rest, 0));   // 멈춤 자리에서는 천천히 돌며 떠 있음(RECORDS는 음반을 넘기는 내내)
      a.turn.rotation.set(rad(rx), rad(ry + still * 9 * Math.sin(time * 0.5 + i)), rad(rz));
      a.turn.position.copy(f).applyEuler(a.turn.rotation).negate();        // 초점이 hold 자리에 오게
      a.hold.position.set(x * squeeze * d * TAN, (y + still * 0.012 * Math.sin(time * 0.8 + i * 2)) * d * TAN, -d);
      a.hold.rotation.set(rad(mouse.y * TILT), rad(mouse.x * TILT), 0);
      a.hold.updateMatrixWorld(true);
      if (a.extra) a.extra(pct, dt, time);

      // 장면 빛 = 물체. 멈추면 물체 쪽 끝부터 큰 글자가 채워진다
      const pan = panels[i];
      if (pan.lit > 0) {
        screen.copy(a.hold.position).project(camera);
        const sx = (screen.x + 1) / 2 * window.innerWidth, sy = (1 - screen.y) / 2 * window.innerHeight;
        const box = pan.title.getBoundingClientRect();
        const far = Math.hypot(sx - box.left, Math.max(Math.abs(sy - box.top), Math.abs(sy - box.bottom)));
        textLight.scene.x = sx; textLight.scene.y = sy;
        textLight.scene.r = pan.lit * far * 2.1;
      }
    });
    if (!panels.some((pan) => pan.lit > 0)) textLight.scene.r = 0;

    // 그물: 물체가 날아드는 동안 나타나며 펼쳐지고, 떠나기 시작하면 걷힌다(스크롤을 그대로 따름)
    cursor.dx = cursor.seen ? mouse.tx - cursor.x : 0; cursor.dy = cursor.seen ? mouse.ty - cursor.y : 0;
    cursor.x = mouse.tx; cursor.y = mouse.ty; cursor.seen = true;
    for (const a of actors) {
      const from = a.keys[0][0];
      const reveal = a.hold.visible ? smooth(from + (a.stop - from) * 0.15, a.stop - 0.3, pct) * (1 - smooth(a.leave[0], a.leave[1], pct)) : 0;
      a.web(dt, time, a.hold.position, a.spread, reveal, smooth(a.stop - 0.9, a.stop - 0.05, pct));
    }
  }

  return { update };
}
