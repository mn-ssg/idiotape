// 07 도시에 불 (80 – 92%) · 아파트 앞 70 m에 멈춰, 손바닥으로 도시 위를 쓸면 지나간 건물에 불이 켜진다
// 카메라는 06 → 07(js/scene67.js)이 데려다 놓은 자리(와이어프레임 F: 아파트 앞 70 m · 높이 42 m · 12° 내려다봄) 그대로. 아파트(M9)는 실시간 3D,
// 그 뒤 도시는 영상 판: 같은 카메라로 뽑은 꺼진 도시(V07a) · 켜진 도시(V07b) 반복 영상 둘을 같은 시간으로 돌리고, 건물 번호 지도(I07)로 건물마다 따로 섞는다.
// → 80%까지 스크롤하면 84.5%로 알아서 가서 멈춤(브레이크). 편 손바닥(카메라가 꺼져 있으면 마우스)으로 도시 위를 쓸면 손이 지나간 건물이 닿은 자리부터 번지듯 켜진다
// → 켜진 만큼 CITY POWER가 차고, 다 차면 남은 건물이 가운데부터 차례로 켜지며 화면 가운데에서 큰 물결. 아파트 빛 지도도 켜진 도시로 바뀐다. 브레이크가 풀린다
// → 80% 위로 되돌아가면 불이 꺼지고 처음으로. 다시 내려오면 또 멈춰 켤 수 있다
// → 다 켜진 뒤 84.5%를 지나면 07 → 08(js/scene78.js)로: 둘러보던 고개가 정면으로 돌아오고 글 · 게이지가 사라진 뒤, 배경을 전환 영상이 이어받는다(room.up). 되돌아오면 켜진 도시 그대로
// 화려한 효과(12-01 · '내가 도시에 불빛을 주는 느낌'): 손바닥이 빛 덩어리가 되어 그 둘레 창이 먼저 밝아지고, 손에서 빛줄기가 뻗고, 청록 → 자홍 빛 꼬리가 남는다.
//   건물에 불이 붙을 때는 닿은 자리에서 밝은 물결이 건물을 타고 번지고 빛기둥이 하늘로 솟으며, 작은 충격파 고리와 잡음이 인다. 다 켜지면 화면 가운데에서 빛줄기 · 큰 충격파 · 글리치가 한꺼번에 터진다.
//   빛줄기 · 충격파 · 글리치 셰이더는 js/stage.js(깃허브에서 가져온 것: Erkaman/glsl-godrays · pmndrs/postprocessing · three.js DigitalGlitch)
// 마우스로 둘러보기(좌우 4° · 위아래 3°): 영상을 세로 화각 54°로 넉넉히 뽑아 둔 만큼만 고개를 돌린다(LOOK를 [0, 0]으로 두면 꺼짐)
// 영상 판 자리 · 건물 이름과 번호 · 빛 지도는 재료 assets/data/DT_V07.json 그대로.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { cue } from './audio.js';
import { LEAVE } from './scene78.js';

const LOAD_AT = 0.66;              // 06 TV 앞(66%)에 오면 이 장면의 재료를 읽기 시작
const STOP = [0.80, 0.845];        // 80%까지 스크롤하면 84.5%로 알아서 가서 멈춤(도시가 다 켜지면 풀림)
const TEXT = [0.806, LEAVE[0] + 0.0004];   // LIGHT IT UP이 떠 있는 구간(하늘로 오르기 시작하면 사라진다)
const BACK = 0.80;                 // 이 위로 되돌아가면 켠 불이 꺼지고 처음으로(브레이크가 잡기 시작하는 자리)
const LOOK = [4, 3];               // 마우스로 둘러보기: 좌우 · 위아래 최대 각도(도)
const LOOK_FOLLOW = 0.05;          // 고개가 마우스를 따라가는 빠르기(매 프레임 남은 각도의 5%: 휙 돌지 않고 천천히)
const BRUSH = 0.07;                // 손바닥이 쓸고 가는 폭의 절반(화면 높이 기준)
const READY = 0.4;                 // 손이 잡히고 이만큼 지난 뒤부터 받는다(초). 손을 화면에 들이는 움직임은 세지 않음
const MOVE = { hand: 0.25, mouse: 0.12 };   // 쓸기로 치는 빠르기(화면 폭 / 초). 가만히 든 손 · 멈춘 마우스 아래 건물은 켜지지 않는다
const DONE = 0.9;                  // 켠 건물의 무게가 전체의 이만큼이면 다 켠 것으로 친다(남은 작은 건물은 알아서 켜짐)
const WEIGHT = 0.33;               // 건물 무게 = 화면에서 차지하는 넓이의 이 제곱(큰 건물 둘이 화면의 절반이라, 넓이 그대로 세면 한 번 스치고 끝난다)
const APT = 0.07;                  // 우리 아파트를 건물 하나로 칠 때의 넓이(화면 기준)
const SPREAD = 1.1;                // 닿은 자리에서 불이 번지는 빠르기(영상 높이 / 초)
const LIGHT = [[0, 0], [0.03, 0.6], [0.09, 0.08], [0.15, 0.75], [0.25, 0.18], [0.31, 1]];   // 불 하나가 들어오는 흐름 [초, 밝기]: 형광등처럼 두 번 떨다가 붙음(04와 같음)
const OFF = 0.7;                   // 되돌아갈 때 불이 꺼지는 시간(초)
const COLORS = ['25, 211, 197', '255, 79, 216', '255, 194, 26'];   // 불꽃 색: 청록 · 자홍 · 주황(06 게임 색)
const TABLE = 512;                 // 건물 번호 → 켜진 정보 표의 칸 수(번호는 0 – 377)
const BEAMS = 8;                   // 한꺼번에 솟을 수 있는 빛기둥 수
const LAMP = 0.11;                 // 손바닥 빛이 닿는 둘레(영상 높이 기준): 이 안의 창은 건물이 켜지기 전에도 밝아진다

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

