// 06 → 07 넘어가기 (76 – 80%) · 게임 화면 밖으로 → CRT 둘레를 돌아 → 창문 밖으로 → 아파트 앞 70 m
// 스크롤을 따라 돈다(76 – 81%는 1.5배 느리게 · js/scroll.js). 위로 스크롤하면 그대로 거꾸로 돌아간다.
// → 74.4 – 76%(게임을 고르지 않고 넘어온 때): 영상 속 TV 위에 실시간 CRT(M6)가 같은 자리로 겹쳐지고, 화면에 결과 화면(코드로 그린 판)이 켜진다
// → 76 – 78% 전환 영상 V67a(60장): 화면에서 뒤로 · 위로 빠지며 내려다보고(그 화면이 방의 CRT), CRT 둘레를 왼쪽으로 60° 돈다.
//   영상에는 CRT가 없어서(그림자만) 실시간 CRT를 영상과 같은 카메라로 얹는다
// → 78 – 79.2% 전환 영상 V67b(45장): 창문으로 빠져나간다. 밖으로 나오면 CRT 겹은 창 구멍 모양으로만 보인다(벽에 가려진 부분은 그리지 않음)
// → 79.2 – 80% 실시간 3D: 영상 끝 장면과 같은 자리의 아파트(M9)로 바꾸고 70 m 뒤 · 12° 내려다보는 자리까지 크게 빠진다.
//   방 안은 창 뒤에 붙인 그림(I67a), 땅 그림자와 창 불빛 번짐은 그림(I67b). 아파트 뒤 도시 영상 판은 07(js/scene07.js)이 이 3D 공간에 넣는다
// 카메라 · 창 구멍 · 아파트 자리 · 빛은 재료 assets/data/DT_V67.json 그대로.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { glb } from './loaders.js';
import { cue, wind, ambience } from './audio.js';

const LOAD_AT = 0.5;               // 05 애니메이션 중(50%)에 이 장면의 재료를 읽기 시작
const WARM = [0.744, 0.751];       // 영상 속 TV 위에 실시간 CRT가 겹쳐지는 구간(V06c 끝 장에 멈춰 있는 동안)
const ON = [0.751, 0.7585];        // 결과 화면이 켜지는 구간
const IN = 0.76;                   // 여기부터 배경은 V67a
const ORBIT = [0.76, 0.78];        // V67a(60장)
const PASS = [0.78, 0.792];        // V67b(45장)
const FLY = [0.792, 0.80];         // 실시간: 창 앞 → 70 m 뒤
const FRAMES_A = 60, FRAMES_B = 45;
const FOV = 45, VIDEO_ASPECT = 16 / 9;
const CRT_AT = [0, 0.85, -3.48];   // 책상 위 CRT 자리(03과 같음). 06부터는 정면(0°)을 본다
const CRT_ENV = 1.5;               // CRT에 닿는 방 빛 세기
const FILL = 0.45;                 // CRT에 고르게 닿는 방 빛. 영상 속 TV의 테두리 밝기에 맞춘 값(빛 지도만으로는 더 어둡다)
// 영상에는 방의 빛이 CRT에 닿은 모습이 없으므로(CRT를 빼고 렌더), 블렌더 방 세트에서 CRT 가까이 있는 빛 둘을 같은 자리에 놓는다. 세기는 블렌더에서 CRT를 넣고 뽑은 장면에 맞춘 값
const LAMP = { at: [-0.867, 1.215, -3.872], color: [1.0, 0.74, 0.46], power: 1.2 };      // 책상 스탠드(왼쪽): 옆면 · 윗면
const DECK = { at: [0, 0.79, -3.36], color: [0.15, 1.0, 0.75], power: 1.7, wide: 0.5, count: 5, top: 0.19 };   // 게임기 불빛(아래 앞 · 가로로 긴 빛이라 작은 빛 여럿으로 나눠 놓는다): 조작부. top = 빛보다 이만큼 위(m)까지만 닿음(그 위 화면 테두리는 튀어나온 가운데 띠에 가려 어둡다)
const KNOB = 3;                    // 조작부 노브 · 단추 불빛 밝기
const LED = 3;                     // CRT 아래 청록 줄 밝기(06 방에서는 켜져 있음)
const MELT = 0.03;                 // 영상 끝 장면이 아파트 3D 위에서 녹아 사라지는 구간(FLY의 이만큼)
const GAMES = [['ln', 'LOOP NIGHT', '#19d3c5', '25, 211, 197'], ['nc', 'NEVER CITY', '#ff4fd8', '255, 79, 216'], ['lwr', 'LIVE WIRE RACER', '#ffc21a', '255, 194, 26']];   // 재료 이름 · 이름 · 색(06과 같음)

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const rad = THREE.MathUtils.degToRad;

