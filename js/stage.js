// 배경 무대: 블렌더 영상 판 + 구름 판 2장 + 화면 전체 효과(블룸 · 창 불빛 떨림 · 비네트 · 검게 꺼짐 · 그레인).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const FOV = 15;                              // 카메라 세로 시야각
const DIST = 10;                             // 카메라에서 영상 판까지
const FOLLOW = 0.1;                          // 매 프레임 남은 거리의 10%씩 따라감 (60fps 기준)
const VIDEO_ASPECT = 16 / 9;
const FPS = 30;                              // 영상 규격: 30fps

const QUAD_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

export const NOISE = /* glsl */`
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

// 구름 판: 노이즈 셰이더, 계속 흐름. 마우스가 머무는 자리는 구름이 서서히 흩어지고, 떠나면 천천히 다시 찬다.
const CLOUD_FRAG = /* glsl */`
  uniform float uTime, uScale, uSpeed, uOpacity, uZoom, uFade;
  uniform vec2 uSeed, uShade, uRes;
  uniform sampler2D uMask;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 uv = (vUv - 0.5) / uZoom + 0.5;                                           // 구름에 가까워지면 커짐
    vec2 p = uv * vec2(${VIDEO_ASPECT.toFixed(4)}, 1.0) * uScale + uSeed + uTime * uSpeed * vec2(1.0, 0.3);
    float w = fbm(p * 0.7 + uTime * uSpeed * 0.5);
    vec2 q = p + 1.1 * vec2(w, 1.0 - w);                                           // 모양이 천천히 바뀜
    float n = fbm(q);
    float gone = texture2D(uMask, gl_FragCoord.xy / uRes + (w - 0.5) * 0.06).r;    // 0 그대로 … 1 다 흩어짐
    float edge = 0.53 + gone * 0.3;                                                // 옅은 가장자리부터 말라 들어감
    float a = smoothstep(edge, edge + 0.13, n) * (1.0 - gone * gone);
    float lit = clamp((n - fbm(q + vec2(0.09, 0.06))) * 5.0 + 0.5, 0.0, 1.0);      // 한쪽에서 빛을 받아 볼록해 보임
    gl_FragColor = vec4(mix(uShade.x, uShade.y, lit) * vec3(0.78, 0.9, 1.08), a * uOpacity * uFade);   // 밤 도시에 맞춘 푸른 기
  }
`;

// 구름이 흩어진 정도를 담는 작은 그림. 매 프레임 마우스 둘레는 조금씩 올라가고, 나머지는 조금씩 내려간다.
const MASK_FRAG = /* glsl */`
  uniform sampler2D uPrev;
  uniform vec2 uMouse;
  uniform float uAspect, uRadius, uOn, uUp, uDown;
  varying vec2 vUv;
  void main() {
    float c = texture2D(uPrev, vUv).r;
    float d = length((vUv - uMouse) * vec2(uAspect, 1.0));
    float want = uOn * (1.0 - smoothstep(uRadius * 0.15, uRadius, d));
    gl_FragColor = vec4(mix(c, want, want > c ? uUp : uDown), 0.0, 0.0, 1.0);
  }
`;

// 배경 흐리기(가로 · 세로 한 번씩). 3D 겹을 그리기 전에 걸어서 영상(과 그 위에 덮은 그림)만 흐려진다
const BLUR = {
  uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } },
  vertexShader: QUAD_VERT,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec2 uDir;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv) * 0.227027;
      c += (texture2D(tDiffuse, vUv + uDir * 1.384615) + texture2D(tDiffuse, vUv - uDir * 1.384615)) * 0.316216;
      c += (texture2D(tDiffuse, vUv + uDir * 3.230769) + texture2D(tDiffuse, vUv - uDir * 3.230769)) * 0.070270;
      gl_FragColor = c;
    }
  `,
};

