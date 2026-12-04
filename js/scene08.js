// 08 끝 화면 (92 – 100%) · 00 시작 화면과 같은 자리(도시 330 m 위, 바로 아래를 봄)에 이번에는 불이 켜진 도시. 실시간 3D 없음
// → 92%: 전환 영상 V78의 끝 장(= V08의 29번 장)에서 켜진 도시 반복 영상 V08(8초 · 폭죽 16개)이 30번 장부터 그대로 이어진다
// → 91.2 – 95%: 구름 판이 크게 지나가며 00과 같은 자리 · 같은 크기로 붙는다
// → 98.5%부터: 00의 로고가 다 켜진 채로 뜨고(로고 뒤가 밝아지고 빛줄기가 한 번 퍼짐), 그 아래 SPOTIFY · YOUTUBE · INSTAGRAM, PLAY IT AGAIN(PRESS PLAY와 같은 버튼)이 차례로 뜬다. 왼쪽 위 작은 로고는 끝 화면에 오면 사라진다
// → PLAY IT AGAIN: 바깥 건물부터 불이 꺼지고(V08 → 꺼진 도시 V00을 건물 번호 지도 I08로 건물마다 섞음 · 땅과 길은 둥글게 좁혀 들어옴) 우리 방 창만 남는다.
//   링크 → 로고 차례로 깜빡이며 꺼져 선만 남고, 그대로 00 시작 화면이 된다(스크롤은 맨 위로 · 다시 잠김 · PRESS PLAY가 뜬다)
// 스크롤: 07 → 08(js/scene78.js)에 이어 92 → 100%도 알아서 간다(4초). 사람이 스크롤하면 멈추고 그 자리를 보여 주며, 1초 손을 떼면 다시 간다. 100%에서 멈춤
// 마우스: 00처럼 구름이 흩어진다. 와이어프레임의 '마우스를 따라 15° 기울기'는 00에서 뺀 것이라 여기도 넣지 않았다
// 소리: 로고가 뜨는 소리 · 불이 꺼지는 소리 · 폭죽(멀리서 작게). 드론 소리는 없다(00으로 돌아가면 00의 밤 공기가 이어진다)
// 영상 · 폭죽 시간 · 건물 이름과 번호는 재료 assets/data/DT_V08.json 그대로. V00 · V08은 같은 카메라 · 같은 움직임이라 같은 시간으로 돌리면 그대로 겹친다
import * as THREE from 'three';
import { cue } from './audio.js';
import { NOISE } from './stage.js';

const ZONE = [0.92, 1];            // 끝 화면
const LOAD_AT = 0.80;              // 07 멈춤 자리로 가기 시작하면(80%) 이 장면의 재료를 읽기 시작
const END_AT = 0.90;               // 여기부터 가운데 로고 자리를 끝 화면용으로 바꿔 둔다(아직 보이지는 않음)
const CLOUD = [0.912, 0.955];      // 구름 판이 지나가며 붙는 구간
const CLOUD_IN = 0.012;            // 그 앞머리: 구름이 짙어지는 구간(그 뒤로는 짙은 채로 작아지며 멀어진다)
const CLOUD_BIG = [1.3, 2.6];      // 처음에 구름이 얼마나 더 큰가(뒤 · 앞 판): 막 뚫고 올라온 구름이 발아래로 멀어진다
const UI_AT = 0.985;               // 로고 · 링크가 뜨는 자리
const FLY = 4;                     // 92 → 100% 알아서 가는 시간(초)
const WAIT = 1;                    // 사람이 스크롤을 멈춘 뒤 다시 알아서 가기까지(초)
const FPS = 30, START = 30;        // V78 다음에는 V08의 30번 장(1.0초)부터
const FIRE = 0.4;                  // 폭죽 소리 크기(07 → 08에서 바로 옆으로 지나갈 때 = 1): 330 m 위에서 내려다보는 거리
const BURST = 1.6;                 // 로고가 뜰 때 빛줄기가 퍼지는 시간(초)
const SPAN = 2.6;                  // PLAY IT AGAIN: 화면 끝의 불이 꺼지기 시작해서 우리 아파트 앞까지 오는 시간(초)
const HOME_LATE = 0.35;            // 우리 아파트는 그 뒤에 따로(초)
const LAMP_OFF = [[0, 1], [0.04, 0.25], [0.10, 0.85], [0.17, 0.1], [0.26, 0.5], [0.32, 0]];   // 불 하나가 꺼지는 흐름 [초, 밝기]: 켜질 때(07)를 거꾸로 — 두 번 떨다가 꺼짐
const GROUND = 0.45;               // 땅 · 길의 불이 꺼지는 시간(초)
const AFTER = 0.7;                 // 다 꺼진 뒤 00 시작 화면이 되기까지(초)
const TABLE = 512;                 // 건물 번호 → 건물 정보 표의 칸 수(번호는 0 – 379)
const ASPECT = 16 / 9;

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));