// CRT 화면: 굽은 유리 위에 결과 화면. 켜지기 전에는 영상 속 TV처럼 어둡게 지직거리고, 켜질 때는 가운데 한 줄에서 위아래로 벌어진다
const SCREEN_GLSL = /* glsl */`
  #ifdef USE_EMISSIVEMAP
    vec2 sUv = vEmissiveMapUv;                                        // 유리 위 자리(왼쪽 위가 0, 0)
    float roll = sin(sUv.y * 9.0 - uTime * 1.7);                      // 천천히 흘러내리는 띠
    vec2 cUv = sUv + vec2(sin(sUv.y * 46.0 + uTime * 2.3) * 0.0008 + roll * 0.0005, 0.0);
    vec3 pic = texture2D(emissiveMap, cUv).rgb * 1.2;
    float snow = fract(sin(dot(floor(sUv * vec2(240.0, 160.0)) + floor(uTime * 24.0) * 7.13, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 idle = vec3(0.7, 0.95, 1.0) * (0.015 + 0.03 * snow);        // 꺼진 듯 지직거리는 빈 화면
    float open = 0.5 * smoothstep(0.0, 0.7, uShow);                   // 위아래로 벌어진 정도
    float away = abs(sUv.y - 0.5) - open;
    float line = (1.0 - smoothstep(0.0, 0.01, abs(away))) * (1.0 - smoothstep(0.55, 1.0, uShow)) * step(0.001, uShow);   // 벌어지는 끝의 밝은 줄
    vec3 c = mix(idle, pic, step(away, 0.0) * step(0.001, uShow)) + vec3(0.8, 0.95, 1.0) * line * 1.4;
    float fine = 1.0 - smoothstep(0.2, 0.45, fwidth(sUv.y) * 150.0);  // 멀어서 줄이 뭉개질 때는 주사선을 뺀다
    c *= 1.0 - 0.18 * fine * (0.5 - 0.5 * sin(sUv.y * 942.48));       // 주사선 150줄
    c *= 0.94 + 0.06 * roll;
    vec2 rim = abs(sUv - 0.5) * 2.0;
    c *= 1.0 - 0.45 * pow(max(rim.x, rim.y), 5.0);                    // 가장자리는 어둡게
    totalEmissiveRadiance = c;
  #endif
`;