// 도시 영상 판: 건물마다 꺼진 영상 → 켜진 영상. 건물 번호 표(uLit)의 칸 하나 = [닿은 자리 x, y(영상 기준 0 – 1), 켜지기 시작한 때(초, 꺼져 있으면 음수)]
// 닿은 자리에서 멀수록 늦게, 자리마다 조금씩 어긋나게 켜져서 창들이 여기저기서 떨며 들어오는 것처럼 보인다
const CITY_FRAG = /* glsl */`
  uniform sampler2D uOff, uOn, uIds, uLit;
  uniform float uTime, uAll, uFade;
  uniform vec3 uHand;                                                  // 손바닥 자리(영상 기준) · 빛 세기
  uniform vec4 uBeams[${BEAMS}];                                       // 빛기둥: 밑동 x, y · 솟기 시작한 때(음수면 없음) · 색 번호
  varying vec2 vUv;
  const float ASPECT = ${(16 / 9).toFixed(4)};
  vec3 tint(float n) { return n < 0.5 ? vec3(0.10, 0.83, 0.77) : n < 1.5 ? vec3(1.0, 0.31, 0.85) : vec3(1.0, 0.76, 0.10); }   // 청록 · 자홍 · 주황
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float lamp(float t) {
    if (t <= 0.0) return 0.0;
    ${LIGHT.slice(1).map((b, i) => `if (t < ${b[0].toFixed(3)}) return mix(${LIGHT[i][1].toFixed(3)}, ${b[1].toFixed(3)}, (t - ${LIGHT[i][0].toFixed(3)}) / ${(b[0] - LIGHT[i][0]).toFixed(3)});`).join('\n    ')}
    return 1.0;
  }
  vec3 lit(vec2 q) {                                                   // q: 영상 속 자리(왼쪽 위가 0, 0) → 켜진 정도 · 불이 번지는 물결 · 건물 색 번호
    vec2 px = clamp(q, 0.0, 0.9999) * vec2(1920.0, 1080.0);
    vec2 code = texelFetch(uIds, ivec2(px), 0).rg * 255.0;
    int id = int(code.r + 0.5) + int(code.g + 0.5) * 256;
    if (id == 0) return vec3(uAll, 0.0, 0.0);                          // 하늘 · 땅 · 길 · 가로등: 전체 진행을 따름
    vec4 b = texelFetch(uLit, ivec2(id, 0), 0);
    float hue = mod(float(id), 3.0);
    if (b.z < 0.0) return vec3(0.0, 0.0, hue);
    float far = length((q - b.xy) * vec2(ASPECT, 1.0));
    float late = hash(floor(px / 3.0)) * 0.14 + noise(px / 90.0) * 0.12;   // 자리마다 조금씩 늦게: 고운 알갱이 + 아주 느슨한 얼룩(큰 네모나 물결 무늬로 끊겨 보이지 않게)
    float age = uTime - b.z - far / ${SPREAD.toFixed(2)}, front = (age - 0.06) / 0.1;
    return vec3(lamp(age - late), exp(-front * front), hue);           // 물결: 불이 막 닿는 자리의 밝은 띠
  }
  void main() {
    vec2 q = vec2(vUv.x, 1.0 - vUv.y), d = vec2(0.8 / 1920.0, 0.8 / 1080.0);
    // 건물 가장자리가 계단지지 않게 둘레 네 점과 고르게
    vec3 here = lit(q), s = (here + lit(q + vec2(d.x, d.y)) + lit(q + vec2(-d.x, d.y)) + lit(q + vec2(d.x, -d.y)) + lit(q + vec2(-d.x, -d.y))) * 0.2 * uFade;
    vec3 off = sRGBTransferEOTF(texture2D(uOff, vUv)).rgb, on = sRGBTransferEOTF(texture2D(uOn, vUv)).rgb;   // 빛 값으로 바꿔 섞는다(불빛은 더해지는 빛)
    // 손바닥 빛: 손 둘레는 건물이 켜지기 전에도 창이 밝아진다(손이 곧 빛)
    vec2 hd = (q - uHand.xy) * vec2(ASPECT, 1.0);
    float palm = uHand.z * exp(-dot(hd, hd) / ${(LAMP * LAMP).toFixed(5)});
    vec3 c = mix(off, on, max(s.x, palm * 0.7 * uFade));
    c += (on * 2.4 + tint(here.z) * 0.07) * s.y;                       // 불이 번지는 물결: 그 자리 창이 잠깐 훨씬 밝고, 건물 색이 살짝 스친다
    c += vec3(0.75, 0.9, 1.0) * 0.025 * palm;
    // 빛기둥: 불이 붙은 자리에서 하늘로 솟았다가 사그라진다
    for (int i = 0; i < ${BEAMS}; i++) {
      vec4 bm = uBeams[i];
      float age = uTime - bm.z, up = bm.y - q.y;
      if (bm.z < 0.0 || age < 0.0 || age > 1.8 || up < 0.0) continue;
      float top = 1.3 * (1.0 - exp(-age * 5.0)), dx = (q.x - bm.x) * ASPECT, wide = 0.003 + 0.018 * up;
      float beam = exp(-dx * dx / (wide * wide)) * (1.0 - smoothstep(top * 0.6, top, up)) * (1.0 - smoothstep(0.6, 1.8, age)) * exp(-up * 1.5);
      c += (tint(bm.w) * 1.5 + 0.45) * beam * uFade * (0.75 + 0.25 * noise(vec2(q.y * 70.0 - uTime * 10.0, bm.x * 31.0)));
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;

// room: 03 – 06과 주고받는 것(js/scene03.js). 넣는 것: room.hands(손 추적을 돌림) · room.mirror(거울 창). 받는 것: room.up(07 → 08이 배경을 이어받음)
// out: 06 → 07(js/scene67.js)이 건 아파트 3D. town(아파트 좌표의 3D 공간) · eye(카메라) · night(검은 밤 공) · apt(아파트 모델) · on(아파트 3D가 화면에 걸림) · arrive(70 m 자리에 온 정도 0 – 1)
export function createScene07(stage, textLight, scroll, hand, hud, room, out) {
  let begin = null;
  const go = new Promise((ok) => { begin = ok; });
  const v07a = stage.video('assets/video/V07a.mp4', { loop: true, lazy: true });     // 꺼진 도시 · 반복 4초
  const v07b = stage.video('assets/video/V07b.mp4', { loop: true, lazy: true });     // 켜진 도시 · 같은 카메라 · 같은 움직임
  const text = document.querySelector('#s07'), title = text.querySelector('.title'), kept = title.querySelector('.kept'), sub = text.querySelector('.sub');
  const power = text.querySelector('.power'), bar = power.querySelector('.bar i'), percent = power.querySelector('b'), shade = document.querySelector('#shade07');
  const brake = scroll.brake(STOP[0], STOP[1]);

  // 제목 글자: 손이 쓸고 간 글자는 건물처럼 켜진 채 남는다(여기만 빛 자국이 사라지지 않음). 글자마다 따로 켤 수 있게 한 겹을 글자로 나눠 둔다
  const letters = [];
  for (const ch of title.querySelector('.off').textContent) {
    if (ch === ' ') { kept.append(' '); continue; }
    const el = document.createElement('i');
    el.textContent = ch;
    kept.append(el);
    letters.push({ el, on: false });
  }

  // ── 건물 번호 지도 · 건물 표 ──
  const table = new Float32Array(TABLE * 4);
  for (let i = 0; i < TABLE; i++) table[i * 4 + 2] = -1;
  const litTex = new THREE.DataTexture(table, TABLE, 1, THREE.RGBAFormat, THREE.FloatType);
  litTex.needsUpdate = true;
  const uniforms = { uOff: { value: v07a.texture }, uOn: { value: v07b.texture }, uIds: { value: null }, uLit: { value: litTex }, uTime: { value: 0 }, uAll: { value: 0 }, uFade: { value: 1 },
    uHand: { value: new THREE.Vector3() }, uBeams: { value: Array.from({ length: BEAMS }, () => new THREE.Vector4(0, 0, -1, 0)) } };
  let data = null, ids = null, mapW = 0, mapH = 0, counts = null, screen = null, built = false;
  const buildings = [], byId = new Map();
  let total = 0;                                                       // 건물 무게의 합(아파트 포함)
  go.then(() => fetch('assets/data/DT_V07.json')).then((r) => r.json()).then((d) => { data = d; build(); });
  // 번호 지도는 화소 값이 곧 번호라 색 보정 없이 그대로 읽는다(R + G × 256)
  go.then(() => fetch('assets/img/I07_idmap.png')).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })).then((bmp) => {
    const can = document.createElement('canvas');
    mapW = can.width = bmp.width; mapH = can.height = bmp.height;
    const g = can.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0);
    const px = g.getImageData(0, 0, mapW, mapH).data, rg = new Uint8Array(mapW * mapH * 2);
    ids = new Uint16Array(mapW * mapH);
    for (let i = 0; i < ids.length; i++) { rg[i * 2] = px[i * 4]; rg[i * 2 + 1] = px[i * 4 + 1]; ids[i] = px[i * 4] + px[i * 4 + 1] * 256; }
    const tex = new THREE.DataTexture(rg, mapW, mapH, THREE.RGFormat, THREE.UnsignedByteType);   // 첫 줄 = 그림 맨 위 줄
    tex.unpackAlignment = 1; tex.needsUpdate = true;
    uniforms.uIds.value = tex;
    build();
  });
  // 빛 지도: 불 켜진 도시 앞의 아파트. 바뀌는 순간 끊기지 않게 미리 반사용 지도로 바꿔 둔다
  let envOn = null, envOff = null;
  go.then(() => new HDRLoader().loadAsync('assets/img/M9_night_on.hdr')).then((map) => {
    map.mapping = THREE.EquirectangularReflectionMapping;
    envOn = new THREE.PMREMGenerator(stage.renderer).fromEquirectangular(map).texture;
    map.dispose();
  });

  const wall = new THREE.Plane(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  function build() {
    if (!data || !ids || built) return;
    // 사이트 화각(45°)에 들어오는 가운데 부분에서 건물마다 차지하는 넓이 → 무게. 화면 밖 건물은 무게 0(남은 건물과 같이 알아서 켜진다)
    const k = Math.tan(rad(data.camera.fovY_site / 2)) / Math.tan(rad(data.camera.fovY_video / 2));
    const x0 = Math.floor(mapW * (0.5 - k / 2)), x1 = Math.ceil(mapW * (0.5 + k / 2)), y0 = Math.floor(mapH * (0.5 - k / 2)), y1 = Math.ceil(mapH * (0.5 + k / 2));
    counts = new Uint32Array(TABLE);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) counts[ids[y * mapW + x]]++;
    const area = (x1 - x0) * (y1 - y0);
    for (const it of data.ids) {
      const share = counts[it.id] / area, b = { id: it.id, c: it.c, w: share > 0.00005 ? Math.pow(share, WEIGHT) : 0, on: false };
      buildings.push(b); byId.set(it.id, b);
      total += b.w;
    }
    total += Math.pow(APT, WEIGHT);
    // 영상 판: 카메라 F에서 보는 방향으로 250 m 뒤, 보는 방향과 직각. F에서 보면 원근이 정확히 맞는다(고개만 돌리는 동안에도)
    const s = data.screen;
    screen = new THREE.Mesh(new THREE.PlaneGeometry(s.width, s.height), new THREE.ShaderMaterial({
      uniforms, fragmentShader: CITY_FRAG,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    }));
    screen.position.set(...s.center); screen.rotation.x = rad(s.rx);
    screen.renderOrder = -9; screen.visible = false;
    screen.updateMatrixWorld();
    wall.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).applyQuaternion(screen.quaternion), screen.position);
    out.town.add(screen);
    stage.renderer.initTexture(uniforms.uIds.value); stage.renderer.initTexture(litTex);
    built = true;
  }

  // 화면 자리(px) → 영상 속 자리(0 – 1, 왼쪽 위가 0, 0). 영상 판 밖이면 null
  function uvAt(px, py) {
    ndc.set(px / window.innerWidth * 2 - 1, 1 - py / window.innerHeight * 2);
    ray.setFromCamera(ndc, out.eye);
    if (!ray.ray.intersectPlane(wall, hit)) return null;
    screen.worldToLocal(hit);
    const x = hit.x / data.screen.width + 0.5, y = 0.5 - hit.y / data.screen.height;
    return x < 0 || x >= 1 || y < 0 || y >= 1 ? null : [x, y];
  }
  function light(b, x, y, at) {
    b.on = true;
    table[b.id * 4] = x; table[b.id * 4 + 1] = y; table[b.id * 4 + 2] = at;
    litTex.needsUpdate = true;
  }

  // ── 우리 아파트: 건물 하나로 친다. 손이 지나가면 창 · 층 아래 줄 · 옥상 로고가 켜진다 ──
  let glow = null, aptBox = null, aptAt = -1, aptLevel = -1;            // 켜지는 재질들 · 아파트 크기 · 켜지기 시작한 때(꺼져 있으면 음수) · 지금 밝기
  const rect = [0, 0, 0, 0], corner = new THREE.Vector3();
  function aptRect() {                                                 // 화면에서 아파트가 차지하는 자리
    rect[0] = rect[1] = Infinity; rect[2] = rect[3] = -Infinity;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? aptBox.max.x : aptBox.min.x, i & 2 ? aptBox.max.y : aptBox.min.y, i & 4 ? aptBox.max.z : aptBox.min.z).project(out.eye);
      const x = (corner.x + 1) / 2 * window.innerWidth, y = (1 - corner.y) / 2 * window.innerHeight;
      rect[0] = Math.min(rect[0], x); rect[1] = Math.min(rect[1], y); rect[2] = Math.max(rect[2], x); rect[3] = Math.max(rect[3], y);
    }
  }

  // ── 쓸기: 손바닥(또는 마우스)이 지나간 자리의 건물 · 아파트 · 제목 글자를 켠다 ──
  const mouse = { x: 0, y: 0, nx: 0, ny: 0, fresh: false };
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.fresh = true;
    mouse.nx = clamp(e.clientX / window.innerWidth) * 2 - 1; mouse.ny = clamp(e.clientY / window.innerHeight) * 2 - 1;
  });
  const RING = [[0, 0]];                                               // 쓸고 가는 둥근 자리 안에서 건물을 찾는 점들(가운데 + 두 겹)
  for (let i = 0; i < 6; i++) RING.push([Math.cos(i * 1.047) * 0.5, Math.sin(i * 1.047) * 0.5]);
  for (let i = 0; i < 10; i++) RING.push([Math.cos(i * 0.628 + 0.3) * 0.95, Math.sin(i * 0.628 + 0.3) * 0.95]);
  let clock = 0, done = false, doneAt = 0, gone = 0, shown = 0, all = 0;   // 장면 시계 · 다 켬 · 그때 · 꺼지는 중(1 → 0) · 게이지에 보이는 값 · 하늘과 땅의 밝기
  let any = false, color = 0, rang = -1, fresh = 0;                    // 하나라도 켰는가 · 다음 불꽃 색 · 마지막으로 소리 낸 때 · 이번 프레임에 켠 건물 수
  let settle = 0, seenFor = 0, still = 0, by = '', last = null, look = 0, lit = false;   // 멈춘 자리에 머문 시간 · 손이 잡힌 시간 · 켜지지 않은 시간 · 지금 쓰는 것 · 직전 자리 · 둘러보기 정도 · 빛 지도가 켜짐
  const trail = [], path = [], view = { x: 0, y: 0 };                  // 빠르기를 재는 자리 기록 · 화면에 그리는 쓸기 선 · 고개 방향(−1 – 1)
  const tip = { show: 0, shrink: 0, t: 0, rung: false };               // 안내 손
  const spot = { x: 0, y: 0, at: -9, glow: 0 };                        // 빛 덩어리(손바닥 · 마우스) 자리 · 마지막으로 움직인 때 · 세기
  let nextBeam = 0, crackle = 0, loud = false;                         // 다음 빛기둥 칸 · 화면 잡음 · 이 장면이 무대 효과를 켜 둠
  function beam(x, y, hue, at) { uniforms.uBeams.value[nextBeam++ % BEAMS].set(x, y, at, hue); }   // 빛기둥 하나: 밑동(영상 기준) · 색 번호 · 솟는 때
  const qYaw = new THREE.Quaternion(), qPitch = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0);

  function dab(x, y, R) {
    for (const [ox, oy] of RING) {
      const sx = x + ox * R, sy = y + oy * R, uv = uvAt(sx, sy);
      if (!uv) continue;
      const b = byId.get(ids[Math.floor(uv[1] * mapH) * mapW + Math.floor(uv[0] * mapW)]);
      if (!b || b.on) continue;
      light(b, uv[0], uv[1], clock);
      if (fresh++ < 3) {
        hud.spark(sx, sy, COLORS[color % 3]);
        beam(uv[0], uv[1], color++ % 3, clock + 0.05);
        if (b.w > 0.2) { stage.shock(sx, sy, 0.012, 0.5, 0.8); stage.glitch(0.3, 0.14); }   // 큰 건물: 작은 충격파 고리 + 잡음
      }
      crackle = Math.min(crackle + 0.5, 1);
    }
    if (aptAt < 0 && aptBox && x > rect[0] - R * 0.5 && x < rect[2] + R * 0.5 && y > rect[1] - R * 0.5 && y < rect[3] + R * 0.5) {
      aptAt = clock; fresh++;
      hud.spark(x, y, COLORS[color++ % 3]);
      stage.shock(x, y, 0.012, 0.5, 0.8);
      crackle = 1;
    }
    for (const l of letters) {
      if (l.on) continue;
      const r = l.el.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
      if (dx * dx + dy * dy < R * R) { l.on = true; l.el.style.setProperty('--d', '0s'); l.el.classList.add('glow'); }
    }
  }
  // 다 켬: 남은 건물은 화면 가운데에서 먼 차례로 켜지고, 제목 글자도 조금씩 어긋나게 다 켜진다
  function finish() {
    done = true; doneAt = clock;
    brake.open = true;
    cue('cityOn');
    hud.ripple(window.innerWidth / 2, window.innerHeight / 2, null, true);
    stage.shock(window.innerWidth / 2, window.innerHeight / 2, 0.05, 1.6, 1.6);   // 화면이 출렁이는 큰 충격파
    stage.glitch(1, 0.55);
    crackle = 1;
    let rise = 0;
    for (const b of [...buildings].sort((p, q) => q.w - p.w)) if (rise < BEAMS && b.w > 0) beam(b.c[0], Math.min(b.c[1] + 0.12, 0.95), rise % 3, clock + 0.15 + 0.09 * rise++);   // 큰 건물부터 빛기둥이 차례로 솟는다
    for (const b of buildings) if (!b.on) light(b, b.c[0], b.c[1], clock + 0.1 + Math.hypot(b.c[0] - 0.5, b.c[1] - 0.5) * 0.9);
    if (aptAt < 0) aptAt = clock + 0.15;
    for (const l of letters) if (!l.on) { l.on = true; l.el.style.setProperty('--d', `${(Math.random() * 0.7).toFixed(2)}s`); l.el.classList.add('glow'); }
  }
  // 처음으로: 건물 · 아파트 · 글자 · 게이지를 꺼진 채로
  function clear() {
    for (const b of buildings) b.on = false;
    for (let i = 0; i < TABLE; i++) table[i * 4 + 2] = -1;
    litTex.needsUpdate = true;
    for (const l of letters) { l.on = false; l.el.classList.remove('glow'); }
    aptAt = -1; done = any = false; gone = 0; all = shown = 0; still = 0;
    for (const v of uniforms.uBeams.value) v.z = -1;
    brake.open = false;
  }

  // 이 장면이 화면에 없는 동안: 영상 · 글 · 손 받기 · 무대 효과를 쉰다
  function rest() {
    v07a.pause(); v07b.pause();
    text.classList.remove('show'); shade.style.opacity = 0;
    settle = seenFor = 0; last = null; tip.show = 0; trail.length = path.length = 0;
    if (loud) { stage.beam.power = 0; stage.beam.points.length = 0; stage.noise = 0; spot.glow = 0; crackle = 0; loud = false; }
  }

  function update(p, dt, time) {
    if (begin && p >= LOAD_AT) { begin(); begin = null; v07a.load(); v07b.load(); }
    if (room.up && built) {                                            // 07 → 08(js/scene78.js)이 배경을 이어받음: 켜진 도시는 그대로 둔 채 쉰다(되돌아오면 켜진 채로 이어진다)
      rest();
      clock += dt;                                                     // 시계는 계속 간다: 떠날 때 남아 있던 빛기둥 · 물결이 되돌아왔을 때 이어서 나오지 않게
      screen.visible = false;                                          // 도시는 전환 영상이 보여 준다(아파트만 06 → 07이 그 위에 그린다)
      return;
    }
    if (!out.on || !built) {                                           // 아직 방 안(또는 그 앞)
      rest();
      if (screen) screen.visible = false;
      out.night.visible = true;
      if (any || done) clear();
      look = 0;
      return;
    }
    clock += dt;
    const W = window.innerWidth, H = window.innerHeight, R = BRUSH * H;

    // ── 도시 영상 판: 두 영상을 같은 시간으로 ──
    v07a.play(); v07b.play();
    const a = v07a.el, b = v07b.el, len = a.duration || 4, gap = ((b.currentTime - a.currentTime) % len + len * 1.5) % len - len / 2;
    if (Math.abs(gap) > 0.07 && !b.seeking && a.readyState >= 2 && b.readyState >= 2) b.currentTime = a.currentTime;
    screen.visible = v07a.ready && v07b.ready;
    out.night.visible = !screen.visible;

    // ── 마우스로 둘러보기: 70 m 자리에 다 온 뒤에만, 천천히. 07 → 08로 떠날 때는 정면으로 돌아온다(전환 영상 첫 장이 정면에서 본 그림) ──
    const leave = smooth(LEAVE[0], LEAVE[1], p), turn = 1 - leave;
    look = toward(look, out.arrive >= 1 ? 1 : 0, dt / 1.2);
    const follow = 1 - Math.pow(1 - LOOK_FOLLOW, dt * 60);
    view.x += (mouse.nx - view.x) * follow; view.y += (mouse.ny - view.y) * follow;
    if (look > 0) {
      out.eye.quaternion.premultiply(qYaw.setFromAxisAngle(up, rad(-view.x * LOOK[0] * ease(look) * turn))).multiply(qPitch.setFromAxisAngle(side, rad(-view.y * LOOK[1] * ease(look) * turn)));
      out.eye.updateMatrixWorld();
    }

    // ── 아파트 ──
    if (!glow && out.apt) {
      glow = [];
      for (const name of ['glass', 'led', 'sign']) out.apt.getObjectByName(name).traverse((o) => { if (o.isMesh) glow.push(o.material); });
      aptBox = new THREE.Box3().setFromObject(out.apt);
      envOff = out.town.environment;
    }
    if (aptBox) aptRect();

    // ── 되돌아가면 꺼진다 ──
    if (p < BACK && (any || done) && gone <= 0) gone = 1;
    if (gone > 0) {
      gone -= dt / OFF;
      if (gone <= 0) clear();
    }
    const fade = gone > 0 ? ease(clamp(gone)) : 1;                     // 꺼지는 동안 1 → 0

    // ── 쓸기 ──
    settle = out.arrive >= 1 && Math.abs(p - STOP[1]) < 0.004 ? settle + dt : 0;
    const ready = settle > 0.4 && !done && gone <= 0;                  // 멈춰서 손을 받는 때
    seenFor = hand.seen ? seenFor + dt : 0;
    const source = hand.seen ? 'hand' : 'mouse';
    if (source !== by) { by = source; last = null; trail.length = 0; }
    let at = null, pose = true;
    if (hand.seen) { at = [hand.x * W, hand.y * H]; pose = hand.open && seenFor > READY; }
    else if (mouse.fresh) at = [mouse.x, mouse.y];
    if (at && pose) { spot.x = at[0]; spot.y = at[1]; spot.at = clock; }
    mouse.fresh = false;
    fresh = 0;
    let armed = false;
    if (ready && at) {
      trail.push([clock, at[0], at[1]]);
      while (trail.length > 1 && clock - trail[0][0] > 0.18) trail.shift();
      const from = trail[0], span = clock - from[0], speed = span > 0.02 ? Math.hypot(at[0] - from[1], at[1] - from[2]) / span / W : 0;
      armed = pose && speed > MOVE[source];
      if (armed) {
        const far = last ? Math.hypot(at[0] - last[0], at[1] - last[1]) : 0;
        if (!last || far > W * 0.4) dab(at[0], at[1], R);              // 한 번에 크게 튄 것은 잇지 않는다(손을 놓쳤다 다시 잡았을 때)
        else for (let n = Math.max(Math.ceil(far / (R * 0.6)), 1), i = 1; i <= n; i++) dab(last[0] + (at[0] - last[0]) * i / n, last[1] + (at[1] - last[1]) * i / n, R);   // 직전 자리부터 빈틈없이
        last = at;
        path.push([at[0], at[1], clock]);
      } else last = null;
    } else if (ready && !hand.seen) {                                  // 마우스가 잠깐 멈춤: 조금 지나면 기록을 지운다
      if (trail.length && clock - trail[trail.length - 1][0] > 0.18) { trail.length = 0; last = null; }
    } else { trail.length = 0; last = null; }
    if (fresh > 0) {
      any = true; still = 0;
      if (clock - rang > 0.09) { cue('cityLamp'); rang = clock; }
    } else still = ready ? still + dt : 0;

    // ── CITY POWER ──
    let sum = aptAt >= 0 ? Math.pow(APT, WEIGHT) : 0;
    for (const it of buildings) if (it.on) sum += it.w;
    const share = sum / total;
    if (ready && share >= DONE) finish();
    const want = done ? 1 : Math.min(share / DONE, 0.99);
    shown += (want - shown) * (1 - Math.pow(0.9, dt * 60));
    all += ((done ? 1 : want * 0.8) - all) * (1 - Math.pow(0.97, dt * 60));   // 하늘 · 땅 · 가로등은 전체를 따라 천천히
    uniforms.uTime.value = clock; uniforms.uAll.value = all; uniforms.uFade.value = fade;

    // ── 빛 덩어리 · 빛줄기 · 빛 꼬리 · 잡음 ──
    // 손바닥(편 손)이 보이면 은은하게, 쓸고 있으면 세게. 손이 멈추면 천천히 잦아든다. 다 켜진 순간에는 화면 가운데에서 한 번 크게 터진다
    const held = ready && clock - spot.at < (hand.seen ? 0.3 : 0.5);
    spot.glow = toward(spot.glow, held ? (armed ? 1 : hand.seen ? 0.45 : 0.3) : 0, dt / (armed ? 0.12 : 0.6));
    const burst = done && gone <= 0 ? Math.max(1 - (clock - doneAt) / 1.8, 0) : 0, bm = stage.beam;
    if (burst > 0) { bm.x = W / 2; bm.y = H * 0.45; bm.power = 3 * burst * burst; bm.reach = 3; bm.core = 0; bm.points.length = 0; }
    else {
      bm.x = spot.x; bm.y = spot.y; bm.power = spot.glow * fade; bm.reach = 0.4; bm.core = 0.55;
      bm.points.length = 0;
      for (let i = path.length - 1, n = 0; i >= 0 && n < 12; i -= Math.max(Math.floor(path.length / 12), 1), n++) {   // 빛 꼬리: 머리는 자홍, 끝은 청록
        const age = clamp((clock - path[i][2]) / 0.6);
        bm.points.push([path[i][0], path[i][1], (1 - age) * (1 - age), 1 - age]);
      }
    }
    const hv = spot.glow > 0.01 ? uvAt(spot.x, spot.y) : null;
    if (hv) uniforms.uHand.value.set(hv[0], hv[1], spot.glow); else uniforms.uHand.value.z = 0;
    crackle *= Math.pow(0.02, dt);
    stage.noise = crackle;
    loud = true;

    // ── 아파트 불 · 빛 지도 ──
    const level = (aptAt >= 0 ? lightAt(clock - aptAt) : 0) * fade;
    if (glow && level !== aptLevel) { for (const m of glow) m.emissiveIntensity = level; aptLevel = level; }
    const bright = done && gone <= 0 && clock - doneAt > 0.3;           // 도시가 다 켜지면 아파트가 받는 빛도 켜진 도시로
    if (bright !== lit && envOn && envOff) { out.town.environment = bright ? envOn : envOff; lit = bright; }

    // ── 글 · 게이지 · 글자 빛 ──
    const titled = p >= TEXT[0] && p < TEXT[1];
    text.classList.toggle('show', titled);
    const hint = hand.live ? 'SWIPE YOUR HAND' : 'CAMERA OFF  ·  SWEEP THE CITY WITH THE MOUSE';
    if (sub.textContent !== hint) sub.textContent = hint;
    sub.style.opacity = done ? 0 : '';
    const pct = `${Math.round(shown * fade * 100)}%`;
    if (percent.textContent !== pct) { percent.textContent = pct; bar.style.transform = `scaleX(${(shown * fade).toFixed(4)})`; }
    shade.style.opacity = titled ? (0.35 + 0.65 * shown * fade).toFixed(3) : 0;   // 도시가 밝아질수록 글자 뒤를 더 어둡게
    textLight.hand.on = settle > 0 && hand.seen;
    if (hand.seen) { textLight.hand.x = hand.x * W; textLight.hand.y = hand.y * H; textLight.hand.big = hand.open; }

    // ── 손 표시 · 쓸기 선 · 안내 손 · 거울 창 ──
    while (path.length && clock - path[0][2] > 0.6) path.shift();
    hud.sweep(path, clock);
    if (settle > 0 && hand.seen && gone <= 0) hud.marker(hand.x * W, hand.y * H, !done && !pose);   // 아직 받기 전(손을 덜 폈거나 막 들어온 손)은 점선 고리
    // 안내 손: 멈추고 1초 뒤(손이 안 보이고 아직 켜지 않았으면), 그 뒤로는 3초 동안 새로 켜지지 않으면 나타나 도시 위를 쓸어 보인다. 켜지기 시작하면 사라진다(내 손이 잡혀 있으면 손 표시로 줄어들며)
    if (ready && hand.live && still > (hand.seen || any ? 3 : 1)) { tip.show = Math.min(tip.show + dt / 0.3, 1); tip.shrink = 0; if (!tip.rung) { cue('ding'); tip.rung = true; } }
    else if (tip.show > 0 && ready && hand.seen) { tip.shrink += dt / 0.4; if (tip.shrink >= 1) tip.show = 0; }
    else tip.show = Math.max(tip.show - dt / 0.3, 0);
    if (tip.show <= 0) { tip.shrink = 0; tip.rung = false; tip.t = 0; }
    else {
      tip.t = (tip.t + dt / 2.4) % 1;
      hud.guideSwipe([0.14 * W, 0.28 * H, 0.72 * W, 0.86 * H], 0.34 * H, tip.t, tip.show, tip.shrink, [hand.x * W, hand.y * H], 1, 'open');
    }
    room.hands = leave < 1;
    room.mirror = smooth(STOP[0], STOP[0] + 0.03, p) * (1 - leave);
  }

  // lit: 도시가 다 켜진 뒤 흐른 시간(초). 아직이면 음수(07 → 08 · js/scene78.js가 읽는다)
  return { update, get lit() { return done && gone <= 0 ? clock - doneAt : -1; } };
}