// 도시 판: 켜진 도시(V08) 위에, PLAY IT AGAIN부터 흐른 시간(uGo)만큼 바깥부터 꺼진 도시(V00)가 덮인다.
// 건물 정보 표(uInfo)의 칸 하나 = [건물 가운데 x, y(영상 기준 0 – 1), 건물이면 1(통째로 꺼짐) · 아니면 0(땅 · 길: 화소 자리대로 둥글게), 더 늦게 꺼지는 시간]
const CITY_FRAG = /* glsl */`
  uniform sampler2D uOn, uOff, uIds, uInfo;
  uniform float uGo, uFar;
  uniform vec2 uHome;
  varying vec2 vUv;
  ${NOISE}
  float lampOff(float t) {
    if (t <= 0.0) return 1.0;
    ${LAMP_OFF.slice(1).map((b, i) => `if (t < ${b[0].toFixed(3)}) return mix(${LAMP_OFF[i][1].toFixed(3)}, ${b[1].toFixed(3)}, (t - ${LAMP_OFF[i][0].toFixed(3)}) / ${(b[0] - LAMP_OFF[i][0]).toFixed(3)});`).join('\n    ')}
    return 0.0;
  }
  float gone(vec2 q) {                                                 // q: 영상 속 자리(왼쪽 위가 0, 0) → 꺼진 정도 0 – 1
    vec2 px = clamp(q, 0.0, 0.9999) * vec2(1920.0, 1080.0);
    vec2 code = texelFetch(uIds, ivec2(px), 0).rg * 255.0;
    int id = int(code.r + 0.5) + int(code.g + 0.5) * 256;
    vec4 b = texelFetch(uInfo, ivec2(id, 0), 0);
    float far = length(((b.z > 0.5 ? b.xy : q) - uHome) * vec2(${ASPECT.toFixed(4)}, 1.0));
    float late = hash(floor(px / 3.0)) * 0.12 + noise(px / 90.0) * 0.1;      // 자리마다 조금씩 늦게(07과 같은 알갱이)
    float t = uGo - ${SPAN.toFixed(2)} * (1.0 - clamp(far / uFar, 0.0, 1.0)) - b.w - late;   // 우리 아파트에서 먼 곳부터
    return b.z > 0.5 ? 1.0 - lampOff(t) : smoothstep(0.0, ${GROUND.toFixed(2)}, t);
  }
  void main() {
    vec3 on = sRGBTransferEOTF(texture2D(uOn, vUv)).rgb;
    if (uGo < 0.0) { gl_FragColor = vec4(on, 1.0); return; }
    vec2 q = vec2(vUv.x, 1.0 - vUv.y), d = vec2(0.8 / 1920.0, 0.8 / 1080.0);
    float g = (gone(q) + gone(q + vec2(d.x, d.y)) + gone(q + vec2(-d.x, d.y)) + gone(q + vec2(d.x, -d.y)) + gone(q + vec2(-d.x, -d.y))) * 0.2;   // 건물 가장자리가 계단지지 않게
    gl_FragColor = vec4(mix(on, sRGBTransferEOTF(texture2D(uOff, vUv)).rgb, g), 1.0);
  }
`;

