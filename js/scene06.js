// 06 게임 (64 – 76%) · 실시간 3D는 손으로 고르는 게임 케이스(M7) 셋과 카트리지(M8)뿐. 방 · TV · 게임기는 영상, TV 시작 화면은 코드로 그린 판
// 05 애니메이션이 끝나면 스크롤 없이 알아서 간다(05와 같은 방식: 사람이 스크롤하면 멈추고 그 자리의 장면을 보여 주며, 1초 손을 떼면 다시 간다):
// 64 – 66% 전환 영상 V06a(2초): 애니메이션 끝 장면이 흰 화면(V06a 첫 장)으로 섞이고, 빛 화면에서 물러나 빛 화면이 접혀 꺼지며 TV 정면에 선다
// → 66 – 70% TV 정면(V06b 반복 4초): 케이스 하나가 오른쪽에서 흘러 들어와 화면 가운데에 서고 방은 흐려진다. 제목 INSERT A CHIP도 가운데 위(11-29: 앞뒤 표지는 보이지 않게, 지금 표지만)
// → 70%에서 멈춤(67.4%부터는 알아서 감). 손을 옆으로 쓸면 다음 표지, 손바닥을 편 채 손목을 돌리면 케이스가 같이 돌아 뒷면이 보이고, 검지를 표지에 1초 대면 고른다.
//   (마우스: 표지를 끌어 넘기기 · ‹ › · 표지 누르기 · FLIP) 고르지 않고 더 스크롤하면 그냥 넘어간다(멈춘 뒤에는 막지 않음).
//   손동작은 일부러 한 것만 받는다: 손이 잡히고 잠깐 지난 뒤부터, 쓸기는 빠르고 크게. 뒤집기는 편 손바닥을 잠깐 보이면 잡히고(그 손의 정면값을 그때 잰다) 손이 도는 만큼 따라 돈다.
//   손이 안 보이거나 3초 동안 동작이 없으면 안내 손(홀로그램 손)이 표지 앞에서 쓸기 → 뒤집기 → 검지 순서로 시범을 보인다.
// → 고르면: (뒷면이면 앞면으로 돌아온 뒤) 뚜껑이 열리고 카트리지가 나와, 스크롤 없이 70 → 76%로 간다.
//   70 – 74% 전환 영상 V06c(2초): 카메라가 카트리지를 따라 게임기 슬롯 앞으로 갔다가 고개를 들어 TV 화면으로. 카트리지는 3D로 영상 위에 겹쳐 슬롯에 꽂힌다(1.1초)
//   74 – 75.2% TV 시작 화면의 로딩 막대가 참 → 75.2 – 76% 화면 판이 커져 화면을 채움 → 76% 게임(games/<이름>/ · 중간고사 PULSE 게임 그대로)이 열리고 스크롤이 잠긴다
// → EXIT GAME을 누르면 게임이 닫히고, 왔던 길을 거꾸로 간다(11-29): TV 시작 화면이 꺼지고 칩이 슬롯에서 빠져나와(V06c 거꾸로 · 1.8초)
//   케이스로 날아가 받침에 들어가고 뚜껑이 닫힌다. 그러고 나면 표지를 고르던 자리(70%)에서 다시 고를 수 있다.
// 카메라 · 슬롯 · TV 화면 · 카트리지 길 · 빛은 재료 assets/data/DT_V06.json 그대로(표지 자리만 화면 가운데로 옮김).
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { glb } from './loaders.js';
import { cue, roomTone } from './audio.js';

const LOAD_AT = 0.4;               // 04 카세트 앞(40%)에 오면 이 장면의 재료를 읽기 시작
const IN = 0.64;                   // 05 애니메이션 끝. 여기부터 배경은 06
const BACK = [0.64, 0.66];         // 전환 영상 V06a(60장)
const HANDOFF = 0.0016;            // 애니메이션 끝 장면 → V06a 첫 장(흰 화면)으로 섞이는 구간(영상 5장 길이. V06a는 여섯째 장까지 흰 화면)
const RISE = [0.664, 0.696];       // 케이스가 흘러 들어오고 방이 흐려지는 구간
const STOP = [0.674, 0.70];        // 67.4%까지 스크롤하면 70%로 알아서 가서 멈춤
const TEXT = [0.672, 0.7035];      // INSERT A CHIP이 떠 있는 구간
const SLOT = [0.70, 0.74];         // 전환 영상 V06c(60장)
const LOAD = [0.74, 0.752];        // 로딩 막대가 차는 구간
const GROW = [0.752, 0.7595];      // 화면 판이 커져 화면을 채우는 구간
const END = 0.7595;                // 게임(76%부터는 07)
const SPEED = [[0.66, 0.01], [0.70, 0.025], [0.74, 0.02], [0.752, 0.0075], [0.7595, 0.0094]];   // 알아서 갈 때 [여기까지, 초당 진행]: V06a 2초 · 케이스 1.6초 · V06c 2초 · 로딩 1.6초 · 커짐 0.8초
const WAIT = 1;                    // 사람이 스크롤을 멈춘 뒤 다시 알아서 가기까지(초)
const FRAMES = 60;                 // V06a · V06c 장 수
const FOV = 45, VIDEO_ASPECT = 16 / 9;
const HEAD = [0.5, 0.086];         // 제목 자리(영상 기준 0 – 1): 가운데 위
const SPOT = [0.5, 0.487];         // 표지 가운데 자리(영상 기준 0 – 1)
const FAR = 0.58;                  // 카메라에서 표지까지(m). 표지 높이가 화면 높이의 절반쯤
const YAW = 6;                     // 표지를 살짝 튼 각도(도): 옆면이 조금 보이게
const STEP = 0.62;                 // 넘길 때 표지가 옆으로 비켜나는 거리(m). 비켜난 표지는 녹아 사라진다
const BLUR = 1.5;                  // 표지를 고르는 동안 방이 흐려지는 정도
const DWELL = 1;                   // 검지를 표지에 이만큼 대고 있으면 고름(초)
const SNAP = [25, 155];            // 케이스 각도가 이 안이면 앞면, 넘으면 뒷면에 붙음(도)
const KEEP = 3;                    // 뒤집다가 손을 놓쳐도 이 시간 안에 다시 잡히면 이어서 뒤집는다(초)
const STILL = 0.12;                // 손목이 이 안(화면 폭 기준)에 머물러야 뒤집기로 본다
// 손동작이 얼마나 쉽게 먹는가(11-29: 너무 예민해서 의도하지 않은 움직임에도 휙휙 넘어가고 돌아감 → 일부러 한 동작만 받게 높임). 덜 예민하게 = 값을 키운다
const READY = 0.4;                 // 손이 잡히고 이만큼 지난 뒤부터 손동작을 받는다(초). 손을 화면에 들이는 움직임은 세지 않음
const SWIPE = 0.3;                 // 쓸어 넘기기: 손바닥이 0.35초 안에 화면 폭의 이만큼 넘게 옆으로 가야 함
const SWIPE_REST = 1.1;            // 한 번 넘긴 뒤 다음 손동작까지 쉬는 시간(초)
const SWIPE_BACK = 1.8;            // 넘긴 뒤 반대 방향 쓸기를 세지 않는 시간(초): 손을 되돌리는 움직임
const HOLD = 0.35;                 // 뒤집기 준비: 편 손바닥을 이만큼 보이고 있으면 케이스가 손을 따라 돌기 시작(초)
const CALM = 0.15;                 // 뒤집기는 손이 제자리에 있을 때 잡는다: 손 빠르기가 이보다 느림(화면 폭 / 초). 잡힌 뒤에도 손이 이보다 조금만 빠르게 옆으로 가면 따라 돌지 않는다
const FACING = 0.3;                // 손바닥이 카메라 쪽을 이만큼은 보고 있어야 잡는다(1 = 시험한 손바닥 사진의 정면값). 낮을수록 기울거나 작은 손도 잡힘
const OVER = 0.8;                  // 뒤집힌 면(손등)은 잡은 면의 이만큼만 보여도 다 뒤집힌 것으로 친다
const LID = -118;                  // 뚜껑이 열린 각도(도)
const CASE = [0.131, 0.14, 0.0146];   // 케이스 크기(m)
const OPEN = 0.55, OUT = 0.5;      // 뚜껑이 열리는 시간 · 카트리지가 나오는 시간(초)
const RETURN = 1.8;                // 게임을 닫은 뒤 칩이 슬롯에서 케이스로 돌아오는 시간(V06c를 거꾸로 돌리는 시간 · 초)
const RETURN_WAIT = 0.7;           // 게임 화면이 걷히는 동안 TV 앞에서 기다리는 시간(초). 걷힌 뒤에 물러나기 시작한다
// 게임 셋: 재료 이름(id) · 폴더 · 이름 · 곡 · 색(중간고사 PULSE 그대로)
const GAMES = [
  { id: 'ln', slug: 'loop-night', name: 'LOOP NIGHT', track: 'TRACK 01 / TOO OLD TO DIE YOUNG', color: '#19d3c5', rgb: '25, 211, 197' },
  { id: 'nc', slug: 'never-city', name: 'NEVER CITY', track: 'TRACK 02 / FUTURE THAT NEVER COMES', color: '#ff4fd8', rgb: '255, 79, 216' },
  { id: 'lwr', slug: 'live-wire-racer', name: 'LIVE WIRE RACER', track: 'TRACK 03 / RIGHT ANSWER TO THE WRONG QUESTION', color: '#ffc21a', rgb: '255, 194, 26' },
];
// 효과음: 전환 영상의 장면에 맞춤 [장, 이름]
const CUES_A = [[15, 'screenOff'], [40, 'deckOn']];                 // V06a: 빛 화면이 접혀 꺼짐 · 게임기 불이 들어옴
const CUES_C = [[1, 'chipFly'], [30, 'chipIn'], [34, 'tvOn']];      // V06c(고른 게임이 있을 때만): 카트리지가 날아감 · 꽂힘 · TV가 켜짐
const CUES_BACK = [[36, 'screenOff'], [31, 'chipOut'], [26, 'chipFly']];   // 거꾸로(게임을 닫은 뒤): TV가 꺼짐 · 칩이 슬롯에서 빠짐 · 케이스로 날아감

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const toward = (v, to, step) => (v < to ? Math.min(v + step, to) : Math.max(v - step, to));
const follow = (f, dt) => 1 - Math.pow(1 - f, dt * 60);
const rad = THREE.MathUtils.degToRad;
const mod = (v, n) => ((v % n) + n) % n;

