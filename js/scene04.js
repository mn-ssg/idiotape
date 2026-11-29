// 04 카세트 감기 (36 – 46%)
// 카메라는 03 책상 앞 그대로. 책상 위에 누워 있던 카세트(03 영상 속 그림)가 실시간 3D로 바뀌어 떠오르고,
// 뒤집히며(−90° → 28° → 0°) 눈앞 0.3 m까지 다가온다(스크롤을 따름). 그동안 방은 선명한 03 화면에서 흐린 04 화면(V04a)으로 섞여 초점이 카세트로 옮겨 간다.
// → 40.2%까지 스크롤하면 43%로 알아서 가서 멈춤(브레이크). 검지로 허공에 원을 두 바퀴 그리면 릴이 돌고, REWIND IT이 감은 만큼 왼쪽부터 채워진다
// → 다 감기면 릴 자리에서 물결이 퍼지고 방에 불이 들어온다(V04a → V04b, 방 빛 지도도 켜짐). 브레이크가 풀린다.
// → 불이 다 들어오고 2.5초 뒤 05(js/scene05.js)가 스크롤을 끌고 간다: 제목이 사라지고(44.5%), 46%에서 05 전환 영상(V05a 첫 장 = 이 장면의 끝 화면)이 이어받아 카세트가 도크로 날아간다.
// → 03으로 되돌아가 카세트가 책상에 다시 놓이면 처음으로 돌아간다(테이프가 풀리고 불이 꺼진 채). 다시 오면 또 감을 수 있다.
// 겹: 방 영상(뒤) → 카세트 뺀 책상 조각 I04 → 카세트(M3, 실시간 3D). 03의 CRT는 흐린 영상 속 그림으로 바뀐다(js/scene03.js가 녹여 없앰).
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { glb } from './loaders.js';
import { cue, rewind } from './audio.js';
import { TAKE, HAND } from './scene05.js';   // 05 전환 영상이 이어받는 자리(46%) · 그 앞에서 배경이 섞이기 시작하는 자리

const LOAD_AT = 0.24;              // 02 끝 무렵(24%)에 오면 이 장면의 재료를 읽기 시작
const FLY = [0.362, 0.42];         // 카세트가 책상에서 떠올라 눈앞에 멈출 때까지
const FOCUS = [0.364, 0.408];      // 방이 03 화면(선명)에서 04 화면(흐림)으로 넘어가는 구간
const STOP = [0.402, 0.43];        // 40.2%까지 스크롤하면 43%로 알아서 가서 멈춤(원을 다 그리면 풀림)
const TEXT = [0.37, 0.445];        // REWIND IT이 떠 있는 구간(05로 떠나기 전에 지운다)
const LIT_GAIN = 3.5;              // 불이 들어온 방에서 카세트가 받는 빛(방 빛 지도의 몇 배). 05 전환 영상 첫 장의 카세트(블렌더 렌더)와 밝기를 맞춘 값
const HOLD = 2.5;                  // 불이 다 들어온 뒤 05로 떠나기까지 머무는 시간(초)

// 자리(재료 M3_자리.json · 미터 · 블렌더 방 세트와 같은 좌표 · 각도는 도)
const FOV = 45, VIDEO_ASPECT = 16 / 9;
const CAM_AT = [-0.35, 1.25, -1.85], CAM_TILT = -16;   // 03 · 04 같은 카메라(책상 앞)
const START = [-0.36, 0.77, -3.44], START_YAW = -20;   // 책상 위에 누운 자리(라벨이 위)
const NEAR = [0, 0, -0.3], NEAR_YAW = -14, NEAR_ROLL = -3;   // 멈추는 자리: 눈앞 0.3 m(카메라 기준), 옆면이 조금 보이게
const FLIP = [-90, 28, 0];         // 떠오르며 뒤집힘: 누움 → 조금 넘어갔다가 → 바로 섬
const LIFT = 0.07;                 // 뒤집히기 전에 먼저 곧장 떠오르는 높이(m)
const DESK_LIGHT = 2.2;            // 책상 위에 있을 때 위에서 받는 빛(03 영상 속 카세트와 밝기를 맞춤). 떠나면서 사라진다
const REEL_MID = [-0.0035, 0.0006, 0.011];             // 앞면 두 릴 사이(모델 좌표): 다 감기면 물결이 퍼지는 자리

