// 02 → 03 문이 열림 (28.0 – 28.45%, V23) + 03 방 안의 CRT (28 – 36%)
// 상패가 다 흩어지면 0.4초에 걸쳐 검게 꺼지고, 문이 닫힌 검은 화면(V23 첫 장)이 그대로 이어받는다
// → 문이 오른쪽으로 밀려 열림(스크롤을 따르되 제 속도보다 빠르지 않게) → 문 앞에서 본 방(멈춤 28.8%)
// → 29.15%를 넘으면 V03a가 제 속도로 재생되며 책상 앞까지 걸어 들어감(약 2초) → 책상 앞(V03b 반복 4초) · HELLO?
// → 34%에서 멈춤(브레이크). 손바닥을 비추면 CRT가 내 쪽으로 돌아서며 1 m까지 다가와 켜지고, 굽은 유리에 내 얼굴이 나온다
// → 풀린 뒤 스크롤하면(34.3 – 35.7%) CRT는 제자리로 물러나 정면을 보고, 화면 속 얼굴이 빠져나와 오른쪽 아래 거울 창이 된다.
// → 깨운 뒤 32.2% 위로 되돌아가면 CRT는 다시 꺼지고, 내려오면 또 손바닥을 비춰야 한다.
// → 36%부터는 04(js/scene04.js)가 배경을 이어받는다: 방 영상이 흐린 방으로 섞이는 만큼(room.focus) CRT는 그 속 흐린 그림으로 녹아 사라진다.
// 겹: 방 영상(뒤) → 빛 판 → CRT(M6, 실시간 3D). 마우스를 따라 밀리던 앞 겹 그림(I03)은 뺐다(11-29, 움직임이 어색해서).
// CRT는 영상에 없어서(그림자만 있음) 블렌더와 같은 카메라로 방 안 제자리에 얹는다.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { glb } from './loaders.js';
import { cue, roomTone } from './audio.js';

const LOAD_AT = 0.12;              // 01 창문 앞(12%)에 오면 이 장면의 재료를 읽기 시작
const BROKEN = 0.2798;             // 상패가 다 흩어진 자리: 여기서 검게 꺼지기 시작
const DARK = 0.4;                  // 검게 꺼지는 시간(초)
const VEIL = 0.25;                 // 문 영상이 이어받은 뒤 검정이 걷히는 시간(초)
const DOOR = [0.2805, 0.2845];     // 문이 스크롤을 따라 열리는 구간
const ENTER = 0.2915;              // 이 자리를 넘으면 걸어 들어감
const STOP = [0.322, 0.34];        // 32.2%까지 스크롤하면 34%로 알아서 가서 멈춤(손바닥을 비추면 풀림)
const AWAY = [0.343, 0.357];       // 풀린 뒤: CRT가 제자리로 물러나고 얼굴이 거울 창으로
const LEAVE = 0.358;               // 여기를 넘으면 HELLO?를 지운다(04 제목이 같은 자리에 뜬다)
const FPS = 30;                    // 영상 제 속도(초당 장 수)
const DOOR_END = 29;               // V23 마지막 장(30장) = V03a 첫 장
const WALK_END = 60;               // V03a 마지막 장(61장) = V03b 첫 장