// 화면 전체 효과: 채도 · 창 불빛 떨림 · 비네트 · 검게 꺼짐 · 그레인
const FX = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uSat: { value: 1 }, uVignette: { value: 0.55 }, uGrain: { value: 0.06 },
    uLight: { value: new THREE.Vector2(0.5, 0.5) }, uDim: { value: 0 }, uAspect: { value: 1 }, uBlack: { value: 0 } },
  vertexShader: QUAD_VERT,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uSat, uVignette, uGrain, uDim, uAspect, uBlack;
    uniform vec2 uLight;
    varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSat);
      c *= 1.0 - uDim * (1.0 - smoothstep(0.0, 0.24, length((vUv - uLight) * vec2(uAspect, 1.0))));   // 창 불빛이 떨릴 때 그 둘레만 어두워짐
      c *= 1.0 - uVignette * smoothstep(0.3, 0.85, length(vUv - 0.5));
      c *= 1.0 - uBlack;                                                                             // 화면이 검게 꺼짐
      c += (hash(gl_FragCoord.xy + fract(uTime) * 311.7) - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

// ── 빛줄기(07 도시에 불): 손바닥 자리에서 빛이 뻗어 나간다 ──
// 화면에서 밝은 곳(손 둘레의 켜진 창 · 손이 지나간 빛 꼬리 · 손바닥 빛)만 반 크기 그림에 따로 모으고, 그 빛을 손 자리에서 바깥으로 길게 끌어 본 그림에 더한다.
// 빛을 끄는 부분은 Erkaman/glsl-godrays(MIT · github.com/Erkaman/glsl-godrays · GPU Gems 3 "Volumetric Light Scattering as a Post-Process")의 godrays()를 옮긴 것
const RAY_POINTS = 12;
const RAY_SOURCE = /* glsl */`
  uniform sampler2D tDiffuse;
  uniform vec2 uLight;
  uniform float uAspect, uReach, uCore;
  uniform vec4 uPoints[${RAY_POINTS}];                                // 빛 꼬리 점: 자리 x, y · 세기 · 색(0 청록 – 1 자홍)
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tDiffuse, vUv).rgb;
    vec2 d = (vUv - uLight) * vec2(uAspect, 1.0);
    vec3 lit = max(c - 0.35, 0.0) * 0.55 * exp(-dot(d, d) / (uReach * uReach));   // 손 둘레의 켜진 창
    vec3 glow = vec3(1.0, 0.94, 0.86) * uCore * exp(-dot(d, d) / 0.0006);  // 손바닥 가운데
    for (int i = 0; i < ${RAY_POINTS}; i++) {
      vec4 pt = uPoints[i];
      if (pt.z <= 0.0) continue;
      vec2 e = (vUv - pt.xy) * vec2(uAspect, 1.0);
      float r = 0.01 + 0.022 * pt.z;
      glow += mix(vec3(0.10, 0.83, 0.77), vec3(1.0, 0.31, 0.85), pt.w) * pt.z * 0.55 * exp(-dot(e, e) / (r * r));
    }
    gl_FragColor = vec4(lit + glow, 1.0);
  }
`;
const RAY_MARCH = /* glsl */`
  uniform sampler2D tSrc;
  uniform vec2 uLight;
  varying vec2 vUv;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 godrays(float density, float weight, float decay, float exposure, sampler2D occlusionTexture, vec2 screenSpaceLightPos, vec2 uv) {
    vec3 fragColor = vec3(0.0);
    vec2 deltaTextCoord = (uv - screenSpaceLightPos) * (1.0 / 44.0) * density;
    vec2 textCoo = uv - deltaTextCoord * hash(gl_FragCoord.xy);        // 띠가 지지 않게 시작 자리를 조금씩 어긋나게
    float illuminationDecay = 1.0;
    for (int i = 0; i < 44; i++) {
      textCoo -= deltaTextCoord;
      fragColor += texture2D(occlusionTexture, textCoo).xyz * illuminationDecay * weight;
      illuminationDecay *= decay;
    }
    return fragColor * exposure;
  }
  void main() { gl_FragColor = vec4(godrays(0.92, 0.05, 0.965, 1.0, tSrc, uLight, vUv), 1.0); }
`;
const RAY_JOIN = /* glsl */`
  uniform sampler2D tDiffuse, tSrc, tShaft;
  uniform float uPower;
  varying vec2 vUv;
  void main() { gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb + (texture2D(tShaft, vUv).rgb * 0.8 + texture2D(tSrc, vUv).rgb * 0.3) * uPower, 1.0); }
`;
class RaysPass extends Pass {
  constructor() {
    super();
    const target = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.src = target(); this.shaft = target();
    this.light = { value: new THREE.Vector2(0.5, 0.5) };
    this.points = { value: Array.from({ length: RAY_POINTS }, () => new THREE.Vector4()) };
    const quad = (fragmentShader, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: QUAD_VERT, fragmentShader, depthTest: false, depthWrite: false }));
    this.source = quad(RAY_SOURCE, { tDiffuse: { value: null }, uLight: this.light, uAspect: { value: 1 }, uReach: { value: 0.5 }, uCore: { value: 1 }, uPoints: this.points });
    this.march = quad(RAY_MARCH, { tSrc: { value: this.src.texture }, uLight: this.light });
    this.join = quad(RAY_JOIN, { tDiffuse: { value: null }, tSrc: { value: this.src.texture }, tShaft: { value: this.shaft.texture }, uPower: { value: 0 } });
  }
  setSize(w, h) { this.src.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.shaft.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); }
  render(renderer, writeBuffer, readBuffer) {
    this.source.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.src); this.source.render(renderer);
    renderer.setRenderTarget(this.shaft); this.march.render(renderer);
    this.join.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.join.render(renderer);
  }
}