const TURNS = 2;                   // 원을 이만큼 그리면 다 감김(바퀴). 11-29: 한 바퀴는 싱거워서 두 바퀴로
const GEAR = 3;                    // 원 한 바퀴에 릴이 도는 바퀴 수
const PACK = [0.0056, 0.0079];     // 릴 크기(모델 값): 테이프가 빈 쪽 · 감긴 쪽. 감을수록 왼쪽 릴이 커지고 오른쪽 릴이 작아진다(다 감기면 모델 그대로)
const RING = 1.105;                // 원 그리기 길 반지름: 화면에 보이는 카세트 폭 절반의 몇 배(피그마 화면 예시 409 / 370)
const DEAD = 0.3;                  // 원 가운데에서 반지름의 이만큼 안쪽은 세지 않음(각도가 크게 튀는 자리)
const LIGHT_WAIT = 0.25;           // 다 감긴 뒤 불이 들어오기까지(초)
const LIGHT = [[0, 0], [0.03, 0.6], [0.09, 0.08], [0.15, 0.75], [0.25, 0.18], [0.31, 1]];   // 불이 들어오는 흐름 [초, 밝기]: 두 번 떨다가 붙음(소리 lightsOn과 같은 박자)

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const toward = (v, to, step) => (v < to ? Math.min(v + step, to) : Math.max(v - step, to));
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const rad = THREE.MathUtils.degToRad;
const lightAt = (t) => {
  if (t <= 0) return 0;
  for (let i = 1; i < LIGHT.length; i++) {
    const a = LIGHT[i - 1], b = LIGHT[i];
    if (t < b[0]) return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  }
  return 1;
};