const FOV = 45;                    // 방 영상을 찍은 카메라의 세로 시야각(블렌더와 같은 값)
const VIDEO_ASPECT = 16 / 9;
const CRT_AT = [0, 0.85, -3.48];   // 책상 위 CRT 자리(m, 블렌더 방 세트의 M6B)
const CRT_TURN = 22;               // 꺼진 채 22° 틀어져 있음
const NEAR = [0.3, 0.02, -1.3];    // 손바닥을 비추면 다가오는 자리(카메라 기준 m): 화면 유리가 카메라 앞 1 m쯤, 제목을 가리지 않게 오른쪽
const TILT = 15;                   // 마우스를 따라 CRT가 기우는 최대 각도(02 물체와 같은 값)
const SCAN = 1;                    // 손바닥을 이만큼 비추고 있으면 켜짐(초)
const SCREEN_ASPECT = 0.484 / 0.32;   // CRT 화면 가로 · 세로
const ENV = 1.5;                   // CRT에 닿는 방 빛 세기
const GLASS = 0.3;                 // 유리에 비치는 방 빛의 세기(몸체는 1). 그대로 두면 천장 등이 유리에 희고 큰 얼룩으로 비쳐, 걸어 들어가는 내내 유리 위를 미끄러진다. 블렌더에서 CRT를 넣고 뽑은 장면에는 그 얼룩이 없다

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const toward = (v, to, step) => (v < to ? Math.min(v + step, to) : Math.max(v - step, to));
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const rad = THREE.MathUtils.degToRad;

// CRT 화면: 굽은 유리 위에 웹캠 속 나를 흑백 주사선으로. 켜질 때는 가운데 한 줄이 밝게 켜졌다가 위아래로 벌어진다
const SCREEN_GLSL = /* glsl */`
  #ifdef USE_EMISSIVEMAP
    vec2 sUv = vEmissiveMapUv;                                        // 유리 위 자리(왼쪽 위가 0, 0)
    float roll = sin(sUv.y * 9.0 - uTime * 1.7);                      // 천천히 흘러내리는 띠
    vec2 cUv = sUv;
    cUv.x += sin(sUv.y * 46.0 + uTime * 2.3) * 0.0022 + roll * 0.0015;   // 일렁임
    cUv = (vec2(1.0 - cUv.x, cUv.y) - 0.5) * uFit + 0.5;              // 거울처럼 좌우를 뒤집고, 화면을 꽉 채우게 자름
    float face = dot(texture2D(emissiveMap, cUv).rgb, vec3(0.299, 0.587, 0.114));
    face = smoothstep(0.04, 0.92, face);                              // 흑백 · 대비
    float snow = fract(sin(dot(floor(sUv * vec2(240.0, 160.0)) + floor(uTime * 24.0) * 7.13, vec2(12.9898, 78.233))) * 43758.5453);
    float pic = mix(0.07 + 0.13 * snow, face, uHas * uFace);          // 카메라가 없거나 얼굴이 빠져나가면 지직거리는 빈 화면
    float fine = 1.0 - smoothstep(0.2, 0.45, fwidth(sUv.y) * 150.0);  // 멀어서 줄이 뭉개질 때는 주사선을 뺀다
    pic *= 1.0 - 0.22 * fine * (0.5 - 0.5 * sin(sUv.y * 942.48));     // 주사선 150줄
    pic *= 0.92 + 0.08 * roll;
    vec2 rim = abs(sUv - 0.5) * 2.0;
    pic *= 1.0 - 0.5 * pow(max(rim.x, rim.y), 5.0);                   // 가장자리는 어둡게
    float gate = step(abs(sUv.y - 0.5), 0.5 * smoothstep(0.0, 0.55, uOn) + 0.004) * step(abs(sUv.x - 0.5), 0.5 * smoothstep(0.0, 0.2, uOn));
    float flash = (1.0 - smoothstep(0.1, 0.6, uOn)) * 1.6 * uFlash;   // 켜질 때만 번쩍(꺼질 때는 한 줄로 오므라들며 꺼짐)
    totalEmissiveRadiance = vec3(0.86, 0.95, 1.0) * (pic + flash) * gate * step(0.001, uOn) * 1.15;
  #endif
`;