// room: 03 – 06과 주고받는 것(js/scene03.js). 넣는 것: room.away(배경을 이 장면이 이어받음 → 06은 손을 뗀다) · room.outside(창밖으로 나간 정도 0 – 1 → 방 기계음이 잦아든다). 받는 것: room.up(07 → 08이 배경을 이어받음) · room.lift(그때 아파트를 비출 카메라)
// game: 06(js/scene06.js). busy = 게임을 골라 진행 중(그동안은 TV 화면을 06이 쓴다) · done = 이번에 해 본 게임
export function createScene67(stage, room, game) {
  let begin = null;
  const go = new Promise((ok) => { begin = ok; });
  const v67a = stage.video('assets/video/V67a.mp4', { lazy: true });                 // CRT 둘레 돌기(스크롤로 돌림)
  const v67b = stage.video('assets/video/V67b.mp4', { lazy: true });                 // 창 지나가기(스크롤로 돌림)

  let data = null, trackA = null, trackB = null, cross = 12;                          // cross: 카메라가 창을 나서는 장(V67b)
  go.then(() => fetch('assets/data/DT_V67.json')).then((r) => r.json()).then((d) => {
    const pose = (f) => ({ p: new THREE.Vector3(...f.p), q: new THREE.Quaternion(...f.q), win: f.win || null });
    trackA = d.V67a.track.map(pose); trackB = d.V67b.track.map(pose);
    cross = Math.max(d.V67b.track.findIndex((f) => f.win), 1);
    data = d;
    build();
  });

  // ── 1. CRT(실시간 3D · 방 좌표) ──
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, VIDEO_ASPECT, 0.02, 30);
  scene.add(camera);                                                                 // 카메라에 창 구멍 가림 판을 붙인다
  const layer = stage.layer(scene, camera);
  let envRoom = false;
  go.then(() => new HDRLoader().loadAsync('assets/img/M7_room.hdr')).then((map) => {  // TV 앞에서 본 방(06과 같은 빛 지도: 06 끝의 밝은 방)
    map.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = new THREE.PMREMGenerator(stage.renderer).fromEquirectangular(map).texture;
    map.dispose();
    envRoom = true;
    warm();
  });
  scene.environmentIntensity = CRT_ENV;
  scene.add(new THREE.AmbientLight(0xdff3ff, FILL));
  // 가까운 빛 둘은 번들거림 없이 바탕색만 밝힌다(three의 점 빛을 그대로 쓰면 매끈한 플라스틱 · 금속에 밝은 점이 여럿 맺힌다) → 몸통 재질에 직접 넣는다
  const glows = [{ at: new THREE.Vector3(...LAMP.at), color: new THREE.Color(...LAMP.color).multiplyScalar(LAMP.power), top: 99 }];
  for (let i = 0; i < DECK.count; i++) glows.push({ at: new THREE.Vector3(DECK.at[0] + (i / (DECK.count - 1) - 0.5) * DECK.wide, DECK.at[1], DECK.at[2]), color: new THREE.Color(...DECK.color).multiplyScalar(DECK.power / DECK.count), top: DECK.top });
  const near = { uGlowAt: { value: glows.map(() => new THREE.Vector3()) }, uGlowCol: { value: glows.map((g) => g.color) }, uGlowTop: { value: glows.map((g) => g.top) }, uUp: { value: new THREE.Vector3() } };   // uGlowAt: 카메라 기준 자리(매 프레임 넣음)
  const NEAR_GLSL = /* glsl */`#include <lights_fragment_end>
    for (int i = 0; i < ${glows.length}; i++) {
      vec3 toLight = uGlowAt[i] + vViewPosition;
      float far2 = max(dot(toLight, toLight), 0.03);                 // 빛 바로 옆(아래 모서리 노란 덮개)이 지나치게 타지 않게
      float reach = 1.0 - smoothstep(uGlowTop[i] - 0.03, uGlowTop[i] + 0.03, -dot(toLight, uUp));   // 빛보다 얼마나 위인가
      reflectedLight.directDiffuse += BRDF_Lambert(material.diffuseColor) * uGlowCol[i] * reach * max(dot(normal, toLight * inversesqrt(far2)), 0.0) / far2;
    }`;
  const inverse = new THREE.Matrix4();                                 // 방향이 있는 빛은 굽은 유리에 밝은 점이 맺혀서, 방향 없는 빛으로 채운다

  // 결과 화면(코드로 그림): 해 본 게임 셋 · 몇 개 했는지. 06 TV 시작 화면과 같은 글꼴 · 색
  const tv = document.createElement('canvas'); tv.width = 1210; tv.height = 800;
  const tg = tv.getContext('2d'), tvTex = new THREE.CanvasTexture(tv);
  tvTex.colorSpace = THREE.SRGBColorSpace; tvTex.flipY = false;
  let drawn = '';
  const logos = GAMES.map(([id]) => { const img = new Image(); img.onload = () => { drawn = ''; }; go.then(() => { img.src = `assets/img/I06_logo_${id}.png`; }); return img; });
  function drawResult() {
    const done = game.done, key = done.map(Number).join('') + logos.map((l) => +(l.complete && l.naturalWidth > 0)).join('');
    if (key === drawn) return;
    drawn = key;
    const W = tv.width, H = tv.height, ink = '242, 239, 233', mono = '"Martian Mono", monospace', count = done.filter(Boolean).length;
    tg.fillStyle = '#0b1a20'; tg.fillRect(0, 0, W, H);                  // 켜진 브라운관의 푸른 바탕(영상 속 방에 TV 빛이 비치고 있다)
    tg.fillStyle = `rgba(${ink}, 0.035)`;
    for (let x = 55; x < W; x += 55) tg.fillRect(x, 0, 1, H);
    for (let y = 50; y < H; y += 50) tg.fillRect(0, y, W, 1);
    tg.textBaseline = 'alphabetic';
    tg.font = `22px ${mono}`; tg.letterSpacing = '2px';
    tg.fillStyle = `rgba(${ink}, 0.95)`; tg.textAlign = 'left'; tg.fillText('IDIOTAPE GAME SYSTEM', 120, 150);
    tg.textAlign = 'right'; tg.fillText('RESULT', W - 120, 150);
    tg.fillStyle = `rgba(${ink}, 0.4)`; tg.fillRect(120, 172, W - 240, 1);
    tg.font = '800 112px "Syne", sans-serif'; tg.letterSpacing = '0px';
    tg.fillStyle = `rgba(${ink}, 1)`; tg.textAlign = 'center'; tg.fillText('GAME OVER', W / 2, 312);
    const tw = 300, th = 168, gap = 35, x0 = (W - tw * 3 - gap * 2) / 2, y0 = 368;
    GAMES.forEach(([, name, color, rgb], i) => {                         // 게임 셋: 해 본 게임은 그 게임 색으로 켜진다
      const x = x0 + i * (tw + gap), on = done[i], img = logos[i];
      if (on) { tg.fillStyle = `rgba(${rgb}, 0.13)`; tg.fillRect(x, y0, tw, th); }
      tg.strokeStyle = on ? color : `rgba(${ink}, 0.3)`; tg.lineWidth = on ? 3 : 1.5;
      tg.strokeRect(x + 1.5, y0 + 1.5, tw - 3, th - 3);
      if (img.complete && img.naturalWidth) {
        const k = Math.min(232 / img.naturalWidth, 104 / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
        tg.globalAlpha = on ? 1 : 0.26;
        tg.drawImage(img, x + (tw - w) / 2, y0 + (th - h) / 2, w, h);
        tg.globalAlpha = 1;
      }
      tg.font = `15px ${mono}`; tg.letterSpacing = '2px'; tg.textAlign = 'left';
      tg.fillStyle = on ? color : `rgba(${ink}, 0.4)`; tg.fillText(`0${i + 1}  ${on ? 'PLAYED' : 'NOT PLAYED'}`, x, y0 + th + 30);
    });
    const bx = x0, bw = tw * 3 + gap * 2, by = 622;                       // 막대: 셋 가운데 몇 개
    tg.fillStyle = `rgba(${ink}, 0.22)`; tg.fillRect(bx, by, bw, 14);
    tg.fillStyle = `rgba(${ink}, 0.95)`; tg.fillRect(bx, by, bw * count / 3, 14);
    tg.font = `17px ${mono}`;
    tg.fillStyle = `rgba(${ink}, 0.9)`; tg.textAlign = 'left'; tg.fillText(`CHIPS PLAYED  ${count} / 03`, bx, by + 50);
    tg.fillStyle = `rgba(${ink}, 0.4)`; tg.textAlign = 'right'; tg.fillText('(C) IDIOTAPE  PULSE', bx + bw, by + 50);
    tvTex.needsUpdate = true;
  }

  const glass = { uTime: { value: 0 }, uShow: { value: 0 } };
  const skins = [];
  let crt = null, solid = -1;
  go.then(() => glb(stage.renderer).loadAsync('assets/models/M6.glb')).then(({ scene: root }) => {
    const tube = root.getObjectByName('screen');
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material.transparent = true;                                   // 영상 속 TV 위로 겹쳐질 때 서서히 나타나게(중간에 바꾸면 멈칫해서 처음부터 켜 둔다)
      skins.push(o.material);
      for (const v of Object.values(o.material)) if (v && v.isTexture) stage.renderer.initTexture(v);
      if (o.material.name === 'M6_led') o.material.emissiveIntensity = LED;
      if (/^E_led/.test(o.material.name)) o.material.emissiveIntensity = KNOB;
      if (o !== tube && o.parent !== tube) {                            // 몸통: 가까운 빛 둘
        o.material.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, near);
          sh.fragmentShader = `uniform vec3 uGlowAt[${glows.length}], uGlowCol[${glows.length}], uUp;\nuniform float uGlowTop[${glows.length}];\n` + sh.fragmentShader.replace('#include <lights_fragment_end>', NEAR_GLSL);
        };
        o.material.customProgramCacheKey = () => 'crt67body';
        return;
      }
      o.material.emissive.set(0xffffff);                               // 화면: 결과 화면이 유리에서 빛난다
      o.material.emissiveMap = tvTex;
      o.material.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, glass);
        sh.fragmentShader = 'uniform float uTime, uShow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', SCREEN_GLSL);
      };
      o.material.customProgramCacheKey = () => 'crt67';
    });
    root.position.set(...CRT_AT);
    scene.add(root);
    crt = root;
    warm();
  });
  // 셰이더를 미리 만들어 둔다(CRT가 처음 나타나는 순간 멈칫하지 않게)
  function warm() {
    if (!crt || !envRoom) return;
    camera.position.set(0, 1.149, -3.03); camera.updateMatrixWorld();
    stage.renderer.compile(scene, camera);
  }

  // 창 구멍 가림 판(깊이만 씀): 카메라가 창밖에 있을 때, 창 구멍(영상 속 자리) 밖은 벽에 가려 CRT가 보이지 않는다
  const veil = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  veil.renderOrder = -5; veil.frustumCulled = false; veil.visible = false;
  camera.add(veil);
  const holes = new Map();                                                           // 장 번호 → 가림 판 모양
  function hole(i, win) {
    if (!holes.has(i)) {
      const d = 0.05, hh = Math.tan(rad(FOV / 2)) * d, hw = hh * VIDEO_ASPECT, big = 40 * d;
      const wall = new THREE.Shape([new THREE.Vector2(-big, -big), new THREE.Vector2(big, -big), new THREE.Vector2(big, big), new THREE.Vector2(-big, big)]);
      wall.holes.push(new THREE.Path(win.map(([x, y]) => new THREE.Vector2((x * 2 - 1) * hw, (1 - y * 2) * hh))));
      holes.set(i, new THREE.ShapeGeometry(wall).translate(0, 0, -d));
    }
    return holes.get(i);
  }

  // ── 2. 아파트(실시간 3D · 아파트 좌표: 바닥 가운데가 원점, 정면이 +Z) ──
  const town = new THREE.Scene();
  const eye = new THREE.PerspectiveCamera(FOV, VIDEO_ASPECT, 0.3, 900);
  town.add(eye);
  const layerOut = stage.layer(town, eye);
  const night = new THREE.Mesh(new THREE.SphereGeometry(600, 16, 8), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, depthWrite: false }));   // 아파트 뒤는 검은 밤(07의 도시 영상 판이 준비되면 숨긴다)
  night.renderOrder = -10;
  town.add(night);
  // 영상 끝 장면을 화면 가득 얹은 판: 아파트 3D로 바뀌는 순간 영상(움직임 번짐이 있음)이 녹아 사라지게
  const last = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: v67b.texture, transparent: true, depthTest: false, depthWrite: false }));
  last.renderOrder = 20;
  { const d = 1, hh = Math.tan(rad(FOV / 2)) * d; last.scale.set(hh * VIDEO_ASPECT, hh, 1); last.position.z = -d; }
  eye.add(last);

  let apt = null, envOut = false, warmed = false, ground = null;
  const from = { p: new THREE.Vector3(), q: new THREE.Quaternion(), v: new THREE.Vector3() }, to = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  go.then(() => new HDRLoader().loadAsync('assets/img/M9_night.hdr')).then((map) => {  // 아파트 앞에서 본 밤 도시
    map.mapping = THREE.EquirectangularReflectionMapping;
    town.environment = new THREE.PMREMGenerator(stage.renderer).fromEquirectangular(map).texture;
    map.dispose();
    envOut = true;
    build();
  });
  go.then(() => glb(stage.renderer).loadAsync('assets/models/M9.glb')).then(({ scene: root }) => {
    apt = root;
    build();
  });
  const picture = (src, into) => new THREE.TextureLoader().load(src, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; into.map = tex; into.needsUpdate = true; into.visible = true; stage.renderer.initTexture(tex); });
  // 투명한 그림 판(땅 · 창 불빛 번짐): 재료의 opacity와 투명 가장자리는 화면 색(sRGB)으로 겹칠 때의 값이다. 이 무대는 빛 값(선형)으로 겹치므로 그대로 쓰면 훨씬 밝게 번진다 → 화면 색으로 곱한 뒤 빛 값으로 바꿔 내보낸다
  const sheet = (src, opacity, add) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, uOpacity: { value: opacity } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform float uOpacity; varying vec2 vUv; void main() { vec4 t = texture2D(map, vUv); float a = t.a * uOpacity; gl_FragColor = vec4(pow(t.rgb * a, vec3(2.2)), a); }',
      transparent: true, depthWrite: false, visible: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    });
    new THREE.TextureLoader().load(src, (tex) => { mat.uniforms.map.value = tex; mat.visible = true; stage.renderer.initTexture(tex); });   // 색 공간을 주지 않는다: 그림의 화면 색 값을 그대로 읽음
    return mat;
  };

  function build() {
    if (!data || !apt || !envOut || warmed) return;
    const a = data.apartment, m = data.m9;
    town.environmentIntensity = m.environmentIntensity;
    const each = (name, fn) => apt.getObjectByName(name).traverse((o) => { if (o.isMesh) fn(o.material); });
    each('front', (mat) => { mat.emissiveIntensity = m.frontEmissiveIntensity; });      // 구운 창 불빛
    for (const name of ['glass', 'led', 'sign']) each(name, (mat) => { mat.emissiveIntensity = 0; });   // 도시 불이 켜질 때(07) 올린다
    apt.traverse((o) => { if (o.isMesh) for (const v of Object.values(o.material)) if (v && v.isTexture) stage.renderer.initTexture(v); });
    town.add(apt);
    // 창 뒤 방 그림
    const c = data.card.corners, card = new THREE.Mesh(new THREE.PlaneGeometry(c[1][0] - c[0][0], c[2][1] - c[1][1]), new THREE.MeshBasicMaterial({ visible: false }));
    card.position.set((c[0][0] + c[1][0]) / 2, (c[1][1] + c[2][1]) / 2, c[0][2]);
    picture('assets/img/I67a_room.webp', card.material);
    // 땅: 아파트 그림자 · 창 불빛이 든 그림(가장자리는 투명)
    const g = data.ground; ground = new THREE.Mesh(new THREE.PlaneGeometry(g.width, g.depth).rotateX(-Math.PI / 2), sheet('assets/img/I67b_ground.webp', 1, false));
    ground.position.set(...g.center); ground.renderOrder = -8;
    // 창 불빛 번짐(더하기)
    const w = data.glow, glow = new THREE.Mesh(new THREE.PlaneGeometry(w.width, w.height), sheet('assets/img/I67b_glow.png', w.opacity, true));
    glow.position.set(...w.center); glow.renderOrder = 5;
    town.add(card, ground, glow);
    // 카메라 길: 영상 끝 자리(속도를 이어받음) → 70 m 뒤 · 12° 내려다봄
    from.p.set(...a.cameraEnd.p); from.q.set(...a.cameraEnd.q);
    from.v.set(...a.cameraEnd.velocity).multiplyScalar((FLY[1] - FLY[0]) * FRAMES_B / (PASS[1] - PASS[0]) / data.fps);   // 영상이 돌던 빠르기(스크롤 기준)를 그대로
    to.p.set(...a.F.p); to.q.setFromEuler(new THREE.Euler(rad(a.F.rx), rad(a.F.ry), 0, 'YXZ'));
    eye.position.copy(from.p); eye.quaternion.copy(from.q); eye.updateMatrixWorld();
    stage.renderer.compile(town, eye);                                                // 셰이더를 미리 만들어 둔다(바뀌는 순간 멈칫하지 않게)
    warmed = true;
  }

  // 영상은 화면을 꽉 채우게 잘리므로(가로가 긴 화면에서는 위아래가 잘림) 시야각을 그만큼 줄인다
  function fit(cam) {
    const aspect = window.innerWidth / window.innerHeight;
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(FOV / 2)) * Math.min(VIDEO_ASPECT / aspect, 1)));
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
  }

  let lastA = -1, lastB = -1, lastP = -1;                                             // 직전 장 · 진행(효과음)
  let arrive = 0;                                                                    // 70 m 자리에 온 정도 0 – 1(07이 읽는다)
  function update(p, dt, time) {
    if (begin && p >= LOAD_AT) { begin(); begin = null; v67a.load(); v67b.load(); }
    const here = room.desk && p >= WARM[0] && !game.busy;
    if (!here) {
      layer.on = layerOut.on = false;
      room.away = false; room.outside = 0;
      arrive = 0;
      ambience(0, 1);
      lastA = lastB = lastP = -1;
      return;
    }
    if (ground) ground.visible = !room.up;
    if (room.up) {                                                     // 07 → 08(js/scene78.js)이 배경을 이어받음: 전환 영상 위에 아파트만 남긴다(영상의 카메라 그대로 · 땅과 밤 공은 숨김). 화면 밖으로 나가면 끈다. 되돌아오면 70 m 자리 그대로
      const lift = warmed ? room.lift() : null;                        // 지금 화면에 걸린 영상 장의 카메라(아파트가 화면에 없으면 null)
      layer.on = false; layerOut.on = !!lift;
      if (lift) { eye.position.copy(lift.p); eye.quaternion.copy(lift.q); fit(eye); eye.updateMatrixWorld(); }
      night.visible = last.visible = false;
      room.away = true; room.outside = 1;
      ambience(0.9, 1);
      return;
    }

    // ── 배경 ──
    const fa = clamp((p - ORBIT[0]) / (ORBIT[1] - ORBIT[0])) * (FRAMES_A - 1), fb = clamp((p - PASS[0]) / (PASS[1] - PASS[0])) * (FRAMES_B - 1);
    v67a.frame(fa); v67b.frame(fb);
    let taken = false;
    if (p >= PASS[0] && v67b.ready) { stage.show(v67b, 0); taken = true; }
    else if (p >= IN && v67a.ready) { stage.show(v67a, 0); taken = true; }
    room.away = taken;
    const showA = stage.showing === v67a, showB = stage.showing === v67b;
    const atB = showB ? Math.min(v67b.at, FRAMES_B - 1) : 0;                           // 지금 화면에 올라와 있는 장
    const pose = !trackA ? null : showB ? trackB[atB] : trackA[showA ? Math.min(v67a.at, FRAMES_A - 1) : 0];
    const fly = warmed && showB && atB >= FRAMES_B - 1 && p >= PASS[1];               // 영상이 끝 장까지 온 뒤에 아파트 3D로 바꾼다

    // ── 효과음: 앞으로 지날 때 ──
    const nowA = p >= IN && p < PASS[0] ? fa : -1, nowB = p >= PASS[0] ? fb : -1;
    if (lastP >= 0 && lastP < ON[0] && p >= ON[0] && p - lastP < 0.01) cue('tvOn');                       // 결과 화면이 켜짐
    if (lastA >= 0 && lastA < 2 && nowA >= 2 && nowA - lastA < 30) cue('tvAway');                         // 화면에서 물러남
    if (lastB >= 0 && lastB < cross - 5 && nowB >= cross - 5 && nowB - lastB < 30) wind();                // 창문을 지나는 바람
    lastA = nowA; lastB = nowB; lastP = p;
    room.outside = showB ? smooth(cross - 5, cross + 6, atB) : 0;                      // 방 기계음이 잦아들고
    ambience(room.outside * 0.9, 1);                                                   // 밤 도시의 공기 소리가 들린다(드론 소리는 뺌)

    // ── 1. CRT ──
    layer.on = !!pose && !!crt && envRoom && !fly;
    if (layer.on) {
      camera.position.copy(pose.p); camera.quaternion.copy(pose.q);
      fit(camera); camera.updateMatrixWorld();
      inverse.copy(camera.matrixWorld).invert();
      glows.forEach((g, i) => near.uGlowAt.value[i].copy(g.at).applyMatrix4(inverse));
      near.uUp.value.set(0, 1, 0).transformDirection(inverse);
      const fade = p >= IN ? 1 : smooth(WARM[0], WARM[1], p);
      if (fade !== solid) { for (const m of skins) m.opacity = fade; solid = fade; }
      drawResult();
      glass.uTime.value = time;
      glass.uShow.value = p >= IN ? 1 : smooth(ON[0], ON[1], p);
      veil.visible = showB && !!pose.win;
      if (veil.visible) veil.geometry = hole(atB, pose.win);
    }

    // ── 2. 아파트 ──
    layerOut.on = fly;
    arrive = 0;
    if (fly) {
      const u = clamp((p - FLY[0]) / (FLY[1] - FLY[0])), u2 = u * u, u3 = u2 * u;
      arrive = u;
      eye.position.copy(from.p).multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(from.v, u3 - 2 * u2 + u).addScaledVector(to.p, 3 * u2 - 2 * u3);   // 영상의 속도로 떠나 70 m 자리에 멈춘다
      eye.quaternion.slerpQuaternions(from.q, to.q, ease(u));
      fit(eye); eye.updateMatrixWorld();
      last.material.opacity = 1 - smooth(0, MELT, u);
      last.visible = last.material.opacity > 0.001;
    }
  }

  // 07(js/scene07.js)에 넘기는 것: 아파트 좌표의 3D 공간 · 카메라 · 검은 밤 공 · 아파트 모델(준비되면) · 아파트 3D가 화면에 걸려 있는가 · 70 m 자리에 온 정도
  return { update, out: { town, eye, night, get apt() { return warmed ? apt : null; }, get on() { return layerOut.on; }, get arrive() { return arrive; } } };
}
