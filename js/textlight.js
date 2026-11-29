// 글자 빛: 글자는 두 겹(.lit 안의 .off 꺼진 겹 · .on 켜진 겹). 켜진 겹은 빛이 닿은 곳만 보인다.
// 빛은 셋: 마우스 빛 · 3초 가만히 있으면 훑고 지나가는 빛 · 장면 빛(영상 속 우리 방 창 불빛).
// 00: 로고는 선만 보이고, 마우스를 대면 그 둘레만 채워진다. 창 불빛이 떨릴 때 로고 선도 같이 떨린다.
const RADIUS = 0.16;                          // 빛 반경: 화면 높이의 16%
const IDLE = 3;                               // 3초 가만히 있으면 빛이 글자를 한 번 훑고 지나감
const SWEEP = 1.8;                            // 훑는 데 걸리는 시간(초)
const DIPS = [1, 0.3, 1, 0.1, 0.65, 1];       // 창 불빛 떨림 한 번의 밝기 흐름(칸마다 0.07초)

export function createTextLight() {
  const els = [...document.querySelectorAll('.lit')];
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0, seen: false };
  const scene = { x: 0, y: 0, r: 0 };          // 장면 빛: 화면 자리(px)와 반경(px). 장면이 넣는다
  const hand = { x: 0, y: 0, on: false, big: false };   // 손 빛: 손이 잡히면 마우스 빛이 손을 따라간다. big이면(손바닥을 폄) 반경 1.5배
  const light = { update, scene, hand, steady: false };   // steady: 떨림 없는 장면(02)에서 켠다
  let grow = 1, held = false;
  let idle = 0, sweep = -1, swept = false;
  let flickAt = 4 + Math.random() * 4;        // 다음 떨림이 시작되는 때

  window.addEventListener('pointermove', (e) => {
    mouse.tx = e.clientX; mouse.ty = e.clientY; mouse.want = 1;
    if (!mouse.seen) { mouse.x = mouse.tx; mouse.y = mouse.ty; mouse.seen = true; }
    idle = 0; swept = false;
  });
  document.documentElement.addEventListener('pointerleave', () => { mouse.want = 0; });

  // 1 = 평소, 낮을수록 어두움. 5 – 11초마다 짧게 두세 번 깜빡인다
  function flicker(now) {
    if (still || light.steady) return 1;
    const i = Math.floor((now - flickAt) / 0.07);
    if (i < 0) return 1;
    if (i >= DIPS.length) { flickAt = now + 5 + Math.random() * 6; return 1; }
    return DIPS[i];
  }

  // 매 프레임 불러 빛 자리를 글자에 넣는다. 지금 창 불빛 밝기(0 – 1)를 돌려준다
  function update(dt, now) {
    const follow = (f) => 1 - Math.pow(1 - f, dt * 60);
    if (hand.on) { mouse.tx = hand.x; mouse.ty = hand.y; mouse.want = 1; mouse.seen = true; idle = 0; }
    else if (held) mouse.want = 0;                                    // 손을 놓치면 손 빛도 꺼진다(마우스를 움직이면 다시 켜짐)
    held = hand.on;
    grow += ((hand.on && hand.big ? 1.5 : 1) - grow) * follow(0.1);
    mouse.x += (mouse.tx - mouse.x) * follow(0.3);
    mouse.y += (mouse.ty - mouse.y) * follow(0.3);
    mouse.on += (mouse.want - mouse.on) * follow(0.08);

    idle += dt;
    if (idle > IDLE && !swept) { sweep = 0; swept = true; }
    if (sweep >= 0) { sweep += dt / SWEEP; if (sweep > 1) sweep = -1; }

    const flick = flicker(now), r = RADIUS * window.innerHeight;
    for (const el of els) {
      const box = el.getBoundingClientRect(), s = el.style;
      s.setProperty('--x1', `${mouse.x - box.left}px`);
      s.setProperty('--y1', `${mouse.y - box.top}px`);
      s.setProperty('--r1', `${r * grow * mouse.on * (0.7 + 0.3 * flick)}px`);          // 떨릴 때 빛 반경도 잠깐 줄어듦
      s.setProperty('--x2', `${-r + (box.width + 2 * r) * Math.max(sweep, 0)}px`);
      s.setProperty('--y2', `${box.height / 2}px`);
      s.setProperty('--r2', `${sweep >= 0 ? r : 0}px`);
      s.setProperty('--x3', `${scene.x - box.left}px`);
      s.setProperty('--y3', `${scene.y - box.top}px`);
      s.setProperty('--r3', `${scene.r * (0.7 + 0.3 * flick)}px`);                // 창이 깜빡이면 글자도 같이
      s.setProperty('--flick', 0.5 + 0.5 * flick);
    }
    return flick;
  }

  return light;
}