// room: 03 – 05와 주고받는 것(js/scene03.js). 받는 것: room.desk · room.film(05 애니메이션 영상). 넣는 것: room.hands(손을 다시 받음) · room.mirror(거울 창) · room.white(05에서 넘겨받아 0으로)
export function createScene06(stage, textLight, scroll, hand, hud, room) {
  // 이 장면의 재료(영상 · 모델 · 빛 지도)는 04 카세트 앞에 오면 읽기 시작한다(처음부터 다 받으면 앞 장면이 늦게 뜸). begin()을 부르면 go가 풀려 읽는다
  let begin = null;
  const go = new Promise((ok) => { begin = ok; });
  const v06a = stage.video('assets/video/V06a.mp4', { lazy: true });                 // 빛 화면에서 물러나기(스크롤로 돌림)
  const v06b = stage.video('assets/video/V06b.mp4', { loop: true, lazy: true });     // TV 정면 · 반복 4초
  const v06c = stage.video('assets/video/V06c.mp4', { lazy: true });                 // 슬롯 → TV 화면(스크롤로 돌림)
  const box = document.querySelector('#s06'), head = box.querySelector('.head'), title = box.querySelector('.title'), sub = box.querySelector('.sub');
  const nameEl = box.querySelector('.name'), nameNo = nameEl.querySelector('b'), nameText = nameEl.querySelector('span');
  const prevBtn = box.querySelector('.prev'), nextBtn = box.querySelector('.next'), flipBtn = box.querySelector('.flip'), skipBtn = box.querySelector('.skip');
  const gameBox = document.querySelector('#game'), frame = gameBox.querySelector('iframe'), exitBtn = gameBox.querySelector('.exit');
  const brake = scroll.brake(STOP[0], STOP[1]);

  let data = null;
  go.then(() => fetch('assets/data/DT_V06.json')).then((r) => r.json()).then((d) => { data = d; build(); });

  // ── 실시간 3D: 케이스 셋 · 카트리지 · 게임기 앞면 가림 판 · TV 화면 판 ──
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, VIDEO_ASPECT, 0.02, 20);
  const layer = stage.layer(scene, camera);
  let env = false;
  go.then(() => new HDRLoader().loadAsync('assets/img/M7_room.hdr')).then((map) => {   // 가운데 표지 자리에서 본 방
    map.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = new THREE.PMREMGenerator(stage.renderer).fromEquirectangular(map).texture;
    map.dispose();
    env = true;
  });
  const sun = new THREE.DirectionalLight(0xffffff, 3);                   // 방 빛 지도만으로는 표지가 어두워서 케이스 · 카트리지에 닿는 빛 하나를 더함(재료 값)
  scene.add(sun, sun.target);

  const cases = [];                                                      // { root, lid, skins } · GAMES와 같은 순서
  let chip = null, labels = [], plate = null, ready3d = false;
  const spot = new THREE.Vector3(), right = new THREE.Vector3(), upward = new THREE.Vector3(), toward0 = new THREE.Vector3();   // 표지 자리(화면 가운데) · 카메라가 본 오른쪽 · 위 · 카메라 쪽
    const prep = (root, skins) => root.traverse((o) => {
    if (!o.isMesh) return;
    o.material.transparent = true;                                       // 나중에 녹여 없앨 수 있게 처음부터 켜 둔다(중간에 바꾸면 멈칫함)
    if (skins) skins.push(o.material);
    for (const v of Object.values(o.material)) if (v && v.isTexture) stage.renderer.initTexture(v);
  });
  go.then(() => glb(stage.renderer).loadAsync('assets/models/M7.glb')).then(({ scene: root }) => {
    for (const g of GAMES) {
      const c = root.getObjectByName(`case_${g.id}`), skins = [];
      prep(c, skins);
      cases.push({ root: c, lid: c.getObjectByName(`lid_${g.id}`), skins, alpha: 1 });
    }
    for (const c of cases) scene.add(c.root);
    build();
  });
  go.then(() => glb(stage.renderer).loadAsync('assets/models/M8.glb')).then(({ scene: root }) => {
    prep(root);
    chip = root; chip.visible = false;
    labels = GAMES.map((g) => root.getObjectByName(`label_${g.id}`));
    scene.add(chip);
    build();
  });

  // TV 시작 화면(코드로 그림): 검은 바탕 · 게임 로고 · 곡 이름 · 로딩 막대. 피그마 "게임 시작 화면(확정 · 부팅형)"
  const boot = document.createElement('canvas'); boot.width = 1210; boot.height = 800;
  const bg = boot.getContext('2d'), bootTex = new THREE.CanvasTexture(boot);
  bootTex.colorSpace = THREE.SRGBColorSpace;
  const logos = GAMES.map((g) => { const img = new Image(); img.onload = () => { drawn = ''; }; go.then(() => { img.src = `assets/img/I06_logo_${g.id}.png`; }); return img; });
  let drawn = '';
  function drawBoot(i, amount) {
    const key = `${i}:${Math.round(amount * 100)}:${amount >= 1}`;
    if (key === drawn) return;
    drawn = key;
    const g = GAMES[i], W = boot.width, H = boot.height, ink = '242, 239, 233', mono = '"Martian Mono", monospace';
    bg.clearRect(0, 0, W, H);
    bg.save();
    bg.beginPath(); bg.roundRect(0, 0, W, H, 62); bg.clip();            // 굽은 유리 모서리
    bg.fillStyle = '#050607'; bg.fillRect(0, 0, W, H);
    bg.fillStyle = `rgba(${ink}, 0.035)`;
    for (let x = 55; x < W; x += 55) bg.fillRect(x, 0, 1, H);
    for (let y = 50; y < H; y += 50) bg.fillRect(0, y, W, 1);
    bg.textBaseline = 'alphabetic';
    bg.font = `22px ${mono}`; bg.letterSpacing = '2px';
    bg.fillStyle = `rgba(${ink}, 0.95)`; bg.textAlign = 'left'; bg.fillText('IDIOTAPE GAME SYSTEM', 110, 168);
    bg.fillStyle = g.color; bg.textAlign = 'right'; bg.fillText(`CHIP 0${i + 1} / 03`, W - 110, 168);
    bg.fillStyle = `rgba(${ink}, 0.4)`; bg.fillRect(110, 190, W - 220, 1);
    const img = logos[i];
    if (img.complete && img.naturalWidth) {
      const k = Math.min(700 / img.naturalWidth, 210 / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
      bg.drawImage(img, (W - w) / 2, 348 - h / 2, w, h);
    }
    bg.font = `17px ${mono}`; bg.fillStyle = `rgba(${ink}, 0.75)`; bg.textAlign = 'center'; bg.fillText(g.track, W / 2, 500);
    const n = 24, x0 = 250, wide = W - 500, gap = 5, bw = (wide - gap * (n - 1)) / n, lit = Math.round(amount * n);
    for (let k = 0; k < n; k++) {                                        // 로딩 막대 스물네 칸
      const x = x0 + k * (bw + gap);
      if (k < lit) { bg.fillStyle = g.color; bg.fillRect(x, 548, bw, 26); }
      else { bg.strokeStyle = `rgba(${g.rgb}, 0.55)`; bg.lineWidth = 1.5; bg.strokeRect(x + 0.75, 548.75, bw - 1.5, 24.5); }
    }
    bg.font = `17px ${mono}`;
    bg.fillStyle = `rgba(${ink}, 0.9)`; bg.textAlign = 'left'; bg.fillText(amount >= 1 ? 'READY' : 'LOADING ...', x0, 612);
    bg.fillStyle = g.color; bg.textAlign = 'right'; bg.fillText(`${Math.round(amount * 100)}%`, x0 + wide, 612);
    bg.font = `14px ${mono}`; bg.fillStyle = `rgba(${ink}, 0.4)`; bg.textAlign = 'left'; bg.fillText(`(C) IDIOTAPE  PULSE-0${i + 1}`, 110, 668);
    bg.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < H; y += 4) bg.fillRect(0, y, W, 1);              // 주사선
    bg.restore();
    bootTex.needsUpdate = true;
  }

  // 재료가 다 읽히면 자리 값을 넣는다
  const camStop = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  let track = null, chipPath = null, tvMid = null;
  function build() {
    if (!data || cases.length < 3 || !chip || ready3d) return;
    for (const c of cases) c.root.scale.setScalar(data.cases.scale);
    camStop.p.set(...data.V06b.camera.p); camStop.q.set(...data.V06b.camera.q);
    // 표지 자리: 멈춘 카메라가 보는 화면의 SPOT 자리, FAR만큼 앞
    const half = Math.tan(rad(FOV / 2));
    spot.set((SPOT[0] * 2 - 1) * half * VIDEO_ASPECT * FAR, (1 - SPOT[1] * 2) * half * FAR, -FAR).applyQuaternion(camStop.q).add(camStop.p);
    right.set(1, 0, 0).applyQuaternion(camStop.q); upward.set(0, 1, 0).applyQuaternion(camStop.q); toward0.set(0, 0, 1).applyQuaternion(camStop.q);
    track = data.V06c.camera.map((c) => ({ p: new THREE.Vector3(...c.p), q: new THREE.Quaternion(...c.q) }));
    chipPath = data.V06c.cartridge.map((c) => ({ p: new THREE.Vector3(...c.p), q: new THREE.Quaternion(...c.q), s: c.s }));
    sun.position.set(...data.lights.directional.position); sun.target.position.set(...data.lights.directional.target);
    sun.intensity = data.lights.directional.intensity;
    scene.environmentIntensity = data.lights.environmentIntensity;
    // 게임기 앞면 가림 판(깊이만 씀): 슬롯 속으로 들어간 카트리지는 영상 속 게임기에 가려진다. 슬롯 구멍은 뚫어 둔다
    const [f0, f1] = data.deck.front, s = data.deck.slot3d, face = new THREE.Shape();
    face.moveTo(f0[0], f0[1]); face.lineTo(f1[0], f0[1]); face.lineTo(f1[0], f1[1]); face.lineTo(f0[0], f1[1]); face.closePath();
    const hole = new THREE.Path();
    hole.moveTo(s[0][0], s[0][1]); hole.lineTo(s[3][0], s[3][1]); hole.lineTo(s[2][0], s[2][1]); hole.lineTo(s[1][0], s[1][1]); hole.closePath();
    face.holes.push(hole);
    const mask = new THREE.Mesh(new THREE.ShapeGeometry(face), new THREE.MeshBasicMaterial({ colorWrite: false }));
    mask.position.z = data.deck.frontZ; mask.renderOrder = -2;
    scene.add(mask);
    // TV 화면 판: 굽은 유리의 테두리 자리에 얹는다
    const t = data.tv.screen3d;
    tvMid = new THREE.Vector3((t[0][0] + t[1][0]) / 2, (t[0][1] + t[2][1]) / 2, t[0][2] + 0.004);
    plate = new THREE.Mesh(new THREE.PlaneGeometry(t[1][0] - t[0][0], t[2][1] - t[0][1]),
      new THREE.MeshBasicMaterial({ map: bootTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }));
    plate.position.copy(tvMid); plate.renderOrder = 5; plate.visible = false;
    scene.add(plate);
    ready3d = true;
  }

  // ── 상태 ──
  let auto = false, pos = 0;                                   // 알아서 가는 중 · 그 자리(진행)
  let sel = 0, shift = 0;                                      // 고르고 있는 표지 번호(끝없이 늘고 줆, GAMES 번호는 mod 3) · 화면에서 넘어간 정도(sel을 따라감)
  let flip = 0, flipTo = 0;                                    // 케이스가 돈 각도 0 – 180 · 가야 할 각도
  let bound = false, sign0 = 1, face0 = 1, peak = 0, base = 0, anchor = 0, steady = 0, lost = 0;   // 손 뒤집기: 손을 잡음 · 잡을 때 손이 본 쪽 · 그 손의 정면값 · (잡기 전) 가장 반듯했던 값 · 그때 케이스 면(0 · 180) · 손목 자리 · 편 손바닥을 보인 시간 · 손을 놓친 시간
  let snapped = true, turned = false;                          // 면에 붙어 있음 · 도는 소리를 냈는지
  let dwell = 0, aimShow = 0, pointFor = 0;                    // 검지를 댄 정도 0 – 1 · 조준 표시가 나타난 정도 · 검지만 편 손을 한 시간
  let pick = -1, lid = 0, out = 0, launched = false;           // 고른 게임(GAMES 번호, 없으면 −1) · 뚜껑이 열린 정도 · 카트리지가 나온 정도 · 슬롯으로 떠남
  let gaming = false, played = false;                          // 게임이 열려 있음 · 이번에 고른 게임을 이미 열었음
  const done = [false, false, false];                          // 해 본 게임(06 → 07 결과 화면에 쓴다)
  let back = false, backWait = 0, homing = false;              // 게임을 닫고 슬롯에서 케이스로 돌아가는 중 · 떠나기 전 기다림 · 케이스 앞에 와서 받침에 들어가는 중
  let settle = 0, lastA = -1, lastC = -1, lastP = -1, looping = false, came = false;   // 멈춘 자리에 머문 시간 · 직전 장(효과음) · V06b가 걸려 있음 · 케이스가 들어오는 소리를 냄
  let swipeAt = -9, swipeDir = 1, swipeSeed = 0, cool = 0;     // 마지막으로 넘긴 때 · 방향 · 글리치 무늬 · 다음 손동작까지 쉬는 시간
  let gaugeShow = 0, frameShow = 0, glint = 0, lastFlip = 0;   // 반원 게이지가 나타난 정도 · 조준 틀 · 표지를 스치는 빛 · 직전 각도
  const trail = [];                                            // 손바닥 자리 기록 [때, x, y, 편 손인가](쓸어 넘기기 · 빠르기)
  let handDir = 0, handAt = -9, seenFor = 0;                   // 손으로 마지막에 넘긴 방향 · 때 · 손이 잡혀 있는 시간
  const finger = { x: 0, y: 0, on: false };
  const mouse = { x: 0, y: 0, down: false, sx: 0, sy: 0, moved: false, over: false };
  // 안내 손: 나타난 정도 · 내 손 표시로 줄어든 정도 · 시범 0 – 1 · 지금 시범(DEMOS 번호) · 동작 없이 흐른 시간 · 띵 소리를 냈는지 · 이미 해 본 동작
  const tip = { show: 0, shrink: 0, t: 0, at: 0, still: 0, rung: false, done: [false, false, false] };
  const DEMOS = [['swipe', 2.2, 'SWIPE TO BROWSE'], ['flip', 2.8, 'TURN YOUR PALM TO FLIP'], ['hold', 2.4, 'HOLD YOUR FINGER ON THE COVER']];   // [이름, 길이(초), 안내 한 줄]
  const rect = [0, 0, 0, 0];                                   // 케이스가 화면에서 차지하는 자리 [왼쪽, 위, 오른쪽, 아래](px)
  const home = [0, 0, 0, 0];                                   // 케이스가 제자리에 서 있을 때의 자리(글자 · 게이지 · 안내 손은 이 자리에 맞춘다)
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0);
  const cradle = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 }, outAt = new THREE.Vector3();

  const game = () => GAMES[mod(sel, 3)];
  const inside = (r, x, y, pad = 0) => x >= r[0] - pad && x <= r[2] + pad && y >= r[1] - pad && y <= r[3] + pad;
  const acted = () => { tip.still = 0; };                      // 동작을 했다: 안내 손은 물러난다

  // 표지 넘기기. dir: +1 다음(새 표지가 오른쪽에서 들어옴) · −1 앞 · rest: 다음 동작까지 쉬는 시간
  function browse(dir, time, rest = 0.45) {
    if (pick >= 0 || cool > 0) return;
    sel += dir;
    flipTo = 0; bound = false; steady = 0;                     // 뒷면에서 넘기면 앞면으로 돌아오며 넘어간다
    dwell = 0; cool = rest;
    swipeAt = time; swipeDir = -dir; swipeSeed++;
    acted();
    cue('caseSwipe');
  }
  // 고르기: (뒷면이면 앞면으로 돌아온 뒤) 뚜껑이 열리고 카트리지가 나온다
  function choose(x, y) {
    if (pick >= 0) return;
    pick = mod(sel, 3);
    flipTo = 0; bound = false;
    lid = out = 0; launched = played = false;
    acted();
    hud.ripple(x, y, GAMES[pick].rgb);
    cue('casePick');
    labels.forEach((l, i) => { l.visible = i === pick; });
  }
  // 고른 것을 무름(70% 멈춤 자리로 되돌아왔을 때): 뚜껑이 닫히고 다시 고를 수 있다
  function unpick() { pick = -1; launched = played = back = homing = false; dwell = 0; if (!gaming) dropGame(); }

  // 게임 문서를 미리 읽어 둔다(로딩 막대가 차는 동안). 열릴 때 검은 화면을 거치지 않고, 읽느라 멈칫하는 것도 화면 판이 커지기 전에 끝난다
  let loadedGame = -1;
  function readyGame() {
    if (loadedGame === pick || pick < 0) return;
    loadedGame = pick;
    frame.title = GAMES[pick].name;
    frame.src = `games/${GAMES[pick].slug}/index.html`;
  }
  function dropGame() {
    if (loadedGame < 0) return;
    loadedGame = -1;
    frame.src = 'about:blank';                                  // 게임 문서 · 소리 · 입력이 함께 사라진다
  }
  function openGame() {
    if (gaming || pick < 0) return;
    gaming = played = true;
    done[pick] = true;
    readyGame();
    const focus = () => { try { frame.contentWindow.focus(); } catch (e) { /* 다른 문서면 그대로 둔다 */ } frame.focus(); };
    frame.onload = focus; focus();
    gameBox.classList.add('on');
    document.documentElement.classList.add('locked');           // 게임을 하는 동안 스크롤 잠금
    document.body.classList.add('gaming');
    cue('gameStart');
    roomTone(0);                                                // 게임 중에는 뒤 화면을 쉬므로 방 기계음도 여기서 끈다(닫으면 03이 다시 켠다)
  }
  // 게임을 닫으면 로딩 화면에 남지 않고 표지를 고르던 자리(70%)로 돌아간다(11-29). 그냥 건너뛰지 않고, 칩이 슬롯에서 빠져나와 케이스로 들어가는 장면을 거꾸로 보여 준다.
  // 게임 화면은 잠깐 검게 남았다가 걷히므로(css #game), 걷힐 때는 TV 시작 화면 앞에서 막 물러나기 시작하는 참이다
  function closeGame() {
    if (!gaming) return;
    gaming = false;
    frame.onload = null;
    dropGame();
    gameBox.classList.remove('on');
    document.documentElement.classList.remove('locked');
    document.body.classList.remove('gaming');
    auto = false;
    if (!room.desk || pick < 0) { unpick(); lid = out = 0; return; }
    back = true; backWait = RETURN_WAIT; homing = false;
    pos = SLOT[1]; scroll.drive(pos);                           // TV 화면 앞(V06c 끝 장)에서 시작
  }
  exitBtn.addEventListener('click', closeGame);

  // ── 마우스: 표지를 끌어 넘기기 · 눌러 고르기 · ‹ › · FLIP · SCROLL TO SKIP ──
  let usable = false, clock = 0;                                // 지금 손 · 마우스를 받는 때인가 · 지금 시각(초)
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (mouse.down && Math.abs(e.clientX - mouse.sx) > 8) mouse.moved = true;
    const over = usable && pick < 0 && inside(rect, e.clientX, e.clientY);
    if (over !== mouse.over) { mouse.over = over; document.body.style.cursor = over ? 'pointer' : ''; }
  });
  window.addEventListener('pointerdown', (e) => {
    if (!usable || pick >= 0 || e.target.closest('button, input, label')) return;
    if (!inside(rect, e.clientX, e.clientY)) return;
    mouse.down = true; mouse.moved = false; mouse.sx = e.clientX; mouse.sy = e.clientY;
  });
  window.addEventListener('pointerup', (e) => {
    if (!mouse.down) return;
    mouse.down = false;
    if (!usable || pick >= 0) return;
    const dx = e.clientX - mouse.sx;
    if (Math.abs(dx) > 60 * hud.unit) browse(dx < 0 ? 1 : -1, clock);                   // 끌어서 넘김
    else if (!mouse.moved) choose(e.clientX, e.clientY);                                // 표지를 누름 = 고름
  });
  prevBtn.addEventListener('click', () => { if (usable) browse(-1, clock); });
  nextBtn.addEventListener('click', () => { if (usable) browse(1, clock); });
  flipBtn.addEventListener('click', () => { if (usable && pick < 0) { bound = false; flipTo = flipTo > 90 ? 0 : 180; acted(); } });
  skipBtn.addEventListener('click', () => { if (usable && pick < 0) { brake.open = true; scroll.go(END, 2.6); } });

  const toPx = (at) => { at.project(camera); return [(at.x + 1) / 2 * window.innerWidth, (1 - at.y) / 2 * window.innerHeight]; };
  // 케이스 하나가 화면에서 차지하는 네모
  function bounds(root, into) {
    into[0] = into[1] = Infinity; into[2] = into[3] = -Infinity;
    for (let i = 0; i < 8; i++) {
      v.set((i & 1 ? 0.5 : -0.5) * CASE[0], (i & 2 ? 0.5 : -0.5) * CASE[1], (i & 4 ? 0.5 : -0.5) * CASE[2]).applyMatrix4(root.matrixWorld);
      const [x, y] = toPx(v);
      into[0] = Math.min(into[0], x); into[1] = Math.min(into[1], y); into[2] = Math.max(into[2], x); into[3] = Math.max(into[3], y);
    }
  }
  function update(p, dt, time) {
    if (begin && p >= LOAD_AT) { begin(); begin = null; v06a.load(); v06b.load(); v06c.load(); }
    clock = time;
    const target = scroll.target, here = room.desk && p >= IN - 0.0005;
    if (!room.desk) { auto = false; if (gaming) closeGame(); }

    // ── 스크롤 없이 알아서 가기: 64 → 70%(멈춤), 고른 뒤에는 70 → 76%(게임) ──
    if (target < STOP[0] - 0.002) brake.open = false;                                    // 위로 되돌아가면 다시 70%에서 멈춘다
    const atStop = Math.abs(target - STOP[1]) < 0.0002;
    if (atStop && scroll.quiet > 0.35) brake.open = true;                                // 멈춘 뒤에는 막지 않는다(고르지 않고 더 스크롤하면 넘어감)
    const before = target >= IN - 0.00004 && target < STOP[1] - 0.0001, flying = launched && !back && !homing && target >= STOP[1] - 0.0002 && target < END - 0.00005;
    if (back) {                                                                          // 게임을 닫은 뒤: 왔던 길을 거꾸로(V06c 거꾸로) 70%까지. 사람이 스크롤해도 끝까지 간다
      auto = false;
      backWait -= dt;
      if (backWait <= 0) pos = Math.max(pos - (SLOT[1] - SLOT[0]) / RETURN * dt, STOP[1]);
      scroll.drive(pos);
      if (pos <= STOP[1] && Math.abs(p - STOP[1]) < 0.0004) { back = false; homing = true; }   // 케이스 앞에 다 왔다: 칩이 받침으로 들어간다
    } else if (!room.desk || gaming || scroll.quiet < WAIT) auto = false;
    else if (!auto && (before || flying)) { auto = true; pos = target; }
    if (auto) {
      const to = launched ? END : STOP[1];
      pos = Math.min(pos + SPEED.find(([end]) => pos < end)[1] * dt, to);
      scroll.drive(pos);
      if (launched && !played && pos >= LOAD[0] + 0.001) readyGame();                     // 로딩 막대가 차는 동안 게임을 읽어 둔다
      if (pos >= to) { auto = false; if (launched && !played) openGame(); }
    }
    // 카트리지가 가는 동안 사람이 스크롤해 게임 자리를 지나쳤으면: 그 자리로 데려와 게임을 연다(고른 채로 06 → 07로 넘어가지 않게)
    if (launched && !played && !gaming && !back && !homing && room.desk && target >= END - 0.00005) { scroll.drive(END); openGame(); }

    if (!here) {                                                                         // 아직 05(또는 그 앞)
      layer.on = false; usable = false;
      box.classList.remove('show'); head.classList.remove('show');
      v06b.pause(); looping = false;
      room.hands = false; room.mirror = 0;
      lastA = lastC = lastP = -1; settle = 0; came = false;
      if (pick >= 0 || sel !== 0 || flipTo !== 0) { pick = -1; launched = played = false; sel = shift = 0; flip = flipTo = lid = out = dwell = 0; bound = false; }
      tip.show = tip.still = 0;
      return;
    }

    // ── 배경 ──
    const fa = clamp((p - BACK[0]) / (BACK[1] - BACK[0])) * (FRAMES - 1), fc = clamp((p - SLOT[0]) / (SLOT[1] - SLOT[0])) * (FRAMES - 1);
    v06a.frame(fa); v06c.frame(fc);
    const stage1 = p < BACK[1], stage3 = p > SLOT[0] + 0.0003;                            // 전환 영상 V06a · V06c가 걸리는 구간
    if (stage1) {
      stage.mix(room.film, v06a, clamp((p - IN) / HANDOFF));
      v06b.pause(); looping = false;
    } else if (!stage3) {
      if (!looping) { if (stage.showing === v06a) v06b.el.currentTime = 0; looping = true; }   // V06a 끝 장 = V06b 첫 장
      v06b.play();
      stage.show(v06b, stage.showing === v06c ? 0.15 : 0);
    } else {
      if (!room.away) stage.show(v06c, stage.showing === v06b ? 0.12 : 0);        // 76%부터는 06 → 07(js/scene67.js)이 배경을 건다
      v06b.pause(); looping = false;
    }
    const shownA = stage1 ? v06a.at : FRAMES - 1, shownC = room.away ? FRAMES - 1 : stage3 && stage.showing === v06c ? v06c.at : 0;
    stage.shade = 1 - clamp((p - IN) / HANDOFF);                                         // 05의 가장자리 어둡게를 걷어 낸다
    stage.glow = smooth(24, 40, shownA);                                                  // 빛 화면이 꺼진 뒤에 블룸을 다시 켠다
    room.white = gaming ? 1 : 1 - smooth(3, 16, shownA);                                  // 흰빛이 빠지며 방 기계음이 돌아온다(게임 중에는 쉼)
    // 효과음: 전환 영상의 장면을 앞으로 지날 때
    const nowA = stage1 ? fa : -1, nowC = stage3 && pick >= 0 ? fc : -1;
    for (const [at, name] of CUES_A) if (lastA >= 0 && lastA < at && nowA >= at && nowA - lastA < 30) cue(name);
    for (const [at, name] of CUES_C) if (lastC >= 0 && lastC < at && nowC >= at && nowC - lastC < 30) cue(name);
    if (back) for (const [at, name] of CUES_BACK) if (lastC > at && nowC >= 0 && nowC <= at && lastC - nowC < 30) cue(name);
    if (pick >= 0 && lastP >= 0 && lastP < LOAD[0] && p >= LOAD[0] && p - lastP < 0.01) cue('loading');   // 로딩 막대가 차기 시작
    lastA = nowA; lastC = nowC; lastP = p;

    // ── 손 · 마우스를 받는 때: 70%에 멈춰 있고 아직 고르지 않음 ──
    const up = smooth(RISE[0], RISE[1], p);                                               // 케이스가 들어온 정도
    settle = up >= 1 && Math.abs(p - STOP[1]) < 0.004 && !stage3 ? settle + dt : 0;
    usable = settle > 0.4 && pick < 0 && !gaming && ready3d;
    room.hands = p > RISE[0] && p < SLOT[0] + 0.004 && !gaming;
    if (!usable && mouse.over) { mouse.over = false; document.body.style.cursor = ''; }
    cool = Math.max(cool - dt, 0);
    if (up > 0.05 && !came && p < STOP[1]) { cue('caseIn'); came = true; }
    if (up <= 0) came = false;

    const W = window.innerWidth, H = window.innerHeight;
    const seen = usable && hand.seen;
    seenFor = seen ? seenFor + dt : 0;
    const able = seen && seenFor > READY && cool <= 0;                                    // 손동작을 받는 때: 손이 잡히고 잠깐 지났고, 방금 넘긴 직후가 아님
    // 손바닥 자리 기록 → 빠르기(화면 폭 / 초)
    let speed = 0;
    if (seen) {
      trail.push([time, hand.x, hand.y, hand.open]);
      while (trail.length && time - trail[0][0] > 0.35) trail.shift();
      const from = trail[Math.max(trail.length - 5, 0)], span = time - from[0];
      if (span > 0.03) speed = Math.hypot(hand.x - from[1], hand.y - from[2]) / span;
    } else trail.length = 0;
    // 쓸어 넘기기: 편 손바닥이 0.35초 안에 화면 폭의 30% 넘게, 거의 옆으로만. 쓸고 나서 손을 되돌리는 움직임(반대 방향)은 1.8초 동안 세지 않는다
    if (able && trail.length > 2) {
      const [t0, x0, y0, wasOpen] = trail[0], dx = hand.x - x0, dy = hand.y - y0, dir = dx < 0 ? 1 : -1;
      if (wasOpen && time - t0 > 0.12 && Math.abs(dx) > SWIPE && Math.abs(dy) < Math.abs(dx) * 0.45 && (dir === handDir || time - handAt > SWIPE_BACK)) {
        browse(dir, time, SWIPE_REST); handDir = dir; handAt = time; trail.length = 0; tip.done[0] = true;
      }
    }
    // 손 뒤집기: 편 손바닥을 잠깐(HOLD초) 보이면 그 손이 잡히고, 그때부터 손이 돈 만큼 케이스가 돈다. 잡은 순간 손이 보던 쪽 = 그때 케이스가 보이던 면.
    // 손마다 · 거리마다 손바닥이 '정면'일 때의 값이 달라서, 잡는 순간의 값(face0)을 그 손의 정면으로 삼아 잰다(11-29: 정해 둔 값에 못 미치는 손은 아예 안 잡히거나, 가만히 있어도 돌아간 것으로 읽혔음)
    if (seen && cool <= 0 && (seenFor > READY || bound) && hand.open) {                   // 뒤집던 손이 옆으로 서며 잠깐 놓쳤다 다시 잡힌 때는 기다리지 않고 바로 잇는다
      const wide = Math.abs(hand.face);
      if (lost > 0) { anchor = hand.x; lost = 0; }                                       // 놓쳤다 다시 잡힌 손: 지금 자리를 기준으로
      if (!bound) {
        const holding = wide > FACING && speed < CALM;
        peak = holding ? (steady > 0 ? Math.max(peak, wide) : wide) : 0;                   // 이번에 보이고 있는 동안 가장 반듯했던 값(앞서 잡았던 손의 값은 버린다)
        steady = holding ? steady + dt : 0;
        if (steady > HOLD) { bound = true; sign0 = Math.sign(hand.face); face0 = peak; base = flipTo > 90 ? 180 : 0; anchor = hand.x; hud.ping(hand.x * W, hand.y * H); acted(); }
      } else if (Math.abs(hand.x - anchor) > STILL) { bound = false; steady = 0; flipTo = flipTo > 90 ? 180 : 0; }   // 손이 자리를 옮김: 가까운 면에 붙이고 다시 잡는다
      else if (speed < CALM * 1.2) {                                                      // 손이 옆으로 옮겨 가는 동안에는 따라 돌지 않는다
        anchor += (hand.x - anchor) * follow(0.03, dt);
        const same = sign0 * hand.face >= 0;
        if (same) face0 = Math.max(face0, wide);                                         // 손바닥을 더 반듯이 펴면 그 값이 새 정면
        const n = same ? Math.min(wide / face0, 1) : -Math.min(wide / (face0 * OVER), 1);   // 1 잡은 면이 정면 … 0 옆으로 섬 … −1 반대 면이 정면
        const turn = (1 - n) * 90, a = base === 0 ? turn : 180 - turn, was = flipTo;     // 끝(정면 · 반대 면) 가까이에서는 천천히 움직여 떨림이 덜 비친다
        flipTo = a < SNAP[0] ? 0 : a > SNAP[1] ? 180 : a;
        if (Math.abs(flipTo - was) > 0.5) acted();
        if ((flipTo === 0 || flipTo === 180) && flipTo !== base) tip.done[1] = true;       // 반대쪽 면까지 뒤집어 봄
      }
    } else {
      steady = peak = 0;
      if (bound) {                                                                       // 손이 사라지면 1초 뒤 가까운 면으로. 옆으로 선 손은 잠깐 놓치기 쉬워서, 3초 안에 다시 잡히면 뒤집던 것을 그대로 잇는다
        lost += dt;
        if (lost > 1) flipTo = flipTo > 90 ? 180 : 0;
        if (lost > KEEP || !usable) { bound = false; flipTo = flipTo > 90 ? 180 : 0; }
      }
    }
    flip += (flipTo - flip) * follow(bound ? 0.22 : 0.085, dt);                           // 손은 조금 늦게 부드럽게 따라가고, FLIP을 누르면 0.6초쯤에 뒤집힌다
    if (Math.abs(flipTo - flip) < 0.05) flip = flipTo;
    const face = flip < 0.5 || flip > 179.5;                                              // 한 면에 붙어 있음
    if (!face && snapped && !turned) { cue('caseTurn'); turned = true; }
    if (face && !snapped) { cue('caseSnap'); turned = false; }
    snapped = face;
    glint += (Math.min(Math.abs(flip - lastFlip) / Math.max(dt, 0.001) / 240, 1) - glint) * follow(0.2, dt);
    lastFlip = flip;

    // ── 고른 뒤: 뚜껑이 열리고 카트리지가 나온 다음 떠난다 ──
    if (homing) {                                                                        // 게임에서 돌아온 칩: 받침으로 들어가고 → 뚜껑이 닫히고 → 처음으로
      if (out > 0) { out = Math.max(out - dt / OUT, 0); if (out <= 0) cue('caseSnap'); }
      else { lid = Math.max(lid - dt / 0.45, 0); if (lid <= 0) { cue('caseOpen'); unpick(); } }
    } else if (pick >= 0 && !stage3 && !back) {
      if (flip < 3) lid = Math.min(lid + dt / OPEN, 1);
      if (lid > 0.02 && lid - dt / OPEN <= 0.02) cue('caseOpen');
      if (lid >= 0.75) { if (out <= 0) cue('chipOut'); out = Math.min(out + dt / OUT, 1); }
      if (out >= 1 && !launched) launched = true;
      if (launched && played && atStop && !auto && scroll.quiet > 0.3) unpick();          // 게임을 하고 위로 되돌아옴: 처음으로
    } else if (pick < 0) {
      out = Math.max(out - dt / 0.3, 0);
      if (out <= 0) lid = Math.max(lid - dt / 0.4, 0);
    }
    if (launched && !auto && !gaming && !back && !homing && target < STOP[1] - 0.0005) unpick();   // 떠났다가 멈춤 자리 위로 되돌아감

    // ── 3D ──
    const show3d = ready3d && env && (up > 0 || pick >= 0) && !room.away;
    layer.on = show3d;
    if (show3d) {
      const cam = stage3 ? track[Math.min(shownC, track.length - 1)] : camStop;
      camera.position.copy(cam.p); camera.quaternion.copy(cam.q);
      const aspect = W / H;                                                              // 영상은 화면을 꽉 채우게 잘리므로 시야각을 그만큼 줄인다
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(FOV / 2)) * Math.min(VIDEO_ASPECT / aspect, 1)));
      camera.aspect = aspect;
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();

      shift += (sel - shift) * follow(0.14, dt);
      if (Math.abs(sel - shift) < 0.0005) shift = sel;
      const away = stage3 ? smooth(0, back ? 10 : 5, shownC) : 0;                                     // 떠나면 케이스는 곧 녹아 사라진다(카메라가 케이스 자리를 지나가기 전에)
      const come = smooth(0.1, 1, up);                                                    // 오른쪽에서 흘러 들어온 정도
      cases.forEach((c, i) => {
        // 지금 표지만 화면 가운데에 보인다. d: 가운데에서 비켜난 정도(넘길 때 −1 왼쪽 … 0 … +1 오른쪽). 비켜난 표지는 옆으로 밀리며 녹아 사라진다
        const d = mod(i - shift + 1.5, 3) - 1.5, near = Math.max(1 - Math.abs(d), 0);
        c.root.position.copy(spot).addScaledVector(right, d * STEP + (1 - come) * 1.3);
        c.root.quaternion.copy(camStop.q).multiply(q.setFromAxisAngle(yAxis, rad(YAW + flip * near - d * 50 - (1 - come) * 40)));
        c.lid.rotation.y = i === pick || (pick < 0 && lid > 0 && i === mod(sel, 3)) ? rad(LID) * ease(lid) : 0;
        const alpha = (1 - away) * (1 - smooth(0.12, 0.72, Math.abs(d))) * smooth(0, 0.55, come);
        if (alpha !== c.alpha) { for (const m of c.skins) m.opacity = alpha; c.alpha = alpha; }
        c.root.visible = alpha > 0.001;
        c.root.updateMatrixWorld(true);
      });
      const mid = cases[mod(sel, 3)];
      bounds(mid.root, rect);
      if (lid <= 0) {                                                                    // 아주 조금 떠 있는 듯(글자 자리를 잰 뒤에 넣어 글자는 흔들리지 않게)
        mid.root.position.addScaledVector(upward, Math.sin(time * 1.1) * 0.0022);
        mid.root.updateMatrixWorld(true);
      }

      // 카트리지: 케이스 안 받침 → 케이스 위로 빠져나온 자리 → (V06c 장면마다) 재료의 길을 따라 슬롯으로
      chip.visible = pick >= 0 && lid > 0.05;
      if (chip.visible) {
        const home = cases[pick].root, c = data.M7.cradle.position, e = ease(out);
        cradle.p.set(c[0], c[1], c[2]).applyMatrix4(home.matrixWorld);
        home.getWorldQuaternion(cradle.q); cradle.s = home.scale.x;
        outAt.copy(cradle.p).addScaledVector(upward, 0.085 * e).addScaledVector(toward0, 0.07 * e);   // 받침에서 빠져나와 조금 위 · 앞으로
        if (!stage3) {
          chip.position.copy(outAt); chip.quaternion.copy(cradle.q); chip.scale.setScalar(cradle.s);
        } else {
          const f = chipPath[Math.min(shownC, chipPath.length - 1)], w = smooth(0, 14, shownC);   // 길의 첫머리는 빠져나온 자리에서 이어지게 섞는다
          chip.position.lerpVectors(outAt, f.p, w); chip.quaternion.slerpQuaternions(cradle.q, f.q, w); chip.scale.setScalar(cradle.s + (f.s - cradle.s) * w);
        }
      }

      // TV 시작 화면 판: 카트리지가 꽂히면 한 줄로 켜져 벌어지고, 로딩 막대가 찬 뒤 커져서 화면을 채운다
      const tv = pick >= 0 && stage3 ? smooth(33, 41, shownC) : 0;
      plate.visible = tv > 0.001;
      if (plate.visible) {
        const loaded = back ? 1 : clamp((p - LOAD[0]) / (LOAD[1] - LOAD[0])), grow = smooth(GROW[0], GROW[1], p);   // 돌아갈 때는 다 찬 화면인 채로 꺼진다
        drawBoot(pick, loaded);
        plate.material.opacity = Math.min(tv * 1.6, 1) * 0.94;
        plate.scale.set(1, 0.03 + 0.97 * smooth(0.15, 1, tv), 1);
        if (grow > 0) {                                                                  // 화면을 덮을 만큼(카메라는 그대로)
          v.copy(tvMid).project(camera);
          const cx = v.x, cy = v.y, geo = plate.geometry.parameters;
          v.set(tvMid.x + geo.width / 2, tvMid.y + geo.height / 2, tvMid.z).project(camera);
          const k = Math.max((1 + Math.abs(cx)) / Math.abs(v.x - cx), (1 + Math.abs(cy)) / Math.abs(v.y - cy)) * 1.01;
          plate.scale.multiplyScalar(1 + (k - 1) * grow);
        }
      }
    }
    stage.blur = Math.max(stage.blur, BLUR * up * (stage3 ? 1 - smooth(0, 8, shownC) : 1));

    // ── 검지로 고르기: 검지만 편 손을 표지에 대고 1초 ──
    let fx = 0, fy = 0, aiming = false;
    pointFor = able && hand.point ? pointFor + dt : 0;
    if (pointFor > 0.15) {
      const [x, y] = hand.screen(hand.points[8]), k = finger.on ? follow(0.4, dt) : 1;
      finger.x += (x - finger.x) * k; finger.y += (y - finger.y) * k; finger.on = true;
      fx = finger.x; fy = finger.y;
      aiming = inside(rect, fx, fy, 12 * hud.unit);
    } else finger.on = false;
    dwell = usable && aiming ? Math.min(dwell + dt / DWELL, 1) : Math.max(dwell - dt / 0.35, 0);
    if (aiming) acted();
    if (usable && dwell >= 1) { tip.done[2] = true; choose(fx, fy); }
    aimShow = toward(aimShow, finger.on && usable ? 1 : 0, dt / 0.2);

    // ── 안내 손: 멈추고 1초 뒤(손이 안 보이면), 손이 보여도 3초 동안 동작이 없으면 나타나 시범을 돌려 보인다. 손이 잡히거나 동작을 하면 내 손 표시로 줄어들며 사라진다 ──
    const showable = usable && hand.live && show3d && flipTo < 90;                        // 뒷면을 읽는 동안에는 가리지 않는다
    if (hand.seen && seenFor < dt * 1.5) tip.still = 0;                                   // 손이 막 잡힘
    tip.still = showable ? tip.still + dt : 0;
    const left = DEMOS.map((d, i) => i).filter((i) => !tip.done[i]);                      // 아직 안 해 본 동작만 보여 준다
    if (showable && left.length && tip.still > (hand.seen ? 3 : 1)) {
      if (tip.show <= 0) { tip.t = 0; if (!left.includes(tip.at)) tip.at = left[0]; }
      tip.show = Math.min(tip.show + dt / 0.3, 1); tip.shrink = 0;
      if (!tip.rung) { cue('ding'); tip.rung = true; }
    } else if (tip.show > 0 && usable && hand.seen) { tip.shrink += dt / 0.4; if (tip.shrink >= 1) tip.show = 0; }
    else tip.show = Math.max(tip.show - dt / 0.3, 0);
    if (tip.show <= 0) { tip.shrink = 0; tip.rung = false; }
    else if (tip.shrink <= 0) {
      tip.t += dt / DEMOS[tip.at][1];
      if (tip.t >= 1) { tip.t = 0; tip.at = left[(left.indexOf(tip.at) + 1) % left.length] ?? left[0] ?? tip.at; }   // 다음 시범으로
    }

    // ── 글 · 글자 빛 ──
    const titled = p >= TEXT[0] && p < TEXT[1] && !launched;
    box.classList.toggle('show', p >= RISE[0] && !gaming);
    head.classList.toggle('show', titled);
    const how = !hand.live ? 'CAMERA OFF  ·  DRAG, CLICK OR FLIP WITH THE MOUSE' : tip.show > 0 ? DEMOS[tip.at][2] : 'SWIPE  ·  TURN YOUR PALM  ·  HOLD YOUR FINGER';
    if (sub.textContent !== how) sub.textContent = how;
    // 제목은 영상 기준 가운데 위(화면 비율이 달라 영상이 잘려도 표지와 같이 움직이게)
    const headXY = stage.toScreen(HEAD[0], HEAD[1]), headAt = `translate(${Math.round(headXY.x)}px, ${Math.round(headXY.y)}px) translateX(-50%)`;
    if (head.style.transform !== headAt) head.style.transform = headAt;
    const g = game(), tag = `0${mod(sel, 3) + 1} / 03`;
    if (nameNo.textContent !== tag) { nameNo.textContent = tag; nameText.textContent = g.name; }
    const controls = usable && show3d;
    for (const el of [nameEl, prevBtn, nextBtn, flipBtn, skipBtn]) el.classList.toggle('show', el === nameEl ? titled && up >= 1 && pick < 0 : controls);
    if (show3d && up >= 1 && Math.abs(sel - shift) < 0.02 && face && lid <= 0) {         // 표지가 제자리에 서 있을 때 잰 자리(넘기거나 도는 동안에는 글자가 따라 움직이지 않게)
      const u = hud.unit, midY = (rect[1] + rect[3]) / 2;
      nameEl.style.transform = `translate(${rect[0]}px, ${rect[3] + 24 * u}px)`;
      flipBtn.style.transform = `translate(${rect[2]}px, ${rect[3] + 24 * u}px) translateX(-100%)`;
      prevBtn.style.transform = `translate(${rect[0] - 56 * u}px, ${midY}px) translate(-50%, -50%)`;
      nextBtn.style.transform = `translate(${rect[2] + 56 * u}px, ${midY}px) translate(-50%, -50%)`;
      home[0] = rect[0]; home[1] = rect[1]; home[2] = rect[2]; home[3] = rect[3];
    }
    flipBtn.textContent = flipTo > 90 ? 'FRONT' : 'FLIP';
    // 표지가 장면 빛: 표지가 들어오면 가까운 글자부터 켜진다. 손이 잡히면 손이 빛
    if (titled && show3d) {
      const cx = (rect[0] + rect[2]) / 2, cy = (rect[1] + rect[3]) / 2, tb = title.getBoundingClientRect();
      const far = Math.hypot(Math.max(Math.abs(cx - tb.left), Math.abs(cx - tb.right)), Math.max(Math.abs(cy - tb.top), Math.abs(cy - tb.bottom)));
      textLight.scene.x = cx; textLight.scene.y = cy; textLight.scene.r = smooth(0.5, 1, up) * far * 2.1;
    } else if (p > BACK[0]) textLight.scene.r = 0;
    textLight.hand.on = seen;
    if (seen) { textLight.hand.x = finger.on ? fx : hand.x * W; textLight.hand.y = finger.on ? fy : hand.y * H; textLight.hand.big = hand.open; }

    // ── 화면 표시: 조준 틀 · 검지 조준 · 손 표시 · 반원 게이지 · 넘길 때 빛줄 · 안내 손 ──
    if (show3d && up >= 1 && !stage3) {
      const u = hud.unit, cx = (home[0] + home[2]) / 2;
      // 조준 틀: 검지(또는 마우스)가 표지 위에 오면 나타나고, 대고 있는 만큼 표지로 조여 온다. 고르면 딱 붙었다가 뚜껑이 열리며 사라진다
      const hover = usable && (finger.on ? aiming : !hand.seen && inside(rect, mouse.x, mouse.y));
      frameShow = toward(frameShow, hover || (pick >= 0 && lid < 0.3 && !homing) ? 1 : 0, dt / 0.2);
      hud.corners(home, pick >= 0 ? 1 : finger.on ? ease(dwell) : 0.5, frameShow);
      gaugeShow = toward(gaugeShow, usable && (bound || flip > 1) ? 1 : 0, dt / 0.25);
      hud.half(cx, home[3] + 94 * u, 34 * u, flip, gaugeShow);
      if (glint > 0.02 && !face) hud.glint(rect, flip / 180, glint);
      if (tip.show > 0) {
        const size = 0.3 * H, me = [hand.x * W, hand.y * H], cy = (home[1] + home[3]) / 2, kind = DEMOS[tip.at][0];
        if (kind === 'swipe') hud.guideSwipe(home, size, tip.t, tip.show, tip.shrink, me);
        else if (kind === 'flip') hud.guideFlip(cx, cy + size * 0.08, size, tip.t, tip.show, tip.shrink, me);
        else hud.guideHold(cx, cy, size, tip.t, tip.show, tip.shrink, me);
      }
    }
    if (finger.on && usable) hud.aim(fx, fy, dwell, aimShow);
    else if (seen) hud.marker(hand.x * W, hand.y * H, seenFor < READY);                    // 아직 손동작을 받기 전에는 점선 고리
    hud.streak((time - swipeAt) / 0.42, swipeDir, swipeSeed);
    room.mirror = smooth(RISE[0], RISE[1], p) * (1 - smooth(SLOT[0], SLOT[0] + 0.004, p)) * (gaming ? 0 : 1);
  }

  return { update, done, get playing() { return gaming; }, get busy() { return pick >= 0 || gaming || back || homing; } };
}