// ── 화면 일그러짐(07): 퍼져 나가는 충격파 고리 + 디지털 글리치(색 번짐 · 밀린 조각 · 잡음) ──
// 충격파: pmndrs/postprocessing(Zlib · github.com/pmndrs/postprocessing)의 ShockWaveEffect(shock-wave.frag)를 화면 기준으로 줄여 옮김
// 글리치: three.js(MIT · github.com/mrdoob/three.js r187) examples/jsm/shaders/DigitalGlitch.js를 세기(uGlitch)로 조절하게 옮김
const WARP = {
  uniforms: { tDiffuse: { value: null }, tDisp: { value: null }, uShock: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uAspect: { value: 1 }, uGlitch: { value: 0 },
    uSeed: { value: 0.02 }, uSeedX: { value: 0.02 }, uSeedY: { value: 0.02 }, uDistX: { value: 0.5 }, uDistY: { value: 0.6 }, uAngle: { value: 0 } },
  vertexShader: QUAD_VERT,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse, tDisp;
    uniform vec4 uShock[2];                                             // 고리: 가운데 x, y · 반지름 · 세기
    uniform float uAspect, uGlitch, uSeed, uSeedX, uSeedY, uDistX, uDistY, uAngle;
    varying vec2 vUv;
    float rand(vec2 co) { return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 p = vUv, offset = vec2(0.0);
      for (int i = 0; i < 2; i++) {
        vec4 s = uShock[i];
        if (s.w <= 0.0) continue;
        vec2 difference = (p - s.xy) * vec2(uAspect, 1.0);
        float distance = length(difference), waveSize = 0.07 + s.z * 0.1;
        if (distance > s.z && distance < s.z + waveSize) {
          float cosSin = (1.0 - cos((distance - s.z) * 6.2832 / waveSize)) * 0.5;
          vec2 push = cosSin * s.w * difference / max(distance, 0.0001) / vec2(uAspect, 1.0);
          p -= push;
          offset += push * 0.35;                                        // 고리 자리에서는 색도 조금 갈라진다
        }
      }
      if (uGlitch > 0.0) {
        float disp = texture2D(tDisp, p * uSeed * uSeed).r, col_s = 0.05;
        if (uGlitch > 0.6) {                                            // 세게 터질 때만 가로 · 세로 띠가 뒤집힌다
          if (p.y < uDistX + col_s && p.y > uDistX - col_s * uSeed) p.y = uSeedX > 0.0 ? 1.0 - (p.y + uDistY) : uDistY;
          if (p.x < uDistY + col_s && p.x > uDistY - col_s * uSeed) p.x = uSeedY > 0.0 ? uDistX : 1.0 - (p.x + uDistX);
        }
        float hard = smoothstep(0.5, 1.0, uGlitch) * 0.5;               // 조각이 밀리는 것도 세게 터질 때만(약할 때는 색 번짐과 잡음뿐)
        p.x += disp * uSeedX * (uSeed / 5.0) * hard;
        p.y += disp * uSeedY * (uSeed / 5.0) * hard;
        offset += 0.008 * uGlitch * vec2(cos(uAngle), sin(uAngle));
      }
      vec3 c = vec3(texture2D(tDiffuse, p + offset).r, texture2D(tDiffuse, p).g, texture2D(tDiffuse, p - offset).b);
      c += 0.1 * uGlitch * rand(vec2(floor(gl_FragCoord.x * 0.5) * uSeed, floor(gl_FragCoord.y * 0.5) * uSeed * 50.0));
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.z = DIST;

  const world = new THREE.Group();   // 영상 판 + 구름 판 묶음
  scene.add(world);

  // 영상 판 두 장: 뒤는 지금 영상, 앞은 새 영상이 서서히 덮으며 바뀜
  const plane = new THREE.PlaneGeometry(1, 1);
  const back = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const front = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
  front.visible = false;
  front.renderOrder = 1;
  world.add(back, front);

  // 흩어진 정도 그림(두 장을 번갈아 씀)
  const rt = () => new THREE.WebGLRenderTarget(320, 180, { type: THREE.HalfFloatType, depthBuffer: false });
  let maskA = rt(), maskB = rt();
  const maskMat = new THREE.ShaderMaterial({
    uniforms: {
      uPrev: { value: null }, uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 },
      uRadius: { value: 0.3 },   // 흩어지는 크기: 화면 높이의 30%
      uOn: { value: 0 }, uUp: { value: 0 }, uDown: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
    fragmentShader: MASK_FRAG,
  });
  const maskScene = new THREE.Scene();
  maskScene.add(new THREE.Mesh(plane, maskMat));

  // 구름 판 2장 · 앞 · 뒤 다른 속도
  const shared = { uMask: { value: null }, uRes: { value: new THREE.Vector2(1, 1) } };
  const cloud = (z, scale, speed, opacity, shade, seed) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uScale: { value: scale }, uSpeed: { value: speed }, uOpacity: { value: opacity },
        uShade: { value: new THREE.Vector2(...shade) }, uSeed: { value: new THREE.Vector2(...seed) },
        uZoom: { value: 1 }, uFade: { value: 1 }, ...shared,
      },
      vertexShader: QUAD_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(plane, mat);
    mesh.position.z = z;
    mesh.renderOrder = 2;
    world.add(mesh);
    return mesh;
  };
  //                    깊이  무늬 크기  속도   진하기  밝기(그늘, 빛)  무늬 자리
  const clouds = [cloud(0.6, 2.4, 0.012, 0.6, [0.015, 0.14], [3.1, 7.7]), cloud(1.4, 1.5, 0.03, 0.62, [0.03, 0.3], [11.3, 2.4])];

  // 3D 물체의 계단 현상을 줄임. 레티나(2배)에서는 화소가 충분해 끈다(켜면 느려짐)
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: renderer.getPixelRatio() >= 2 ? 0 : 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const blurs = [new ShaderPass(BLUR), new ShaderPass(BLUR), new ShaderPass(BLUR), new ShaderPass(BLUR)];   // 가로 · 세로를 두 번(좁게 한 번, 넓게 한 번)
  for (const b of blurs) { b.enabled = false; composer.addPass(b); }
  // 배경 위에 얹는 실시간 3D 겹(02 물체 · 03 CRT · 04 카세트)은 장면이 layer()로 이 자리(블룸 앞)에 넣는다
  const BLOOM = 0.18;
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM, 0.4, 0.75);   // 세기 · 번짐 · 밝기 문턱
  const rays = new RaysPass();                                 // 빛줄기(07): 3D 겹까지 그린 뒤, 블룸 앞
  rays.enabled = false;
  composer.addPass(rays);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const warp = new ShaderPass(WARP);                           // 충격파 고리 · 글리치(07)
  warp.enabled = false;
  { // 글리치 조각 무늬: 작은 잡음 그림(three.js GlitchPass와 같은 방식)
    const size = 64, d = new Float32Array(size * size);
    for (let i = 0; i < d.length; i++) d[i] = Math.random();
    const tex = new THREE.DataTexture(d, size, size, THREE.RedFormat, THREE.FloatType);
    tex.needsUpdate = true;
    warp.uniforms.tDisp.value = tex;
  }
  composer.addPass(warp);
  const fx = new ShaderPass(FX);
  composer.addPass(fx);
  const shocks = [];                                           // 퍼져 나가는 충격파 고리(최대 둘)
  let glitchFor = 0, glitchLeft = 0, glitchPower = 0, glitchTick = 0;

  const stage = {
    zoom: 1,                        // 배경 크기 목표값(버튼에 올렸을 때)
    pointer: new THREE.Vector2(),   // 마우스 자리(화면 px)
    clear: 0,                       // 1이면 마우스 둘레 구름이 흩어짐
    dim: 0,                         // 창 불빛이 어두워진 정도 0 – 1
    black: 0,                       // 화면이 검게 꺼진 정도 0 – 1
    blank: false,                   // true면 영상 없이 검은 공간(02)
    shade: 0,                       // 가장자리를 더 어둡게 0 – 1(05 애니메이션: 밝은 장면에서도 구석의 로고 · 글자가 읽히게. 피그마 화면 05의 '가장자리 어둡게')
    glow: 1,                        // 블룸(밝은 곳이 번지는 빛) 세기 0 – 1. 넓게 밝은 화면에서는 줄인다(05 빛 화면 · 애니메이션: 번지면 화면 속 그림이 하얗게 날아감)
    blur: 0,                        // 배경(영상)이 흐려진 정도 0 – 1. 3D 겹은 또렷하게 남는다(03 CRT가 다가올 때 · 04 초점이 옮겨 갈 때)
    // 빛줄기(07): x, y = 빛이 뻗어 나오는 자리(화면 px) · power = 세기(0이면 꺼짐) · reach = 둘레의 켜진 창을 어디까지 빛으로 칠지(화면 높이 기준) · core = 그 자리의 빛 덩어리 세기
    // points = 빛 꼬리 점들 [x, y, 세기 0 – 1, 색 0 청록 – 1 자홍] (최대 12개)
    beam: { x: 0, y: 0, power: 0, reach: 0.5, core: 1, points: [] },
    noise: 0,                       // 화면 잡음을 더 얹는 정도 0 – 1(07 불이 들어오는 순간)
    shock, glitch,
    get showing() { return shown; },   // 지금 배경에 걸린 영상
    clouds: [{ zoom: 1, fade: 1 }, { zoom: 1, fade: 1 }],   // 구름 판 뒤 · 앞: 크기 · 진하기
    get sat() { return fx.uniforms.uSat.value; },
    set sat(v) { fx.uniforms.uSat.value = v; },
    renderer, video, poster, show, mix, setLight, toScreen, layer, image, plate, update,
  };

  const srgb = (tex) => { tex.colorSpace = THREE.SRGBColorSpace; return tex; };
  // 영상들을 붙여 두는 자리(무대 뒤, 2px). 보이지는 않는다
  const shelf = document.createElement('div');
  shelf.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;pointer-events:none;z-index:-1';
  shelf.setAttribute('aria-hidden', 'true');
  document.body.appendChild(shelf);
  const ticks = [];                                          // 영상마다 매 프레임 할 일

  // 영상 하나를 준비한다. loop면 반복 재생용, 아니면 스크롤로 돌리는 용(frame으로 장면을 고름)
  // sound: 소리를 끄지 않음(05 애니메이션) · lazy: 처음에는 읽지 않고 load()를 부를 때 읽기 시작(큰 영상이 앞 장면 영상을 밀어내지 않게)
  function video(src, { loop = false, sound = false, lazy = false } = {}) {
    const el = document.createElement('video');
    Object.assign(el, { src, muted: !sound, loop, playsInline: true, preload: lazy ? 'none' : 'auto' });
    el.style.cssText = 'display:block;width:2px;height:2px';
    shelf.appendChild(el);                                   // 문서에 붙여 둔다(무대 뒤 2px): 문서 밖 영상은 브라우저가 새 장면을 늦게 내주거나(크롬) 안 내줄 수 있다(사파리)
    const texture = srgb(new THREE.VideoTexture(el));
    const fresh = () => { texture.needsUpdate = true; };
    el.addEventListener('loadeddata', fresh);

    // 스크롤로 돌리는 영상: 한 장으로 옮긴 뒤, 그 장이 실제로 준비됐을 때(브라우저의 장면 알림) 그림을 올리고 at을 바꾼다.
    // '옮김 끝(seeked)' 알림만 믿으면 사파리에서는 새 장면이 한 박자 늦게 준비돼 옛 장면이 그대로 남고, 3D만 먼저 가서 따로 논다(11-30)
    let want = -1, busy = false, at = 0, loaded = false;
    let moved = 0, hold = false, again = 0;                  // 옮김이 끝난 뒤 지난 프레임 수 · 올린 그림을 한 번 그릴 때까지 다음 옮김을 미룸 · 멈춰 있을 때 몇 번 더 올림
    const seek = () => {
      if (busy || hold || want < 0 || el.readyState < 1) return;   // 아직 읽지 않은 영상(lazy)은 읽힌 뒤에 그 장으로 간다
      const t = (want + 0.5) / FPS;
      if (Math.abs(el.currentTime - t) < 0.4 / FPS) return;
      busy = true; moved = 0;
      el.currentTime = t;
    };
    const landed = (frame) => { at = frame; texture.needsUpdate = true; busy = false; moved = 0; hold = true; again = 6; };
    el.addEventListener('seeked', () => { moved = 1; });
    if ('requestVideoFrameCallback' in el) {
      const onFrame = (now, meta) => {
        if (busy && moved > 0 && !el.seeking) landed(Math.floor(meta.mediaTime * FPS + 0.01));   // 이 장이 지금 그림으로 올릴 수 있는 장
        el.requestVideoFrameCallback(onFrame);
      };
      el.requestVideoFrameCallback(onFrame);
    }
    // 매 프레임, 화면을 그린 뒤에 부른다
    const tick = () => {
      if (busy && moved > 0 && ++moved > 4 && !el.seeking) landed(Math.round(el.currentTime * FPS - 0.5));   // 장면 알림이 오지 않는 브라우저: 조금 기다렸다 넘어간다
      hold = false;                                          // 방금 올린 그림을 그렸다: 다음 장으로 옮겨도 된다
      if (!busy) {
        if (again > 0 && !el.seeking && el.paused) { again--; texture.needsUpdate = true; }   // 멈춰 있으면 몇 번 더 올린다(늦게 준비된 장면도 놓치지 않게)
        seek();
      }
    };
    ticks.push(tick);
    el.addEventListener('loadedmetadata', seek);
    return {
      el, texture,
      get ready() { if (!loaded) loaded = el.readyState >= 2; return loaded; },   // 한 번 그림이 올라온 뒤로는 계속 준비된 것으로 본다(자리를 옮겨 찾는 동안에도 직전 장면이 걸려 있음)
      get at() { return at; },                     // 지금 화면에 올라와 있는 장(스크롤로 돌리는 영상)
      load() { if (el.preload !== 'auto') { el.preload = 'auto'; el.load(); } },
      frame(f) { want = Math.round(f); seek(); },
      play() { want = -1; if (el.paused) el.play().catch(() => {}); },   // 재생을 시작하면 frame()으로 골라 둔 장은 잊는다(자리를 옮긴 뒤 옛 장으로 되돌아가지 않게)
      pause() { if (!el.paused) el.pause(); },
    };
  }

  // 영상이 뜨기 전에 먼저 보여 줄 그림
  function poster(src) {
    new THREE.TextureLoader().load(src, (tex) => {
      if (shown) return;
      back.material.map = srgb(tex); back.material.color.set(0xffffff); back.material.needsUpdate = true;
    });
  }

  // 배경을 이 영상으로 바꾼다(fade초 동안 겹치며). 아직 준비가 안 된 영상이면 그대로 둔다
  let shown = null, fading = 0, fadeTime = 0, mixing = false;
  function show(source, fade = 0.3) {
    if (!source.ready) return;
    if (mixing) {                                   // 섞던 것을 그만둠: 지금 걸린 쪽을 뒤 판에 굳힌다
      mixing = false; front.visible = false;
      if (shown && back.material.map !== shown.texture) { back.material.map = shown.texture; back.material.needsUpdate = true; }
    }
    if (source === shown) { if (fade <= 0 && front.visible) commit(); return; }   // 겹쳐 넘기던 중이면 바로 끝낸다
    if (front.visible) commit();
    front.material.map = source.texture;
    front.material.needsUpdate = true;
    if (!shown || fade <= 0) commit(); else { front.material.opacity = 0; front.visible = true; fading = 0; fadeTime = fade; }
    shown = source;
  }
  function commit() {
    back.material.map = front.material.map;
    back.material.color.set(0xffffff);
    back.material.needsUpdate = true;
    front.visible = false;
  }
  // 두 영상을 t(0 – 1)만큼 섞어서 건다: 0이면 a만, 1이면 b만. 시간이 아니라 스크롤 등을 따라 바꿀 때 매 프레임 부른다(03 → 04 초점 옮기기 · 불 켜짐)
  function mix(a, b, t) {
    if (!a.ready || !b.ready) { show(b.ready && t > 0.5 ? b : a, 0); return; }
    if (back.material.map !== a.texture) { back.material.map = a.texture; back.material.color.set(0xffffff); back.material.needsUpdate = true; }
    if (front.material.map !== b.texture) { front.material.map = b.texture; front.material.needsUpdate = true; }
    front.material.opacity = t;
    front.visible = t > 0.001;
    mixing = true;
    shown = t > 0.999 ? b : a;
  }

  // 영상 속 자리(영상 기준 0 – 1, 왼쪽 위가 0,0)를 화면 자리(px)로
  const light = new THREE.Vector2(0.5, 0.5), fit = new THREE.Vector2(1, 1);
  function toScreen(x, y) {
    return { x: (0.5 + (x - 0.5) * fit.x) * window.innerWidth, y: (0.5 + (y - 0.5) * fit.y) * window.innerHeight };
  }
  // 영상 속 불빛(우리 방 창) 자리
  function setLight(x, y) {
    light.set(x, y);
    fx.uniforms.uLight.value.set(0.5 + (x - 0.5) * fit.x, 0.5 - (y - 0.5) * fit.y);
  }

  // 실시간 3D 겹을 건다. 돌려받은 것의 on을 켜면 배경 위에 그려진다. 겹마다 따로, 건 순서대로 그린다(02 물체 → 03 CRT → 04 카세트).
  // 보통은 한 번에 한 겹만 켜고, 장면이 넘어가는 동안만 두 겹(CRT가 녹아 사라지는 동안 카세트가 떠오름)이 같이 보인다
  const overCameras = [];
  function layer(scene3d, camera3d) {
    overCameras.push(camera3d);
    camera3d.aspect = camera.aspect; camera3d.updateProjectionMatrix();
    const pass = new RenderPass(scene3d, camera3d);
    pass.clear = false; pass.clearDepth = true; pass.enabled = false;
    composer.insertPass(pass, composer.passes.indexOf(rays));
    return {
      get on() { return pass.enabled; },
      set on(v) { pass.enabled = !!v; },
    };
  }

  // 영상 바로 위에 덮는 그림 한 장(04 카세트 뺀 책상 조각). scale: 영상보다 넘치게 그린 배율 · x: 좌우로 민 정도(영상 폭 기준) · on: 보이기
  // 뒤 영상 판과 앞 영상 판 사이에 그려서, 다음 영상이 서서히 덮을 때(show · mix) 그림도 같이 덮인다. order가 큰 그림이 위
  const images = [];
  function image(src, scale = 1, order = 0.5) {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false });
    const mesh = new THREE.Mesh(plane, mat);
    mesh.renderOrder = order; mesh.visible = false;
    world.add(mesh);
    const it = { x: 0, on: false, mesh, scale, ready: false };
    new THREE.TextureLoader().load(src, (tex) => { mat.map = srgb(tex); mat.needsUpdate = true; it.ready = true; });
    images.push(it);
    resize();
    return it;
  }

  // 영상 판 자리에 장면이 만든 재질로 한 장을 더 덮는다(08 끝 화면: 켜진 도시 · 꺼진 도시 영상을 건물마다 따로 섞는 판). 영상 판보다 위, 구름 판보다 뒤. on을 켜면 보인다
  const plates = [];
  function plate(material, order = 1.5) {
    material.transparent = true; material.depthTest = false; material.depthWrite = false;   // 앞 영상 판 · 구름 판과 같은 차례(renderOrder)로 그려지게
    const mesh = new THREE.Mesh(plane, material);
    mesh.renderOrder = order; mesh.visible = false;
    world.add(mesh);
    plates.push(mesh);
    resize();
    return { get on() { return mesh.visible; }, set on(v) { mesh.visible = !!v; } };
  }

  // 영상 판이 화면을 꽉 채우게 깐다(object-fit: cover)
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const c of overCameras) { c.aspect = camera.aspect; c.updateProjectionMatrix(); }
    const viewH = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(FOV / 2)), viewW = viewH * camera.aspect;
    const planeH = Math.max(viewH, viewW / VIDEO_ASPECT), planeW = planeH * VIDEO_ASPECT;
    for (const m of [back, front, ...clouds, ...plates]) m.scale.set(planeW, planeH, 1);
    for (const it of images) it.mesh.scale.set(planeW * it.scale, planeH * it.scale, 1);
    fit.set(planeW / viewW, planeH / viewH);
    fx.uniforms.uAspect.value = camera.aspect;
    maskMat.uniforms.uAspect.value = camera.aspect;
    renderer.getDrawingBufferSize(shared.uRes.value);
    setLight(light.x, light.y);
  }
  window.addEventListener('resize', resize);
  resize();

  // 충격파 고리 하나를 퍼뜨린다(07). x, y: 가운데(화면 px) · amp: 세기(화면이 밀리는 정도) · far: 퍼지는 거리(화면 높이 기준) · seconds: 걸리는 시간
  function shock(x, y, amp = 0.03, far = 1.4, seconds = 1.3) {
    if (shocks.length >= 2) shocks.shift();
    shocks.push({ x: x / window.innerWidth, y: 1 - y / window.innerHeight, amp, far, time: seconds, t: 0 });
  }
  // 글리치를 잠깐 건다(07). power: 세기 0 – 1(0.6을 넘으면 띠가 뒤집힌다) · seconds: 길이
  function glitch(power, seconds) {
    if (power < glitchPower && glitchLeft > 0) return;
    glitchPower = power; glitchFor = glitchLeft = seconds;
  }

  let zoom = 1;
  function update(dt, time) {
    zoom += (stage.zoom - zoom) * (1 - Math.pow(1 - FOLLOW, dt * 60));
    world.scale.setScalar(zoom);
    world.visible = !stage.blank;

    if (front.visible && !mixing) {
      fading += dt / fadeTime;
      front.material.opacity = Math.min(fading, 1);
      if (fading >= 1) commit();
    }

    // 마우스 둘레는 1초쯤에 걸쳐 흩어지고, 떠난 자리는 4초쯤에 걸쳐 다시 찬다
    const u = maskMat.uniforms;
    u.uPrev.value = maskA.texture;
    u.uMouse.value.set(stage.pointer.x / window.innerWidth, 1 - stage.pointer.y / window.innerHeight);
    u.uOn.value = stage.clear;
    u.uUp.value = 1 - Math.exp(-dt * 2.2);
    u.uDown.value = 1 - Math.exp(-dt * 0.6);
    renderer.setRenderTarget(maskB);
    renderer.render(maskScene, camera);
    renderer.setRenderTarget(null);
    [maskA, maskB] = [maskB, maskA];
    shared.uMask.value = maskA.texture;

    clouds.forEach((c, i) => {
      const cu = c.material.uniforms, set = stage.clouds[i];
      cu.uTime.value = time;
      cu.uZoom.value = set.zoom;
      cu.uFade.value = set.fade;
      c.visible = set.fade > 0.001;
    });
    for (const it of images) { it.mesh.visible = it.on && it.ready; it.mesh.position.x = it.x * back.scale.x; }
    blurs.forEach((b, i) => {
      b.enabled = stage.blur > 0.01;
      const px = stage.blur * (i < 2 ? 1.1 : 2.6) * renderer.getPixelRatio() * window.innerHeight / 1080;   // 화면 크기가 달라도 같은 만큼 흐리게
      b.uniforms.uDir.value.set(i % 2 ? 0 : px / (window.innerWidth * renderer.getPixelRatio()), i % 2 ? px / (window.innerHeight * renderer.getPixelRatio()) : 0);
    });
    fx.uniforms.uVignette.value = 0.55 + 0.25 * stage.shade;
    fx.uniforms.uGrain.value = 0.06 + 0.07 * stage.noise;
    // 빛줄기
    const beam = stage.beam;
    rays.enabled = beam.power > 0.004;
    if (rays.enabled) {
      const w = window.innerWidth, h = window.innerHeight, su = rays.source.material.uniforms;
      rays.light.value.set(beam.x / w, 1 - beam.y / h);
      su.uAspect.value = camera.aspect; su.uReach.value = beam.reach; su.uCore.value = beam.core;
      rays.join.material.uniforms.uPower.value = beam.power;
      rays.points.value.forEach((v, i) => { const pt = beam.points[i]; if (pt) v.set(pt[0] / w, 1 - pt[1] / h, pt[2], pt[3]); else v.set(0, 0, 0, 0); });
    }
    // 충격파 고리 · 글리치
    for (let i = shocks.length - 1; i >= 0; i--) { shocks[i].t += dt / shocks[i].time; if (shocks[i].t >= 1) shocks.splice(i, 1); }
    glitchLeft = Math.max(glitchLeft - dt, 0);
    const jolt = glitchLeft > 0 ? glitchPower * Math.min(glitchLeft / (glitchFor * 0.35), 1) : 0;
    if (glitchLeft <= 0) glitchPower = 0;
    warp.enabled = shocks.length > 0 || jolt > 0;
    if (warp.enabled) {
      const wu = warp.uniforms;
      wu.uAspect.value = camera.aspect;
      wu.uShock.value.forEach((v, i) => { const s = shocks[i]; if (s) { const e = 1 - Math.pow(1 - s.t, 2); v.set(s.x, s.y, e * s.far, s.amp * (1 - s.t) * (1 - s.t)); } else v.set(0, 0, 0, 0); });
      wu.uGlitch.value = jolt;
      if (jolt > 0 && --glitchTick <= 0) {                             // 서너 프레임마다 조각 모양을 바꾼다
        glitchTick = 3;
        wu.uSeed.value = Math.random(); wu.uAngle.value = (Math.random() * 2 - 1) * Math.PI;
        wu.uSeedX.value = Math.random() * 2 - 1; wu.uSeedY.value = Math.random() * 2 - 1;
        wu.uDistX.value = Math.random(); wu.uDistY.value = Math.random();
      }
    }
    bloom.strength = BLOOM * stage.glow;
    bloom.enabled = stage.glow > 0.01;
    fx.uniforms.uTime.value = time;
    fx.uniforms.uDim.value = stage.dim;
    fx.uniforms.uBlack.value = stage.black;
    composer.render(dt);
    for (const tick of ticks) tick();
  }

  return stage;
}
