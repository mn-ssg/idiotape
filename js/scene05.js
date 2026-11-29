// 05 애니메이션 (46 – 64%) · 실시간 3D 없음(전환 영상 + 애니메이션 영상)
// 04에서 다 감고 불이 들어오면, 스크롤 없이 알아서 간다: 43 → 46%(1.2초, 제목이 사라짐) → 46 – 48% 전환 영상 V05a(5초 제 속도)
// → 48%에서 흰 화면이 0.4초 동안 애니메이션(V05b · 1분 19초 · 곡이 나옴)으로 섞인다 → 애니메이션이 흐르는 만큼 스크롤도 48 → 64%로 간다 → 끝나면 64%(06 앞)에서 멈춤.
// V05a: 카세트가 눈앞(04 끝 화면과 같은 장)에서 도크로 날아가 위 슬롯에 꽂히고, 릴이 돌며 렌즈에서 빛 화면이 켜져 커지다가 화면을 덮어 흰 화면이 된다.
// 스크롤: 전환 영상(46 – 48%)은 스크롤 자리 = 영상 자리다. 사람이 스크롤하면 알아서 가던 것을 멈추고 그 자리의 장면을 보여 주며, 1초 동안 손을 떼면 다시 알아서 간다.
// 애니메이션(48 – 64%)은 스크롤에서 '한 자리'다: 안에 있는 동안 스크롤 자리는 영상이 정하고, 사람이 스크롤하면 영상을 빨리 돌리는 게 아니라
// 아래로 = 다음으로 넘어감(64% · 06 앞, 영상은 끝 장면), 위로 = 앞으로 돌아감(전환 영상의 끝 · 흰 화면, 거기서부터는 다시 스크롤로 되감긴다). 한 번 쓸어내린 스크롤(관성 포함)은 한 번만 친다.
// 06 쪽에서 위로 스크롤해 들어오거나 전환 영상이 끝나 들어오면 애니메이션은 처음부터 재생된다. 위로 되돌아가 04 자리(43%)에 서면 다시 끌고 가지 않는다(카세트를 다시 감으면 또 간다).
// 재생 게이지에서: PLAY를 누르면 멈춤 · 다시 누르면 이어서 재생, 선을 누르거나 끌면 그 시간으로 옮겨 간다(스크롤 자리도 같이 옮겨짐).
// 코드로 얹는 것: 빛 화면 테두리 일렁임 · 렌즈 빛줄기(자리는 assets/data/DT_V05a.json) · 재생 게이지와 소리 크기(#s05) · 효과음(날아감 · 꽂힘 · 릴 · 빛 화면 켜짐 · 커짐)
import * as THREE from 'three';
import { NOISE } from './stage.js';
import { cue, song, songVolume } from './audio.js';

export const TAKE = 0.46;          // 여기부터 배경은 전환 영상 V05a(첫 장 = 04 끝 화면). 04의 3D 카세트는 여기서 영상 속 카세트로 바뀐다
export const HAND = 0.458;         // 여기부터 46%까지 04의 불 켜진 방이 V05a 첫 장으로 섞인다
const LOAD_AT = 0.3;               // 03 방 안(30%)에 오면 전환 영상을 읽기 시작
const FROM = 0.43;                 // 04 멈춤 자리: 다 감고 불이 들어오면 여기서 떠난다
const ZONE = 0.445;                // 여기부터는 05 구간: 손을 떼고 있으면 알아서 이어 간다
const PLAY = [0.48, 0.64];         // 애니메이션 구간(안에서는 영상 자리가 스크롤 자리를 정한다)
const LEAD = 1.2;                  // 43 → 46% 가는 시간(초)
const FLY = 5;                     // 전환 영상 길이(초) · 150장
const FRAMES = 150, FPS = 30;
const MIX = 0.4;                   // 흰 화면 → 애니메이션으로 섞이는 시간(초)
const WAIT = 1;                    // (전환 영상에서) 사람이 스크롤을 멈춘 뒤 다시 알아서 가기까지(초)
const STEP = 2e-5;                 // 애니메이션 안에서 이만큼(약 0.6px) 넘게 스크롤이 움직이면 사람이 스크롤한 것으로 본다
const LENGTH = 79.9;               // 애니메이션 길이(초). 영상을 읽으면 그 값으로 바뀐다
// 전환 영상의 장면에 맞춘 효과음 [장, 이름]: 카세트가 떠남 · 슬롯 바닥에 닿기 직전 · 릴이 돌기 시작 · 빛 화면이 켜짐 · 커지기 시작(흰 화면까지)
const CUES = [[2, 'tapeFly'], [50, 'dockIn'], [56, 'dockReel'], [62, 'screenOn'], [100, 'screenGrow']];
const EDGE = 0.22;                 // 빛 화면 테두리 일렁임 세기(전환 영상)
const EDGE_PLAY = 0.08;            // 애니메이션이 나오는 동안(화면 가장자리에 옅게)
const BEAM = 0.4;                  // 렌즈 빛줄기 세기

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const two = (n) => String(n).padStart(2, '0');
const clock = (s) => `${two(Math.floor(s / 60))}:${two(Math.floor(s % 60))}`;