// room: 03 · 05와 주고받는 것(js/scene03.js). room.video = 책상 앞 영상 · room.desk = 책상 앞에 있음 · room.focus = 여기서 넣는 값
// 05에 넘기는 것: room.lit = 불 켜진 흐린 방 영상(05 전환 영상이 여기서 이어받음) · room.wound = 다 감음 · room.ready = 다 감고 불이 들어온 뒤 머무는 시간까지 지남(05가 스크롤을 끌고 가도 됨)
export function createScene04(stage, textLight, scroll, hand, hud, room) {
  // 이 장면의 재료(영상 · 모델 · 빛 지도)는 02 끝 무렵에 오면 읽기 시작한다(처음부터 다 받으면 앞 장면이 늦게 뜸). begin()을 부르면 go가 풀려 읽는다
  let begin = null;
  const go = new Promise((ok) => { begin = ok; });
  const v04a = stage.video('assets/video/V04a.mp4', { loop: true, lazy: true });   // 흐린 방 · 불 꺼짐 · 반복 4초
  const v04b = stage.video('assets/video/V04b.mp4', { loop: true, lazy: true });   // 흐린 방 · 불 켜짐 · 반복 4초
  const patch = stage.image('assets/img/I04_desk.png', 1, 0.4);        // 카세트 없는 책상 조각: 3D 카세트가 떠오르면 03 영상 속 카세트를 가린다
  const text = document.querySelector('#s04'), title = text.querySelector('.title'), filled = title.querySelector('.on'), sub = text.querySelector('.sub');
  const brake = scroll.brake(STOP[0], STOP[1]);
  room.lit = v04b; room.wound = room.ready = false;

  // ── 카세트(실시간 3D) ──
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, VIDEO_ASPECT, 0.02, 20);
  camera.position.set(...CAM_AT);
  camera.rotation.set(rad(CAM_TILT), 0, 0);
  const layer = stage.layer(scene, camera);
  // 빛: 카세트가 멈추는 자리에서 본 방(불 꺼짐 · 켜짐). 불이 들어오는 순간 끊기지 않게 미리 반사용 지도로 바꿔 둔다
  const env = { off: null, on: null };
  const pmrem = new THREE.PMREMGenerator(stage.renderer);
  for (const key of ['off', 'on']) {
    go.then(() => new HDRLoader().loadAsync(`assets/img/M3_room_${key}.hdr`)).then((map) => {
      map.mapping = THREE.EquirectangularReflectionMapping;
      env[key] = pmrem.fromEquirectangular(map).texture;
      map.dispose();
    });
  }

  const hold = new THREE.Group();                              // 자리 · 자세
  scene.add(hold);
  // 방 빛 지도는 눈앞 자리에서 본 것이라, 책상 위에서는 스탠드 쪽에서 내려오는 빛을 따로 준다
  const lamp = new THREE.DirectionalLight(0xdfeeff, 0);
  lamp.position.set(-0.4, 1, 0.5);
  scene.add(lamp);
  let tape = null, reels = [];
  go.then(() => glb(stage.renderer).loadAsync('assets/models/M3.glb')).then(({ scene: root }) => {
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (const v of Object.values(o.material)) if (v && v.isTexture) stage.renderer.initTexture(v);
    });
    reels = ['reelA_L', 'reelA_R', 'reelB_L', 'reelB_R'].map((n) => root.getObjectByName(n));
    hold.add(root);
    tape = root;
  });

  const start = new THREE.Vector3(...START), near = new THREE.Vector3(...NEAR).applyQuaternion(camera.quaternion).add(camera.position);
  const xAxis = new THREE.Vector3(1, 0, 0), euler = new THREE.Euler(0, 0, 0, 'YXZ'), qTurn = new THREE.Quaternion(), spot = new THREE.Vector3();
  const far0 = start.distanceTo(camera.position), far1 = near.distanceTo(camera.position);   // 카메라까지 거리: 책상 위 · 눈앞
  const toPx = (at) => { spot.set(...at).applyMatrix4(hold.matrixWorld).project(camera); return [(spot.x + 1) / 2 * window.innerWidth, (1 - spot.y) / 2 * window.innerHeight]; };

  // 카세트 자리 · 자세. t: 책상 위 0 – 눈앞 1
  function place(t, time) {
    // 영상은 화면을 꽉 채우게 잘리므로(가로가 긴 화면에서는 위아래가 잘림) 시야각을 그만큼 줄인다
    const aspect = window.innerWidth / window.innerHeight;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(FOV / 2)) * Math.min(VIDEO_ASPECT / aspect, 1)));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const lift = smooth(0, 0.2, t), go = smooth(0.12, 1, t);   // 먼저 곧장 떠오르고, 이어서 눈앞으로
    // 화면에서 커지는 빠르기가 고르게: 거리를 고르게 줄이면 멀리서는 거의 안 움직이다가 끝에서 확 커져 보인다
    const way = (far0 - 1 / ((1 - go) / far0 + go / far1)) / (far0 - far1);
    hold.position.lerpVectors(start, near, way);
    lamp.intensity = DESK_LIGHT * (1 - smooth(0, 0.35, go));
    hold.position.y += LIFT * lift * (1 - go) + Math.sin(time * 1.3) * 0.0012 * smooth(0.9, 1, t) * still05;   // 멈춘 뒤에는 아주 조금 떠 있는 듯 흔들림(05로 떠나기 전에 가라앉음)
    const flip = FLIP[0] + (FLIP[1] - FLIP[0]) * smooth(0.14, 0.74, t) + (FLIP[2] - FLIP[1]) * smooth(0.74, 1, t);
    euler.set(rad(flip), rad(START_YAW + (NEAR_YAW - START_YAW) * go), rad(NEAR_ROLL * go));
    hold.quaternion.setFromAxisAngle(xAxis, rad(CAM_TILT) * go).multiply(qTurn.setFromEuler(euler));   // 다가오며 카메라를 마주 보게(카메라가 16° 숙이고 있음)
    hold.updateMatrixWorld(true);
  }

  // ── 원 그리기: 손끝(검지) 또는 마우스가 카세트 둘레를 돈 각도를 센다 ──
  const mouse = { x: 0, y: 0, fresh: false };
  window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.fresh = true; });
  const finger = { x: 0, y: 0, on: false };                    // 손끝 자리(조금 따라가게 해서 떨림을 줄임)
  let turned = 0, from = 0, prev = null, by = '';              // 돈 각도(+ 시계 방향) · 그리기 시작한 각도 · 직전 각도 · 지금 그리는 것(hand · mouse)
  let wound = 0, quarter = 0, grain = 0, speed = 0, still = 0; // 감은 정도 0 – 1 · 지난 1/4 바퀴 수 · 덜걱 소리까지 남은 각도 · 손 빠르기 · 감기지 않은 시간
  let spin = 0, pack = 0;                                      // 릴이 돈 각도 · 릴에 보이는 감긴 정도(조금 늦게 따라감)
  let done = false, since = 0, light = 0, lit = false;         // 다 감김 · 그 뒤 흐른 시간 · 방 불빛 0 – 1 · 불 켜지는 소리를 냈는지
  let lifted = false, settle = 0, show = 0;                    // 떠오르는 소리를 냈는지 · 멈춘 자리에 머문 시간 · 원 길이 나타난 정도
  const tip = { show: 0, shrink: 0, t: 0, rung: false };   // 안내 손
  let still05 = 1;                                             // 05 전환 영상 첫 장과 자리가 맞게, 떠나기 전에 흔들림을 줄인 정도 1 – 0

  function update(p, dt, time) {
    if (begin && p >= LOAD_AT) { begin(); begin = null; v04a.load(); v04b.load(); }
    const t = room.desk ? clamp((p - FLY[0]) / (FLY[1] - FLY[0])) : 0;
    const focus = room.desk ? smooth(FOCUS[0], FOCUS[1], p) : 0;
    room.focus = focus;
    if (t <= 0 && focus <= 0) {                                        // 아직 03(또는 그 앞)
      layer.on = patch.on = false;
      text.classList.remove('show');
      v04a.pause(); v04b.pause();
      rewind(0);
      lifted = false; settle = show = 0; prev = null; tip.show = 0;
      room.wound = room.ready = false;
      if (done || turned !== 0) {                                      // 감았던 것을 처음으로: 다시 내려오면 또 43%에서 멈춰 감는다
        done = lit = false;
        since = light = turned = from = wound = quarter = grain = speed = still = 0;
        brake.open = false;
        title.style.setProperty('--fill', '0%');
        filled.style.opacity = sub.style.opacity = '';
        if (reels.length) {                                            // 릴도 풀린 모양으로(돌아간 각도는 그대로 두고 여기부터 다시 센다)
          spin = pack = 0;
          reels.forEach((r, i) => { const size = PACK[i % 2 ? 1 : 0]; r.scale.set(size, size, r.scale.z); });
        }
      }
      return;
    }

    if (p >= TAKE) {                                                   // 05 전환 영상이 이어받음(영상 속 카세트가 같은 자리에서 날아간다). 감은 것 · 불빛은 그대로 둔다
      layer.on = patch.on = textLight.hand.on = false;
      text.classList.remove('show');
      v04a.pause(); v04b.pause();
      rewind(0);
      settle = show = 0; prev = null; tip.show = 0;
      return;
    }

    // ── 배경: 03 화면 → 흐린 방(초점이 카세트로). 다 감긴 뒤에는 불 켜진 방 ──
    since = done ? since + dt : 0;
    light = done ? lightAt(since - LIGHT_WAIT) : 0;
    if (done && since >= LIGHT_WAIT && !lit) { cue('lightsOn'); lit = true; v04b.el.currentTime = v04a.el.currentTime; }   // 두 영상의 흐름을 맞춰 두고 켠다
    if (light < 1) v04a.play(); else v04a.pause();
    if (done) v04b.play();
    room.wound = done;
    room.ready = done && since >= LIGHT_WAIT + LIGHT[LIGHT.length - 1][0] + HOLD;
    still05 = 1 - smooth(TEXT[1], TAKE - 0.005, p);
    if (focus < 1) stage.mix(room.video, light >= 1 ? v04b : v04a, focus);
    else if (p < HAND || light < 1) stage.mix(v04a, v04b, light);       // HAND부터는 05가 불 켜진 방 → 전환 영상 첫 장으로 섞는다
    stage.blur = Math.max(stage.blur, smooth(0, 0.5, focus) * (1 - smooth(0.55, 1, focus)));   // 섞이는 동안 03 화면도 조금 흐려서 초점이 옮겨 가는 것처럼

    // ── 카세트 ──
    const ready3d = !!tape && !!env.off && !!env.on;
    layer.on = t > 0 && ready3d;
    patch.on = layer.on && focus < 1;
    if (t > 0.02 && !lifted) { cue('tapeLift'); lifted = true; }
    if (t <= 0) lifted = false;
    let cx = 0, cy = 0, R = 0;
    if (layer.on) {
      scene.environment = light > 0.5 ? env.on : env.off;
      scene.environmentIntensity = 1 + (LIT_GAIN - 1) * light;
      place(t, time);
      [cx, cy] = toPx([0, 0, 0]);
      const edge = toPx([0.0511, 0, 0]);                               // 몸체 오른쪽 끝
      R = Math.hypot(edge[0] - cx, edge[1] - cy) * RING;
    }

    // ── 원 그리기 ──
    settle = layer.on && t >= 1 && Math.abs(p - STOP[1]) < 0.004 ? settle + dt : 0;
    const ready = settle > 0.4 && !done;                               // 눈앞에 멈춰 손을 받는 때
    let moved = 0;
    if (ready) {
      const source = hand.seen ? 'hand' : 'mouse';
      if (source !== by) { prev = null; by = source; finger.on = false; }
      let px = null, py = 0;
      if (hand.seen) {
        const [x, y] = hand.screen(hand.points[8]), k = finger.on ? 1 - Math.pow(0.6, dt * 60) : 1;
        finger.x += (x - finger.x) * k; finger.y += (y - finger.y) * k; finger.on = true;
        px = finger.x; py = finger.y;
      } else if (mouse.fresh) { px = mouse.x; py = mouse.y; }
      if (px !== null) {
        const dx = px - cx, dy = py - cy;
        if (Math.hypot(dx, dy) > R * DEAD) {
          const a = Math.atan2(dy, dx);
          if (prev !== null) {
            const d = Math.atan2(Math.sin(a - prev), Math.cos(a - prev));
            if (Math.abs(d) < 1) {                                     // 한 번에 크게 튄 것은 버림(손을 놓쳤다 다시 잡았을 때)
              if (turned === 0) from = prev;
              const full = Math.PI * 2 * TURNS, was = turned;
              turned = Math.min(Math.max(turned + d, -full), full);
              moved = Math.abs(turned - was);
            }
          }
          prev = a;
        } else prev = null;
      }
    } else { prev = null; by = ''; finger.on = false; }
    mouse.fresh = false;

    if (ready) {
      wound = Math.abs(turned) / (Math.PI * 2 * TURNS);
      grain += moved;
      if (grain > Math.PI / 7) { cue('reel'); grain = 0; }             // 릴이 덜걱거리는 소리: 손이 돈 만큼
      const q = Math.floor(wound * 4 * TURNS + 0.001);
      if (q > quarter && q < 4 * TURNS) {                              // 1/4 바퀴마다 틱 + 작은 고리(호의 머리 자리)
        cue('tapeTick');
        hud.ping(cx + Math.cos(from + turned) * R, cy + Math.sin(from + turned) * R);
      }
      quarter = Math.max(quarter, q);
      still = moved > 0.004 ? 0 : still + dt;
      if (wound >= 1) {                                                // 다 감김
        done = true;
        brake.open = true;
        cue('tapeDone');
        hud.ripple(...toPx(REEL_MID));
      }
    } else still = 0;
    speed += ((dt > 0 ? moved / dt : 0) - speed) * (1 - Math.pow(0.75, dt * 60));
    rewind(ready ? clamp(speed / 7) : 0);
    if (reels.length) {                                                // 릴은 손이 돈 만큼 조금 늦게 따라 돈다
      const to = turned * GEAR, step = (to - spin) * (1 - Math.pow(0.8, dt * 60));
      spin += step;
      pack += ((done ? 1 : wound) - pack) * (1 - Math.pow(0.85, dt * 60));
      reels.forEach((r, i) => {
        r.rotateZ(i < 2 ? -step : step);                               // 뒷면(B) 릴은 같은 릴을 뒤에서 본 것이라 반대로
        const size = PACK[0] + (PACK[1] - PACK[0]) * (i % 2 ? 1 - pack : pack);   // 0 · 2 = 왼쪽 릴(감기는 쪽), 1 · 3 = 오른쪽 릴(풀리는 쪽)
        r.scale.set(size, size, r.scale.z);
      });
    }

    // ── 글 · 글자 빛: REWIND IT은 감은 만큼 왼쪽부터 채워지고, 불이 들어올 때 같이 떨며 다 켜진다 ──
    const titled = room.desk && p >= TEXT[0] && p < TEXT[1];
    text.classList.toggle('show', titled);
    const hint = hand.live ? 'DRAW TWO CIRCLES' : 'CAMERA OFF  ·  DRAW TWO CIRCLES WITH THE MOUSE';
    if (sub.textContent !== hint) sub.textContent = hint;
    sub.style.opacity = done ? 0 : '';
    title.style.setProperty('--fill', `${(done ? 1 : wound) * 103}%`);
    filled.style.opacity = done && since >= LIGHT_WAIT && light < 1 ? Math.max(light, 0.1) : '';
    if (titled) textLight.scene.r = 0;                                 // CRT 화면 빛은 흐린 그림이 되며 꺼진다
    textLight.hand.on = ready && hand.seen;
    textLight.hand.x = finger.x; textLight.hand.y = finger.y; textLight.hand.big = false;

    // ── 원 길 · 손 표시 · 안내 손 ──
    show = toward(show, ready ? 1 : 0, dt / 0.3);
    if (layer.on) hud.circle(cx, cy, R, from, turned, done ? 1 : wound, show);
    if (ready && hand.seen) hud.marker(finger.x, finger.y);
    // 안내 손: 멈추고 1초 뒤(손이 안 보이고 아직 그리지 않았으면), 그 뒤로는 3초 동안 감기지 않으면 나타나 원을 그려 보인다.
    // 감기 시작하면 사라진다(내 손이 잡혀 있으면 손 표시로 줄어들며)
    if (ready && hand.live && still > (hand.seen || turned !== 0 ? 3 : 1)) { tip.show = Math.min(tip.show + dt / 0.3, 1); tip.shrink = 0; if (!tip.rung) { cue('ding'); tip.rung = true; } }
    else if (tip.show > 0 && ready && hand.seen) { tip.shrink += dt / 0.4; if (tip.shrink >= 1) tip.show = 0; }
    else tip.show = Math.max(tip.show - dt / 0.3, 0);
    if (tip.show <= 0) { tip.shrink = 0; tip.rung = false; tip.t = 0; }
    else {
      tip.t = (tip.t + dt / 2) % 1;
      hud.guideCircle(cx, cy, R, 0.26 * window.innerHeight, tip.t, tip.show, tip.shrink, [finger.x, finger.y]);
    }
  }

  return { update };
}