export function createScene03(stage, textLight, scroll, hand, hud) {
  // 이 장면의 재료(영상 · 모델 · 빛 지도)는 01 창문 앞에 오면 읽기 시작한다(처음부터 다 받으면 앞 장면이 늦게 뜸). begin()을 부르면 go가 풀려 읽는다
  let begin = null;
  const go = new Promise((ok) => { begin = ok; });
  const v23 = stage.video('assets/video/V23.mp4', { lazy: true });                     // 문 열림 · 30장
  const v03a = stage.video('assets/video/V03a.mp4', { lazy: true });                   // 방 들어오기 · 61장
  const v03b = stage.video('assets/video/V03b.mp4', { loop: true, lazy: true });       // 책상 앞 · 반복 4초
  const text = document.querySelector('#s03'), title = text.querySelector('.title'), sub = text.querySelector('.sub');
  const brake = scroll.brake(STOP[0], STOP[1]);
  // 04와 주고받는 것. desk: 책상 앞에 있음(04가 시작해도 됨) · focus: 04가 넣는 값, 방이 흐린 04 화면으로 넘어간 정도 0 – 1
  // 05(js/scene05.js)가 넣는 것. leave: 05로 떠나는 정도 0 – 1(거울 창이 사라짐) · gone: 전환 영상이 이어받음(손 추적을 쉼) · white: 빛 화면이 화면을 덮은 정도 0 – 1(방 기계음이 잦아듦)
  // 06(js/scene06.js)이 넣는 것. hands: 06에서 다시 손을 받음(손 추적을 다시 돌림) · mirror: 06에서 거울 창이 보이는 정도 0 – 1
  // 06 → 07(js/scene67.js)이 넣는 것. away: 배경을 넘겨받음(06은 손을 뗀다) · outside: 창밖으로 나간 정도 0 – 1(방 기계음이 잦아듦)
  const room = { video: v03b, desk: false, focus: 0, leave: 0, gone: false, white: 0, hands: false, mirror: 0, away: false, outside: 0, up: false };
  let next = false;              // 04가 배경을 이어받았는가
  let dark = 0, veil = 1;        // 02가 검게 꺼진 정도 · 방 영상 위에 남은 검정
  let door = 0, walk = 0;        // 지금 보이는 장: 문(V23) · 걸어 들어감(V03a)
  let slid = false, settle = 0;  // 문 소리를 냈는지 · 책상 앞에 자리 잡은 정도 0 – 1
  let lit = false;               // 손바닥을 비춰 CRT를 깨웠는가(멈춤 자리 위로 되돌아가면 다시 꺼진다)
  let scan = 0, come = 0, on = 0, powered = false, ready = false;   // 손바닥 훑은 정도 · 다가온 정도 · 화면이 켜진 정도
  const tip = { show: 0, shrink: 0, t: 0, idle: 0, rung: false };   // 안내 손

  // ── CRT(실시간 3D) ──
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, VIDEO_ASPECT, 0.05, 30);
  const layer = stage.layer(scene, camera);
  stage.renderer.localClippingEnabled = true;
  // 빛: CRT 자리에서 본 방 전체(블렌더에서 뽑은 방 빛 지도). 그림 가운데가 책상 쪽(-Z)이 되게 돌린다
  go.then(() => new HDRLoader().loadAsync('assets/img/M6_room.hdr')).then((map) => {
    map.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = map;
    dimGlass();
  });
  scene.environmentRotation.y = Math.PI / 2;
  scene.environmentIntensity = ENV;
  // 유리만 방 빛을 약하게 받는다. 장면 빛 지도의 세기는 재질마다 바꿀 수 없어서, 유리 재질에는 같은 지도를 따로 걸고 세기를 낮춘다(빛 지도와 모델 중 늦게 온 쪽에서 부름)
  const panes = [];
  const dimGlass = () => {
    for (const m of panes) { m.envMap = scene.environment; m.envMapRotation.y = Math.PI / 2; m.envMapIntensity = ENV * GLASS; m.needsUpdate = true; }
  };

  // 카메라 길: 문 앞(고정) · 걸어 들어가는 61장 · 책상 앞. 블렌더 카메라를 그대로 옮긴 표
  let path = null;
  go.then(() => fetch('assets/data/CAM_V03.json')).then((r) => r.json()).then((json) => { path = json; });

  const hold = new THREE.Group(), turn = new THREE.Group();   // hold: 자리 + 마우스 기울임 · turn: 향한 쪽
  const pivot = new THREE.Vector3(), at = new THREE.Vector3(...CRT_AT);
  hold.add(turn); scene.add(hold);
  const cut = new THREE.Plane();                               // 문에 가린 쪽은 그리지 않음
  // 화면에 넣는 값: 웹캠 그림 맞춤 · 켜진 정도 · 얼굴이 남은 정도 · 카메라가 있는가
  const glass = { uTime: { value: 0 }, uOn: { value: 0 }, uFlash: { value: 1 }, uFace: { value: 1 }, uHas: { value: 0 }, uFit: { value: new THREE.Vector2(1, 1) } };
  const webcam = new THREE.VideoTexture(hand.video);
  webcam.colorSpace = THREE.SRGBColorSpace; webcam.flipY = false;
  let crt = null, tube = null, solid = 1;
  const skins = [];                                            // CRT 재질들(04로 넘어갈 때 녹여 없앤다)
  go.then(() => glb(stage.renderer).loadAsync('assets/models/M6.glb')).then(({ scene: root }) => {
    // 기울이는 축은 CRT 한가운데(화면 높이, 몸체 깊이의 가운데)
    tube = root.getObjectByName('screen');
    const body = new THREE.Box3().setFromObject(root.getObjectByName('body')), screen = new THREE.Box3().setFromObject(tube);
    pivot.set(0, (screen.min.y + screen.max.y) / 2, (body.min.z + body.max.z) / 2);
    root.position.copy(pivot).negate();
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material.clippingPlanes = [cut];
      o.material.transparent = true;                                   // 불투명도 1이면 보이는 것은 그대로. 중간에 바꾸면 셰이더를 다시 만드느라 멈칫해서 처음부터 켜 둔다
      skins.push(o.material);
      for (const v of Object.values(o.material)) if (v && v.isTexture) stage.renderer.initTexture(v);
      if (o !== tube && o.parent !== tube) return;
      o.material.emissive.set(0xffffff);                               // 화면: 웹캠 그림이 유리에서 빛난다
      panes.push(o.material);
      o.material.emissiveMap = webcam;
      o.material.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, glass);
        sh.fragmentShader = 'uniform float uTime, uOn, uFlash, uFace, uHas;\nuniform vec2 uFit;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', SCREEN_GLSL);
      };
    });
    if (scene.environment) dimGlass();
    turn.add(root);
    crt = root;
  });

  // 빛 판: 켜진 화면 빛이 책상 위에 번진다(책상 윗면 바로 위에 눕힌 판)
  const dot = document.createElement('canvas'); dot.width = dot.height = 128;
  const dg = dot.getContext('2d'), soft = dg.createRadialGradient(64, 64, 0, 64, 64, 64);
  soft.addColorStop(0, 'rgba(255,255,255,1)'); soft.addColorStop(0.4, 'rgba(255,255,255,0.35)'); soft.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = soft; dg.fillRect(0, 0, 128, 128);
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.62).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dot), color: 0xbfe2ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
  spill.position.set(0.02, 0.775, -3.63);                      // 책상 윗면(앞 끝 z = -3.32)을 벗어나지 않게
  spill.renderOrder = -1;
  scene.add(spill);
  // 먼지: 화면 빛을 받아 보이는 알갱이, 천천히 떠오름
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const motes = Array.from({ length: 70 }, () => [-0.75 + rnd() * 1.3, 0.8 + rnd() * 0.75, -3.4 + rnd() * 1.2, 0.01 + rnd() * 0.03]);
  const dustGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(motes.flatMap(([x, y, z]) => [x, y, z]), 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: spill.material.map, color: 0xd6ecff, size: 0.009, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // ── 마우스: 깨운 뒤에는 CRT가 마우스를 따라 최대 15° 기운다(천천히 따라감) ──
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const over = (e) => {                                                // 마우스가 CRT 위에 있는가
    if (!crt || !ready || lit) return false;
    ray.setFromCamera(ndc.set(e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / window.innerHeight * 2), camera);
    return ray.intersectObject(crt, true).length > 0;
  };
  window.addEventListener('pointermove', (e) => {
    mouse.tx = e.clientX / window.innerWidth * 2 - 1; mouse.ty = e.clientY / window.innerHeight * 2 - 1;
    document.body.style.cursor = over(e) ? 'pointer' : '';
  });
  document.documentElement.addEventListener('pointerleave', () => { mouse.tx = mouse.ty = 0; });
  // 카메라를 못 쓸 때를 위해: CRT를 눌러도 손바닥을 비춘 것으로 친다
  window.addEventListener('click', (e) => { if (over(e)) { wake(e.clientX, e.clientY); document.body.style.cursor = ''; } });

  // CRT를 깨운다(x, y: 손 자리 · 화면 px). 브레이크가 풀리고 CRT가 돌아서며 다가온다
  function wake(x, y) {
    if (lit) return;
    lit = true;
    brake.open = true;
    hud.ripple(x, y);
    cue('crtTurn');
  }

  const edge = new THREE.Vector3(), spot = new THREE.Vector3(), side = new THREE.Vector3(), nearAt = new THREE.Vector3(), homeAt = new THREE.Vector3();
  const qHome = new THREE.Quaternion(), qNear = new THREE.Quaternion(), qTube = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0), look = new THREE.Matrix4();
  const toPx = (v) => { v.project(camera); return [(v.x + 1) / 2 * window.innerWidth, (1 - v.y) / 2 * window.innerHeight]; };

  // 카메라 · 문 · CRT 자리를 맞춘다. near: 카메라 앞으로 다가온 정도 0 – 1
  function place(dt, desk, near) {
    // 카메라: 지금 화면에 올라와 있는 영상 장과 같은 자리(영상과 CRT가 한 장도 어긋나지 않게)
    const pose = stage.showing === v03b || next ? path.walk[WALK_END] : stage.showing === v03a ? path.walk[Math.min(Math.max(v03a.at, 0), WALK_END)] : path.door;
    camera.position.set(pose[0], pose[1], pose[2]);
    camera.quaternion.set(pose[3], pose[4], pose[5], pose[6]);
    // 영상은 화면을 꽉 채우게 잘리므로(가로가 긴 화면에서는 위아래가 잘림) 시야각을 그만큼 줄인다
    const aspect = window.innerWidth / window.innerHeight, half = Math.tan(rad(FOV / 2));
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half * Math.min(VIDEO_ASPECT / aspect, 1)));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // 문: 문 끝(영상 속 가로 자리)의 오른쪽은 아직 문에 가려 있다
    const open = stage.showing === v23 ? path.doorEdge[Math.min(Math.max(v23.at, 0), DOOR_END)] : 1;
    const x = open >= 1 ? 50 : (open * 2 - 1) * half * VIDEO_ASPECT;                 // 문 끝 방향(카메라 기준 가로 기울기)
    edge.set(-1, 0, -x).normalize().applyQuaternion(camera.quaternion);
    cut.setFromNormalAndCoplanarPoint(edge, camera.position);

    // 마우스
    const follow = 1 - Math.pow(1 - 0.06, dt * 60);
    mouse.x += (mouse.tx - mouse.x) * follow;
    mouse.y += (mouse.ty - mouse.y) * follow;
    settle = toward(settle, desk ? 1 : 0, dt / 0.6);
    const stay = 1 - smooth(0, 0.45, room.focus);                                    // 04로 넘어가면(녹아 사라지기 전에) 마우스를 따르지 않고, 흐린 영상 속 CRT와 같은 자세(정면 0°)로 선다
    const s = ease(settle) * stay;

    // CRT 제자리: 책상 위에 22° 틀어져 있다가, 한 번 깨운 뒤에는 나를 정면으로 본다
    const facing = Math.atan2(camera.position.x - at.x, camera.position.z - at.z);
    qHome.setFromAxisAngle(yAxis, rad(CRT_TURN) + (facing * stay - rad(CRT_TURN)) * ease(come));
    homeAt.copy(pivot).applyQuaternion(qHome).add(at);
    // 다가온 자리: 화면이 카메라를 마주 봄
    nearAt.set(...NEAR).applyQuaternion(camera.quaternion).add(camera.position);
    qNear.setFromRotationMatrix(look.lookAt(camera.position, nearAt, camera.up));
    hold.position.lerpVectors(homeAt, nearAt, near);
    hold.position.y += Math.sin(near * Math.PI) * 0.04;                              // 살짝 떠올랐다 내려앉으며 옴
    turn.quaternion.slerpQuaternions(qHome, qNear, near);
    const tilt = TILT * s * ease(come);                                              // 손바닥을 비춰 깨우기 전에는 마우스를 따라 기울지 않는다(꺼진 채 가만히). 깨어나 다가오면서부터 따른다
    // 위아래로 숙이는 것은 내 앞에 떠 있을 때만. 데크 위 제자리에서는 좌우로만 돌아본다(바닥이 데크에서 들리거나 파고들지 않게)
    hold.rotation.set(rad(mouse.y * tilt) * near, rad(mouse.x * tilt), 0);
    hold.updateMatrixWorld(true);
  }

  function update(p, dt, time) {
    if (begin && p >= LOAD_AT) { begin(); begin = null; v23.load(); v03a.load(); v03b.load(); }
    // 깨운 뒤 멈춤 자리 위(브레이크가 잡기 시작하는 32.2% 앞)로 되돌아가면 처음으로: CRT가 꺼져 제자리로 돌아가고, 다시 내려오면 또 34%에서 멈춰 손바닥을 비춘다
    if (lit && p < STOP[0]) { lit = false; brake.open = false; }
    // ── 02 끝: 검게 꺼짐. 되돌아올 때는 문이 다 닫힌 뒤에 다시 밝아진다 ──
    if (p >= BROKEN) dark = Math.min(dark + dt / DARK, 1);
    else if (door <= 0) dark = Math.max(dark - dt / DARK, 0);
    v23.frame(door);
    v03a.frame(walk);
    if (dark < 1) {                                                    // 아직 02(또는 그 앞)
      stage.black = Math.max(stage.black, dark);
      stage.blur = 0;
      veil = 1; slid = false; settle = 0; scan = come = on = 0; ready = false;
      layer.on = textLight.hand.on = false;
      room.desk = next = false;
      text.classList.remove('show');
      hand.update(time, false);
      hud.mirror(0);
      roomTone(0);
      return;
    }

    // ── 여기부터 배경은 방 영상 ──
    stage.blank = false;
    textLight.steady = true;                                           // 창 불빛 떨림 없음

    // 문은 스크롤을 따르되 제 속도보다 빨리 움직이지 않는다. 방 안에 있는 동안은 열린 채
    const step = FPS * dt * (p < BROKEN ? 3 : 1);                      // 02 쪽으로 멀리 되돌아갔으면 빨리 닫고 비켜 준다
    const doorTo = walk > 0 ? DOOR_END : clamp((p - DOOR[0]) / (DOOR[1] - DOOR[0])) * DOOR_END;
    if (doorTo > door && door <= 4 && !slid) { cue('door'); slid = true; }   // 문이 밀리기 시작(5번째 장부터 움직임)
    if (door <= 0) slid = false;
    door = toward(door, doorTo, step);
    // 걸어 들어감: 지점을 넘으면 제 속도로 책상 앞까지, 되돌아오면 제 속도로 문 앞까지(CRT가 제자리로 돌아간 뒤에)
    walk = toward(walk, p >= ENTER && door >= DOOR_END ? WALK_END : come > 0 ? walk : 0, step);

    const desk = walk >= WALK_END;
    next = desk && room.focus > 0;                                     // 04가 방 영상을 흐린 방으로 섞는 중(또는 다 넘어감): 배경은 04가 건다
    if (desk) {
      if (!next) stage.show(v03b, 0);
      v03b.play();
    } else {
      stage.show(walk > 0 ? v03a : v23, stage.showing === v03b ? 0.12 : 0);  // 책상 앞을 떠날 때만 짧게 겹쳐서 바꿈
      v03b.pause();
      if (walk < WALK_END - 8 && v03b.el.currentTime > 0) v03b.el.currentTime = 0;   // 다음에 처음 장부터 이어지게 되감아 둠
    }

    // 방 영상이 걸리기 전에는 검게 둔다(영상이 아직 안 읽혔을 때 앞 장면이 비치지 않게)
    const ours = next || stage.showing === v23 || stage.showing === v03a || stage.showing === v03b;
    veil = ours ? Math.max(veil - dt / VEIL, 0) : 1;
    stage.black = veil;

    // ── 손바닥 → CRT ──
    const here = desk && p >= ENTER;                                   // 책상 앞에 있음(되돌아 나가는 중이 아님)
    room.desk = here;
    ready = here && settle >= 1;                                       // 손바닥을 받는 때
    hand.update(time, here && (!room.gone || room.hands));
    const W = window.innerWidth, H = window.innerHeight, hx = hand.x * W, hy = hand.y * H;
    if (ready && !lit) {
      scan = clamp(scan + (hand.seen && hand.open ? dt / SCAN : -dt / 0.4));
      if (scan >= 1) wake(hx, hy);
    } else scan = 0;
    come = toward(come, lit && here ? 1 : 0, dt / 1.4);                // 돌아서며 다가오는 데 1.4초
    if (come > 0.55 && lit && here && !powered) { cue('crtOn'); powered = true; }
    if (come <= 0) powered = false;
    on = toward(on, powered && here ? 1 : 0, dt / (powered && here ? 0.9 : 0.35));
    const away = lit ? smooth(AWAY[0], AWAY[1], p) : 0;                 // 풀린 뒤 스크롤: 제자리로 물러남
    const near = ease(come) * (1 - away);

    // CRT · 방 흐리기
    // 04로 넘어가면 방이 흐려진 뒤쪽 절반 동안, 또렷한 CRT가 흐린 영상 속 CRT 그림으로 녹아든다
    const fade = 1 - smooth(0.45, 1, room.focus);
    if (crt && fade !== solid) {
      for (const m of skins) m.opacity = fade;
      solid = fade;
    }
    layer.on = ours && !!crt && !!path && !!scene.environment && fade > 0.001;
    stage.blur = near;                                                 // CRT가 다가오면 뒤 방은 흐려진다
    let screenAt = null, screenWide = 0;
    if (layer.on) {
      place(dt, desk, near);
      glass.uTime.value = time;
      glass.uOn.value = on;
      glass.uFlash.value = powered && here ? 1 : 0;
      glass.uFace.value = 1 - away;
      glass.uHas.value = hand.live ? 1 : 0;
      if (hand.live) {                                                 // 웹캠 그림을 화면에 꽉 채우게 자름
        const cam = hand.video.videoWidth / hand.video.videoHeight;
        glass.uFit.value.set(Math.min(SCREEN_ASPECT / cam, 1), Math.min(cam / SCREEN_ASPECT, 1));
      }
      spill.material.opacity = on * 0.22 * fade;
      dust.material.opacity = on * 0.5 * fade;
      if (on > 0) {
        const pos = dustGeo.attributes.position;
        motes.forEach((m, i) => { m[1] += m[3] * dt; if (m[1] > 1.55) m[1] = 0.8; pos.setY(i, m[1]); });
        pos.needsUpdate = true;
      }
      // CRT 화면이 화면(px)에서 놓인 자리와 폭
      tube.getWorldPosition(spot);                                     // 화면 한가운데
      side.set(0.242, 0, 0).applyQuaternion(tube.getWorldQuaternion(qTube)).add(spot);   // 화면 오른쪽 끝
      screenAt = toPx(spot); screenWide = Math.abs(toPx(side)[0] - screenAt[0]) * 2;
    }

    // ── 글 · 글자 빛 ──
    text.classList.toggle('show', (here || (desk && come > 0)) && p < LEAVE);
    const hint = hand.live ? 'SHOW YOUR PALM' : 'CAMERA OFF  ·  CLICK THE SCREEN';
    if (sub.textContent !== hint) sub.textContent = hint;
    sub.style.opacity = lit ? 0 : '';                                  // 깨운 뒤에는 안내 한 줄을 지운다
    // 손이 잡히면 손이 빛(편 손바닥은 반경 1.5배). CRT가 켜지면 CRT 화면이 장면 빛이 되어 CRT에 가까운 글자부터 켜진다
    textLight.hand.on = ready && !lit && hand.seen;
    textLight.hand.x = hx; textLight.hand.y = hy; textLight.hand.big = hand.open;
    if (screenAt && on > 0) {
      const box = title.getBoundingClientRect();
      const far = Math.hypot(screenAt[0] - box.left, Math.max(Math.abs(screenAt[1] - box.top), Math.abs(screenAt[1] - box.bottom)));
      textLight.scene.x = screenAt[0]; textLight.scene.y = screenAt[1];
      textLight.scene.r = on * far * 2.1;
    } else textLight.scene.r = 0;

    // ── 손 표시 · 안내 손 · 거울 창 ──
    if (ready && !lit && hand.seen) {
      hud.marker(hx, hy);
      if (scan > 0) {
        // 손 뼈대는 손 표시 둘레에 그린다. 손이 카메라에 너무 가까워도 화면 높이의 42%를 넘지 않게 줄임
        const pts = hand.points.map(hand.screen), ys = pts.map((q) => q[1]), tall = Math.max(...ys) - Math.min(...ys);
        const k = Math.min(0.42 * H / Math.max(tall, 1), 1);
        hud.scan(pts.map(([x, y]) => [hx + (x - hx) * k, hy + (y - hy) * k]), scan);
      }
    }
    // 안내 손: 멈추고 1초 뒤(손이 안 보이면) CRT 앞에 나타나 2초마다 시범을 보이고, 내 손이 잡히면 0.4초 동안 손 표시로 줄어들며 사라진다
    tip.idle = ready && !lit && hand.live && !hand.seen ? tip.idle + dt : 0;
    if (tip.idle > 1) { tip.show = Math.min(tip.show + dt / 0.3, 1); tip.shrink = 0; if (!tip.rung) { cue('ding'); tip.rung = true; } }
    else if (tip.show > 0 && ready && !lit && hand.seen) { tip.shrink += dt / 0.4; if (tip.shrink >= 1) tip.show = 0; }
    else { tip.show = Math.max(tip.show - dt / 0.3, 0); }
    if (tip.show <= 0) { tip.shrink = 0; tip.rung = false; tip.t = 0; }
    else {
      tip.t = (tip.t + dt / 2) % 1;
      if (screenAt) hud.guide(screenAt[0], screenAt[1] + 0.02 * H, 0.3 * H, tip.t, tip.show, tip.shrink, [hx, hy]);
    }
    if (here && room.mirror > 0) hud.mirror(room.mirror, hand, null, time);   // 06: 제자리에서 옅어졌다 다시 나타남
    else hud.mirror(lit && here && !room.gone ? away * ease(come) * (1 - room.leave) : 0, hand, screenAt && [screenAt[0], screenAt[1], screenWide], time);

    roomTone(door / DOOR_END * (0.5 + 0.5 * walk / WALK_END) * (1 - room.white) * (1 - room.outside));          // 문이 열리며 방 안 기계음이 커지고, 들어가면 더 가까워짐
  }

  return { update, room };
}
