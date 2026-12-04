// 07 → 08 넘어가기 (84.5 – 92%) · 하늘로 올라 처음 자리로 · 실시간 3D 없음(전환 영상 V78 · 150장 · 5초)
// 도시 불이 다 켜지면(07 CITY POWER 100%) 잠깐 뒤 스크롤 없이 알아서 간다:
// → 84.5 – 84.7% 둘러보던 고개가 정면으로 돌아오고 07의 글 · 게이지가 사라진다(js/scene07.js)
// → 84.7 – 84.9% 07의 도시 영상 판 · 땅 위로 V78 첫 장이 녹아든다(첫 장 = 07의 켜진 도시를 같은 자리에서 본 그림). 불 켜진 실시간 아파트는 그 앞에 그대로 남는다
// → 84.9 – 92% 전환 영상 V78(5초 제 속도): 고개를 들어 올라가는 폭죽을 보고 → 네온 폭죽 사이를 지나 크게 오르며 → 내려다본다. 끝 장 = 00 시작 화면과 같은 자리(330 m 위, 바로 아래)
//   영상 속 아파트는 불이 꺼져 있어서, 아파트가 화면 아래로 빠져나갈 때까지(처음 1초쯤)는 07에서 켠 실시간 아파트를 영상과 같은 카메라로 그 위에 얹는다(와이어프레임: 처음 몇 초는 아파트 3D)
// 스크롤: 스크롤 자리 = 영상 자리다. 사람이 스크롤하면 알아서 가던 것을 멈추고 그 자리의 장면을 보여 주며(위로 스크롤하면 거꾸로 돌아가 07의 켜진 도시로 돌아온다),
// 1초 동안 손을 떼면 다시 알아서 간다. 07 멈춤 자리(84.5%)까지 되돌아가 서면 다시 끌고 가지 않는다(도시를 껐다 다시 켜면 또 간다).
// 코드로 얹는 것: 효과음(오르는 바람 · 폭죽이 올라가는 소리 · 터지는 소리. 드론 소리는 없다 · js/audio.js). 카메라 · 폭죽 시간과 자리는 재료 assets/data/DT_V78.json 그대로
// 92% 뒤는 08 끝 화면(js/scene08.js): 끝 장 = V08의 29번 장이라, 거기서 켜진 도시 반복 영상이 그대로 이어진다.
import * as THREE from 'three';
import { cue } from './audio.js';

export const LEAVE = [0.845, 0.847];   // 07을 떠나는 구간: 고개가 정면으로 · 글과 게이지가 사라짐(js/scene07.js가 읽는다)
const MELT = [0.847, 0.849];       // 07 화면 위로 V78 첫 장이 녹아드는 구간
const RISE = [0.849, 0.92];        // V78(150장)
const LOAD_AT = 0.76;              // 06 → 07이 시작되면(76%) 전환 영상을 읽기 시작
const STOP = 0.845;                // 07 멈춤 자리: 도시가 다 켜지면 여기서 떠난다
const HOLD = 2.6;                  // 도시가 다 켜진 뒤 떠나기까지(초): 다 켜지는 순간의 빛줄기 · 충격파가 가라앉을 때까지
const LEAD = 0.8;                  // 84.5 → 84.9% 가는 시간(초)
const FLY = 5;                     // 전환 영상 길이(초)
const FRAMES = 150;
const WAIT = 1;                    // 사람이 스크롤을 멈춘 뒤 다시 알아서 가기까지(초)
const WIND_AT = 26;                // 크게 오르기 시작하는 장: 바람 소리
const APT_END = 40;                // 이 장부터는 실시간 아파트를 끈다(고개를 들어 아파트가 화면 아래로 다 빠져나간 뒤)
const FAR = 240;                   // 녹아드는 판을 카메라에서 이만큼 뒤에 둔다(m): 아파트보다 뒤, 07의 도시 영상 판(250 m)보다 앞
const FOV = 45, VIDEO_ASPECT = 16 / 9;

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const rad = THREE.MathUtils.degToRad;