// room: 03 – 07과 주고받는 것(js/scene03.js). 받는 것: room.up(07 → 08이 배경을 이어받음 = 도시가 다 켜져 올라오는 중)
// start: 00의 배경 영상 V00을 가진 js/scene01.js · rise: 07 → 08(js/scene78.js). top = 전환 영상의 끝 장이 화면에 걸림 · restart: 페이지를 00 시작 화면 상태로 되돌리는 함수(js/main.js)
export function createScene08(stage, scroll, room, start, rise, restart) {
  let begin = null;
  const go = new Promise((ok) => { begin = ok; });
  const v08 = stage.video('assets/video/V08.mp4', { loop: true, lazy: true });       // 켜진 도시 내려다보기 · 반복 8초
  const v00 = start.v00;                                                             // 꺼진 도시 · 같은 카메라 · 같은 움직임
  const body = document.body, hero = document.querySelector('#hero'), againBtn = document.querySelector('#again');

  // ── 도시 판 · 건물 번호 지도 · 건물 표 ──
  const info = new Float32Array(TABLE * 4);
  const infoTex = new THREE.DataTexture(info, TABLE, 1, THREE.RGBAFormat, THREE.FloatType);
  const uniforms = { uOn: { value: v08.texture }, uOff: { value: v00.texture }, uIds: { value: null }, uInfo: { value: infoTex }, uGo: { value: -1 }, uFar: { value: 1 }, uHome: { value: new THREE.Vector2(0.5, 0.27) } };
  const plate = stage.plate(new THREE.ShaderMaterial({ uniforms, fragmentShader: CITY_FRAG, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' }));
  let bursts = [], built = false, table = false;
  go.then(() => fetch('assets/data/DT_V08.json')).then((r) => r.json()).then((d) => {
    bursts = d.bursts;
    const home = d.ids.find((it) => it.kind === 'home');
    uniforms.uHome.value.set(home.c[0], home.c[1]);
    uniforms.uFar.value = Math.max(...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => Math.hypot((x - home.c[0]) * ASPECT, y - home.c[1])));
    for (const it of d.ids) {
      if (it.kind === 'road') continue;                                              // 길은 땅처럼 화소 자리대로
      info[it.id * 4] = it.c[0]; info[it.id * 4 + 1] = it.c[1]; info[it.id * 4 + 2] = 1; info[it.id * 4 + 3] = it.kind === 'home' ? HOME_LATE : 0;
    }
    infoTex.needsUpdate = true;
    table = true;
  });
  // 번호 지도는 화소 값이 곧 번호라 색 보정 없이 그대로 읽는다(R + G × 256)
  go.then(() => fetch('assets/img/I08_idmap.png')).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })).then((bmp) => {
    const can = document.createElement('canvas');
    can.width = bmp.width; can.height = bmp.height;
    const g = can.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0);
    const px = g.getImageData(0, 0, can.width, can.height).data, rg = new Uint8Array(can.width * can.height * 2);
    for (let i = 0; i < rg.length / 2; i++) { rg[i * 2] = px[i * 4]; rg[i * 2 + 1] = px[i * 4 + 1]; }
    const tex = new THREE.DataTexture(rg, can.width, can.height, THREE.RGFormat, THREE.UnsignedByteType);   // 첫 줄 = 그림 맨 위 줄
    tex.unpackAlignment = 1; tex.needsUpdate = true;
    uniforms.uIds.value = tex;
    stage.renderer.initTexture(tex); stage.renderer.initTexture(infoTex);
    built = true;
  });

  let on = false, auto = false, pos = 0;           // 켜진 도시 영상이 걸림 · 알아서 가는 중 · 그 자리(진행)
  let shown = false, burst = 0, loud = false;      // 로고 · 링크가 떠 있음 · 로고가 뜰 때의 빛줄기(1 → 0) · 이 장면이 무대의 빛줄기를 켜 둠
  let off = -1, last = -1;                         // PLAY IT AGAIN부터 흐른 시간(초 · 아니면 음수) · 직전 영상 장(폭죽 소리)

  againBtn.addEventListener('click', () => {
    if (!shown || off >= 0) return;
    off = 0;
    document.documentElement.classList.add('locked');                                // 꺼지는 동안은 스크롤을 잠근다(00 시작 화면도 잠긴 채로 시작한다)
    body.classList.add('again');                                                     // 링크 → 로고 차례로 깜빡이며 꺼진다(css/style.css)
    cue('cityOff', SPAN + HOME_LATE);
  });

  // 이 장면이 화면에 없는 동안
  function rest() {
    if (on) { v08.pause(); on = false; }
    plate.on = false;
    start.keep = false;
    uniforms.uGo.value = -1;
    body.classList.remove('end', 'last', 'ended', 'again');
    shown = false; burst = 0; off = -1; last = -1; auto = false;
    if (loud) { stage.beam.power = 0; loud = false; }
  }

  function update(p, dt) {
    if (begin && p >= LOAD_AT) { begin(); begin = null; v08.load(); }
    const up = room.up && built && table, target = scroll.target;

    // ── 스크롤 없이 알아서 가기: 07 → 08에 이어 100%까지 ──
    // 92% 자리 판정은 js/scene78.js와 같은 값(ZONE[0] - 5e-5)으로 맞춘다: 스크롤 자리를 정수 px로만 두는 브라우저(Safari)에서는 92%가 1px(진행 약 4e-5)까지 못 미칠 수 있다
    const inside = up && target >= ZONE[0] - 5e-5 && target < ZONE[1] - 1e-5;
    if (scroll.quiet < WAIT || !up) auto = false;
    else if (!auto && inside) { auto = true; pos = target; }
    if (auto) {
      pos = Math.min(pos + (ZONE[1] - ZONE[0]) / FLY * dt, ZONE[1]);
      scroll.drive(pos);
      if (pos >= ZONE[1]) auto = false;
    }

    if (!up || p < END_AT) { rest(); return; }
    body.classList.add('end');

    // ── 켜진 도시: 전환 영상의 끝 장이 걸리면 V08이 30번 장부터 이어진다. 되돌아가면 다시 30번 장에 세워 둔다 ──
    const el = v08.el;
    if (!on) {
      v08.frame(START);
      if (p >= ZONE[0] - 0.0004 && rise.top && v08.ready && !el.seeking && Math.abs(el.currentTime - (START + 0.5) / FPS) < 0.5 / FPS) { v08.play(); on = true; last = -1; }
    } else if (p < ZONE[0] - 0.0008 && off < 0) { v08.pause(); on = false; }
    plate.on = on;
    body.classList.toggle('last', on);                                               // 끝 화면에 오면 왼쪽 위 로고가 사라진다

    // ── 구름 판: 크게 지나가며 00과 같은 크기로 붙는다 ──
    const settle = smooth(CLOUD[0], CLOUD[1], p), thick = smooth(CLOUD[0], CLOUD[0] + CLOUD_IN, p);
    stage.clouds.forEach((c, i) => { c.zoom = 1 + (1 - settle) * CLOUD_BIG[i]; c.fade = thick; });

    // ── 로고 · 링크 · PLAY IT AGAIN ──
    const want = on && p >= UI_AT;
    if (want !== shown && off < 0) {
      shown = want;
      body.classList.toggle('ended', shown);
      if (shown) { cue('logoOn'); burst = 1; }
    }
    // 로고 뒤에서 빛줄기가 한 번 퍼진다(둘레의 켜진 창 · 폭죽 빛이 로고 자리에서 바깥으로 끌린다)
    if (burst > 0) {
      burst = shown ? Math.max(burst - dt / BURST, 0) : 0;
      const box = hero.querySelector('.logo').getBoundingClientRect(), bm = stage.beam;
      bm.x = box.left + box.width / 2; bm.y = box.top + box.height / 2; bm.power = 1.4 * burst * burst; bm.reach = 3; bm.core = 0; bm.points.length = 0;
      loud = true;
    } else if (loud) { stage.beam.power = 0; loud = false; }

    // ── 폭죽 소리: 영상의 장면을 지날 때(반복 영상이라 끝에서 처음으로 넘어가는 것도 센다) ──
    if (on && off < 0) {
      const now = Math.floor(el.currentTime * FPS + 0.01);
      if (last >= 0 && now !== last && (now - last + 240) % 240 < 30) {            // 오래 멈췄다 돌아온 때(다른 탭)는 건너뛴다
        const passed = (f) => (now > last ? f > last && f <= now : f > last || f <= now);
        for (const b of bursts) {
          const side = (b.xy[0] * 2 - 1) * 0.7, size = b.radius / 40 * FIRE;
          if (passed(b.launch)) cue('fireUp', side, size);
          if (passed(b.frame)) cue('fireBurst', side, size);
        }
      }
      last = now;
    }

    // ── PLAY IT AGAIN: 두 영상을 같은 시간으로 돌리며 바깥부터 끈다. 다 꺼지면 그대로 00 ──
    start.keep = shown || off >= 0;                                                  // 로고가 뜨면 꺼진 도시 영상을 미리 같은 시간으로 돌려 둔다(누르는 순간 바로 섞을 수 있게)
    if (start.keep) {
      v00.play();
      const a = v00.el, len = el.duration || 8, gap = ((a.currentTime - el.currentTime) % len + len * 1.5) % len - len / 2;
      if (Math.abs(gap) > 0.04 && !a.seeking && a.readyState >= 2 && el.readyState >= 2) a.currentTime = (el.currentTime + 0.05) % len;   // 옮기는 데 드는 시간만큼 앞서 맞춘다
    }
    if (off >= 0) {
      off += dt;
      uniforms.uGo.value = off;
      if (off >= SPAN + HOME_LATE + LAMP_OFF[LAMP_OFF.length - 1][0] + 0.22 + AFTER) {
        stage.show(v00, 0);                                                          // 무대의 영상 판을 꺼진 도시로 바꿔 두고(도시 판은 다음 프레임에 걷힌다: 둘은 같은 그림)
        start.keep = false;
        v08.pause(); on = false;
        body.classList.remove('end', 'last', 'ended', 'again');
        shown = false; off = -1; last = -1;
        restart();                                                                   // 스크롤 맨 위 · 잠금 · 00 시작 화면
      }
    }
  }

  return { update };
}