// 빛 화면 위에 더하는 빛: 테두리가 일렁이고(빛 막의 가장자리가 숨 쉬듯 들락날락), 렌즈에서 화면 아랫변으로 가는 빛살이 흐른다
const LIGHT_FRAG = /* glsl */`
  uniform vec2 uC[4];              // 빛 화면 네 모서리(화면 0 – 1 · 왼쪽 아래가 0,0): 왼쪽 아래 → 오른쪽 아래 → 오른쪽 위 → 왼쪽 위
  uniform vec3 uLens;              // 렌즈 가운데 x, y · 폭 절반
  uniform float uAspect, uTime, uEdge, uBeam;
  varying vec2 vUv;
  ${NOISE}
  float side(vec2 p, vec2 a, vec2 b) { vec2 e = b - a; return (e.x * (p.y - a.y) - e.y * (p.x - a.x)) / max(length(e), 1e-5); }   // 변에서 안쪽으로 들어온 거리
  void main() {
    vec2 k = vec2(uAspect, 1.0);
    vec2 p = vUv * k, a = uC[0] * k, b = uC[1] * k, c = uC[2] * k, d = uC[3] * k;
    float under = side(p, a, b);
    float inside = min(min(under, side(p, c, d)), min(side(p, b, c), side(p, d, a)));
    float wide = length(b - a);
    vec3 col = vec3(0.0);

    // 테두리: 가운데에서 본 방향마다 다르게, 천천히 들락날락 + 잘게 반짝임
    vec2 dir = normalize(p - (a + b + c + d) * 0.25 + 1e-5);
    float wave = noise(dir * 1.8 + vec2(uTime * 0.3, -uTime * 0.24));
    float fine = noise(dir * 5.0 + vec2(-uTime * 0.8, uTime * 0.6));
    float band = wide * 0.03;
    float x = (inside - band * 0.5 - (wave - 0.5) * band * 0.8) / band;
    col += vec3(1.0, 0.93, 0.88) * exp(-x * x * 2.0) * (0.35 + 0.65 * fine) * uEdge;

    // 빛줄기: 렌즈와 이 점을 잇는 선이 화면 아랫변과 만나는 자리(u)마다 빛살의 밝기가 다르다
    vec2 lens = uLens.xy * k, r = p - lens, e = b - a;
    float den = r.x * e.y - r.y * e.x;
    if (uBeam > 0.0 && under < 0.0 && abs(den) > 1e-6) {
      float s = ((a.x - lens.x) * e.y - (a.y - lens.y) * e.x) / den;       // 1보다 크면 이 점은 렌즈와 아랫변 사이
      float u = ((a.x - lens.x) * r.y - (a.y - lens.y) * r.x) / den;       // 아랫변 위 자리 0 – 1
      if (s >= 1.0 && u > 0.0 && u < 1.0) {
        float v = 1.0 / s;                                                 // 렌즈 0 – 아랫변 1
        float ray = pow(noise(vec2(u * 44.0, uTime * 0.5)), 3.0) * 1.5 + pow(noise(vec2(u * 15.0 + 4.0, -uTime * 0.3)), 2.0) * 0.5;
        float soft = smoothstep(0.0, 0.1, u) * smoothstep(1.0, 0.9, u) * smoothstep(0.03, 0.22, v) * (1.0 - smoothstep(0.7, 1.0, v));
        col += mix(vec3(1.0, 0.25, 0.65), vec3(1.0, 0.9, 0.9), v) * ray * soft * pow(1.0 - 0.8 * v, 1.2) * uBeam;
      }
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

// room: 03 · 04와 주고받는 것(js/scene03.js). 받는 것: room.desk · room.lit(04 불 켜진 방 영상) · room.wound(다 감음) · room.ready(04가 끝나 떠나도 됨). 넣는 것: room.leave · room.gone · room.white
export function createScene05(stage, scroll, room) {
  const v05a = stage.video('assets/video/V05a.mp4', { lazy: true });                 // 전환 영상(스크롤로 돌림). 03에 오면 읽기 시작
  const v05b = stage.video('assets/video/V05b.mp4', { sound: true, lazy: true });    // 애니메이션(제 속도로 재생 · 곡이 들어 있음). 책상 앞에 오면 읽기 시작
  const el = v05b.el;
  room.film = v05b;                                                                  // 06이 이 영상의 끝 장면에서 이어받는다
  const box = document.querySelector('#s05'), bar = box.querySelector('.bar i'), seen = box.querySelector('.time b'), total = box.querySelector('.time span');
  el.addEventListener('loadedmetadata', () => { total.textContent = clock(el.duration); });
  // 소리 크기(VOL): 선을 끌거나 누르면 곡 세기가 바뀐다. 0 – 100 → 0 – 1
  const vol = box.querySelector('#vol'), volNo = box.querySelector('.vol b');
  const setVol = () => { const v = vol.value / 100; songVolume(v); vol.style.setProperty('--v', v); volNo.textContent = vol.value; };
  vol.addEventListener('input', setVol);
  setVol();

  let data = null;                                                                   // 프레임마다 빛 화면 네 모서리 · 렌즈 자리
  fetch('assets/data/DT_V05a.json').then((r) => r.json()).then((d) => { data = d; });

  // ── 빛 화면 위에 더하는 빛(화면 전체 한 장) ──
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uC: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] }, uLens: { value: new THREE.Vector3() },
    uAspect: { value: 1 }, uTime: { value: 0 }, uEdge: { value: 0 }, uBeam: { value: 0 },
  };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, fragmentShader: LIGHT_FRAG,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false,
  }));
  sheet.frustumCulled = false;
  scene.add(sheet);
  const glow = stage.layer(scene, camera);

  let auto = false, pos = 0, rolling = false, wired = false;   // (전환 영상까지) 알아서 가는 중 · 그 자리(진행) · 애니메이션이 제 속도로 재생 중 · 곡을 소리 출구에 걸었는지
  let passed = false, last = -1, second = -1;                  // 이번에 감은 뒤 05 구간에 들어온 적이 있음 · 직전 장(효과음) · 게이지에 적힌 초
  let watching = false, fromWhite = false, shownT = 0;         // 애니메이션이 지금 장면임 · 흰 화면에서(처음부터) 시작해야 함 · 화면에 걸린 애니메이션 자리(초)
  let driven = 0, gesture = -1;                                // 직전에 놓은 스크롤 자리 · 이미 받아들인 스크롤 동작 번호(scroll.gesture)

  // ── 게이지: 멈춤 · 재생 버튼, 선을 누르거나 끌어 시간 옮기기 ──
  const state = box.querySelector('.state'), stateText = state.querySelector('span'), track = box.querySelector('.bar');
  let paused = false, seek = null, dragging = false;           // 멈춤 · 옮겨 갈 자리(선 위 0 – 1, 없으면 null) · 선을 끄는 중
  state.addEventListener('click', () => { paused = !paused; });
  const along = (e) => { const r = track.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width); };
  track.addEventListener('pointerdown', (e) => { dragging = true; seek = along(e); track.setPointerCapture(e.pointerId); });
  track.addEventListener('pointermove', (e) => { if (dragging) seek = along(e); });
  for (const type of ['pointerup', 'pointercancel']) track.addEventListener(type, () => { dragging = false; });

  function update(p, dt, time) {
    const dur = el.duration || LENGTH, span = PLAY[1] - PLAY[0];
    if (p >= LOAD_AT) v05a.load();
    if (room.desk) v05b.load();
    room.leave = room.desk ? smooth(ZONE, HAND, p) : 0;
    room.gone = room.desk && p >= TAKE;

    const target = scroll.target;                                                    // 지금 스크롤 자리(따라가는 중인 p가 아니라 실제 자리)
    const span05 = (t) => PLAY[0] + span * t / dur;                                  // 애니메이션 자리(초) → 진행
    // 애니메이션으로 들어감: 처음 자리에 놓고, 화면이 흰 화면이 되면 처음부터 재생한다. 들어오게 한 스크롤 동작은 여기서 다 쓴 것으로 친다
    const enter = () => { watching = true; fromWhite = true; paused = false; pos = PLAY[0]; gesture = scroll.gesture; scroll.drive(pos); driven = scroll.target; };
    // 애니메이션에서 나감. next: 다음(64%, 영상은 끝 장면) · 아니면 앞(전환 영상의 끝. 화면은 그 장면에 멈춘 채 흰 화면으로 넘어간다)
    const leave = (next) => {
      watching = rolling = paused = false;
      v05b.pause();
      gesture = scroll.gesture;
      if (next) shownT = dur;
      scroll.drive(next ? PLAY[1] : PLAY[0] - 0.0005);
    };
    if (!room.desk) { auto = watching = rolling = paused = false; v05b.pause(); }
    if (seek !== null && !watching && room.desk && p >= PLAY[0] && p < PLAY[1]) enter();   // 멈춰 있는 화면에서 게이지를 누름

    if (watching) {
      // ── 애니메이션 안: 스크롤 자리는 영상이 정한다 ──
      if (seek !== null) {                                                           // 게이지 선을 누르거나 끄는 중: 그 시간으로. 끄는 동안은 재생을 쉬고, 놓으면(멈춤이 아니면) 거기서부터 재생
        pos = PLAY[0] + span * Math.min(seek, 0.999);
        fromWhite = false;
        if (rolling) { rolling = false; v05b.pause(); }
      }
      const moved = target - driven;
      if (seek === null && Math.abs(moved) > STEP && scroll.gesture !== gesture) leave(moved > 0);   // 사람이 스크롤함(새 동작): 아래로 = 다음, 위로 = 앞
      else {
        if (rolling) {
          pos = span05(el.currentTime);                                              // 재생 중에는 영상이 시계: 스크롤이 영상을 따라간다
          if (paused) { rolling = false; v05b.pause(); }
          else if (el.ended || el.currentTime >= dur - 0.04) leave(true);   // 끝: 64%(06 앞)에서 멈춤
        } else if (!paused && !dragging && v05b.ready && (!fromWhite || Math.abs(p - PLAY[0]) < 0.0003)) {   // 처음부터일 때는 화면이 따라와 흰 화면이 된 뒤에 시작한다
          const t = (pos - PLAY[0]) / span * dur;
          if (Math.abs(el.currentTime - t) > 0.05) el.currentTime = t;
          if (!wired) { song(el); wired = true; }
          v05b.play();
          rolling = true; fromWhite = false;
        }
        if (watching) {
          scroll.drive(pos); driven = scroll.target;                                 // 같은 스크롤 동작의 나머지(관성)는 여기서 지워진다
          if (rolling) shownT = el.currentTime; else if (!fromWhite) shownT = (pos - PLAY[0]) / span * dur;
        }
      }
    } else {
      // ── 애니메이션 앞: 스크롤 없이 알아서 가기(43 → 46% → 전환 영상 → 애니메이션) ──
      if (!room.wound) passed = false; else if (target >= ZONE) passed = true;
      const leaving = room.ready && !passed && target >= FROM - 0.0005 && target < ZONE;   // 04가 막 끝남: 한 번만 끌고 간다
      const inside = target >= ZONE && target < PLAY[0];
      if (!room.desk || scroll.quiet < WAIT) auto = false;                           // 사람이 스크롤하는 중
      else if (!auto && (leaving || inside)) { auto = true; pos = target; }
      if (auto) {
        if (pos < TAKE) pos = Math.min(pos + (TAKE - FROM) / LEAD * dt, TAKE);
        else pos = Math.min(pos + (PLAY[0] - TAKE) / FLY * dt, PLAY[0]);
        scroll.drive(pos);
        if (pos >= PLAY[0]) { auto = false; enter(); }
      } else if (room.desk && scroll.gesture !== gesture && target >= PLAY[0] && target < PLAY[1] - STEP * 2) enter();   // 사람이 스크롤해서 들어옴(전환 영상 쪽에서든 06 쪽에서든)
    }
    if (!dragging) seek = null;

    // ── 배경 ──
    const f = clamp((p - TAKE) / (PLAY[0] - TAKE)) * (FRAMES - 1);                   // 전환 영상의 장(스크롤 자리 그대로)
    v05a.frame(f);
    if (!room.desk || p < HAND) {                                                    // 아직 04(또는 그 앞)
      glow.on = false;
      stage.glow = 1; stage.shade = 0;
      box.classList.remove('show');
      room.white = 0;
      last = -1;
      shownT = 0;
      if (v05b.ready && !rolling) v05b.frame(0);                                     // 처음 장에 맞춰 둔다
      return;
    }
    const playing = p >= PLAY[0];
    if (!watching) { if (!playing) shownT = 0; else if (p >= PLAY[1]) shownT = dur; }   // 앞에 있으면 처음 장, 다 지났으면 끝 장
    const t = shownT;                                                                // 화면에 걸린 애니메이션 자리(초)
    if (v05b.ready && !rolling) v05b.frame(Math.min(t * FPS, dur * FPS - 1));        // 멈춰 있거나 옮기는 동안은 그 자리의 장면
    if (p >= PLAY[1]) {                                                              // 06(js/scene06.js)이 이어받음: 배경 · 가장자리 어둡게 · 블룸 · 방 소리는 06이 넣는다
      glow.on = false;
      box.classList.remove('show');
      last = -1;
      return;
    }
    const mixed = playing ? clamp((p - PLAY[0]) / (span * MIX / dur)) : 0;           // 흰 화면 ↔ 애니메이션: 구간 첫머리(영상 0.4초 길이)에서 섞인다
    if (p < TAKE) stage.mix(room.lit, v05a, clamp((p - HAND) / (TAKE - HAND)));
    else stage.mix(v05a, v05b, mixed);
    stage.shade = mixed;                                                             // 애니메이션이 나오는 동안은 가장자리를 조금 더 어둡게

    // ── 효과음: 전환 영상의 장면을 앞으로 지날 때 ──
    const now = p >= TAKE && !playing ? f : -1;
    for (const [at, name] of CUES) if (last >= 0 && last < at && now >= at && now - last < 30) cue(name);
    last = now;

    // ── 빛 화면 테두리 · 렌즈 빛줄기 ──
    const shown = playing ? FRAMES - 1 : v05a.at;                                    // 지금 화면에 올라와 있는 장
    const corners = data && p >= TAKE ? data.frames[shown] : null;
    const lit = playing ? 1 : smooth(62, 72, shown), flash = playing ? 1 : smooth(132, 147, shown);
    room.white = p < TAKE ? 0 : playing ? 1 : smooth(118, 147, shown);
    stage.glow = p < TAKE ? 1 : playing ? 0 : 1 - smooth(58, 70, shown);                // 빛 화면이 켜지면 블룸을 끈다(넓게 밝은 화면이 번져 로고 · 애니메이션이 하얗게 날아가지 않게)
    glow.on = !!corners;
    if (corners) {
      const W = window.innerWidth, H = window.innerHeight;
      corners.forEach(([x, y], i) => { const at = stage.toScreen(x, y); uniforms.uC.value[i].set(at.x / W, 1 - at.y / H); });
      const lens = data.lens[shown], at = stage.toScreen(lens[0], lens[1]);
      uniforms.uLens.value.set(at.x / W, 1 - at.y / H, lens[2]);
      uniforms.uAspect.value = W / H;
      uniforms.uTime.value = time;
      uniforms.uEdge.value = playing ? EDGE_PLAY * mixed : EDGE * lit * (1 - flash);
      uniforms.uBeam.value = playing ? 0 : BEAM * smooth(60, 72, shown) * (1 - flash);
    }

    // ── 재생 게이지 ──
    const shown05 = playing && mixed > 0.6 && p < PLAY[1] - 0.0005;
    box.classList.toggle('show', shown05);
    if (box.classList.contains('paused') !== paused) { box.classList.toggle('paused', paused); stateText.textContent = paused ? 'PAUSE' : 'PLAY'; }
    if (playing) {
      bar.style.transform = `scaleX(${clamp(t / dur)})`;
      if (Math.floor(t) !== second) { second = Math.floor(t); seen.textContent = clock(second); }
    }
  }

  return { update };
}