// room: 03 – 07과 주고받는 것(js/scene03.js). 넣는 것: room.up(배경을 이 장면이 이어받음 → 07은 쉬고, 06 → 07은 아파트만 남긴다) · room.lift(그때 아파트를 비출 카메라 = 지금 걸린 영상 장의 카메라)
// out: 06 → 07(js/scene67.js)이 건 아파트 3D(eye = 카메라) · city: 07(js/scene07.js). lit = 도시가 다 켜진 뒤 흐른 시간(초 · 아직이면 음수)
export function createScene78(stage, scroll, room, out, city) {
  let begin = null;
  const go = new Promise((ok) => { begin = ok; });
  const v78 = stage.video('assets/video/V78.mp4', { lazy: true });                   // 스크롤로 돌림
  let bursts = [], track = null;                                                     // 폭죽: 쏘아 올리는 장 · 터지는 장 · 터지는 화면 자리 · 크기 / 장마다 카메라(아파트 좌표)
  go.then(() => fetch('assets/data/DT_V78.json')).then((r) => r.json()).then((d) => {
    bursts = d.bursts;
    track = d.track.map((f) => ({ p: new THREE.Vector3(...f.p), q: new THREE.Quaternion(...f.q) }));
  });
  room.lift = () => (track && v78.at < APT_END ? track[v78.at] : null);

  // V78 첫 장을 화면 가득 얹은 판(07의 카메라에 붙임 · 아파트 뒤): 07의 도시 영상 판과 땅이 전환 영상으로 바뀌는 순간이 티 나지 않게 녹여 넣는다
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: v78.texture, transparent: true, opacity: 0, depthWrite: false }));
  veil.renderOrder = 4; veil.visible = false;                                        // 땅 그림(−8)보다 뒤에, 창 불빛 번짐(5)보다 먼저 그린다
  { const hh = Math.tan(rad(FOV / 2)) * FAR; veil.scale.set(hh * VIDEO_ASPECT, hh, 1); veil.position.z = -FAR; }
  out.eye.add(veil);

  let auto = false, pos = 0, passed = false, last = -1;        // 알아서 가는 중 · 그 자리(진행) · 이번에 켠 뒤 떠난 적이 있음 · 직전 장(효과음)

  function update(p, dt) {
    if (begin && p >= LOAD_AT) { begin(); begin = null; v78.load(); }
    const lit = city.lit, target = scroll.target;                                    // target: 지금 스크롤 자리(따라가는 중인 p가 아니라 실제 자리)

    // ── 스크롤 없이 알아서 가기 ──
    if (lit < 0) passed = false; else if (target >= MELT[1]) passed = true;
    const leaving = lit >= HOLD && !passed && Math.abs(target - STOP) < 0.0008;      // 도시가 막 다 켜짐: 한 번만 끌고 간다
    const inside = lit >= 0 && target > STOP + 0.0008 && target < RISE[1] - 5e-5;   // 끝 자리 판정은 js/scene08.js와 같은 값(정수 px 스크롤에서 1px 못 미쳐도 08이 이어받게)
    if (scroll.quiet < WAIT || !v78.ready) auto = false;                             // 사람이 스크롤하는 중(또는 영상이 아직 안 읽힘)
    else if (!auto && (leaving || inside)) { auto = true; pos = target; }
    if (auto) {
      pos = Math.min(pos + (pos < RISE[0] ? (RISE[0] - STOP) / LEAD : (RISE[1] - RISE[0]) / FLY) * dt, RISE[1]);
      scroll.drive(pos);
      if (pos >= RISE[1]) auto = false;
    }

    // ── 배경 ──
    if (lit < 0 || p < STOP - 0.01) {                                                // 아직 07(또는 그 앞)
      veil.visible = false;
      room.up = false;
      last = -1;
      return;
    }
    const f = clamp((p - RISE[0]) / (RISE[1] - RISE[0])) * (FRAMES - 1);             // 전환 영상의 장(스크롤 자리 그대로)
    v78.frame(f);
    const melt = v78.ready && track ? smooth(MELT[0], MELT[1], p) : 0;
    veil.material.opacity = melt;
    veil.visible = melt > 0.001 && !(room.up && melt >= 1);                          // 배경이 영상으로 바뀐 뒤에는 필요 없다
    room.up = melt >= 1;                                                             // 다 덮인 뒤에 배경을 영상으로 바꾼다(다음 프레임부터 07의 도시 판 · 땅은 꺼지고 아파트만 남는다)
    if (room.up) stage.show(v78, 0);

    // ── 효과음: 영상의 장면을 앞으로 지날 때 ──
    const now = p >= RISE[0] ? f : -1;
    if (last >= 0 && now > last && now - last < 30) {
      if (last < WIND_AT && now >= WIND_AT) cue('skyRise');
      for (const b of bursts) {
        const side = (b.xy[0] * 2 - 1) * 0.7, size = b.radius / 40;                  // 화면 왼쪽 · 오른쪽 · 큰 폭죽일수록 크게
        if (last < b.launch && now >= b.launch) cue('fireUp', side, size);
        if (last < b.frame && now >= b.frame) cue('fireBurst', side, size);
      }
    }
    last = now;
  }

  // top: 전환 영상의 끝 장(= 00 자리)이 화면에 걸려 있다(08 끝 화면 · js/scene08.js가 여기서 이어받는다)
  return { update, get top() { return v78.at >= FRAMES - 1; } };
}
