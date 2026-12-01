// 손동작 화면 표시(디자인 시스템 UI · THIN LINE): 손 표시 · 손바닥 훑는 선 · 원 그리기 길 · 퍼지는 고리 · 안내 손 · 거울 창.
// 화면 전체를 덮는 2D 판에 매 프레임 그린다. 색은 종이색과 빨강(손)뿐, 선은 1px.
import { PALM_PATH, PALM_H, PALM_DOT } from './palm.js';

const PAPER = '242, 239, 233', RED = '#e8392e', INK = '14, 14, 16';
const PALM = new Path2D(PALM_PATH);
// 손 뼈대: 관절 21개를 잇는 선(손목 0 · 엄지 1 – 4 · 검지 5 – 8 · 중지 9 – 12 · 약지 13 – 16 · 새끼 17 – 20)
// 안내 손 · 검지(공통 IH_검지.svg). 손 외곽선과 손끝 자리(data-tip)를 그림 파일에서 읽는다
const POINT = { path: null, h: 259.2, tip: [28.8, 23.5] };
// 안내 손 그림 다섯(공통 IH_*.svg): 검지 · 손바닥 · 손등 · 옆 · 편 손. tip = 빨간 점 자리(검지는 손끝, 나머지는 손바닥 가운데)
const HANDS = { point: POINT, palm: { path: null, h: 275.5, tip: [115.4, 155.2] }, back: { path: null, h: 275.5, tip: [98.1, 155.2] }, side: { path: null, h: 275.5, tip: [97, 155.2] }, open: { path: null, h: 275.5, tip: [132.8, 155.2] } };
for (const [name, it] of Object.entries(HANDS)) {
  fetch(`assets/img/IH_${name}.svg`).then((r) => r.text()).then((svg) => {
    const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    it.h = Number(root.getAttribute('height'));
    it.tip = root.getAttribute('data-tip').split(' ').map(Number);
    it.path = new Path2D(root.querySelector('#hand path').getAttribute('d'));
  }).catch(() => {});
}
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

export function createHud() {
  const canvas = document.querySelector('#hud'), g = canvas.getContext('2d');
  const mirror = document.querySelector('#mirror'), mcan = mirror.querySelector('canvas'), mg = mcan.getContext('2d');
  let w = 0, h = 0, u = 1, dirty = false, drew = false;
  const rings = [], trail = [], sparks = [];
  let mirrorAt = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio, 2);
    w = window.innerWidth; h = window.innerHeight; u = Math.min(w / 1920, h / 1080);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    mcan.width = Math.round(256 * u * dpr); mcan.height = Math.round(160 * u * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  const line = (color, width, dash) => { g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []); };

  // 매 프레임 맨 먼저: 지우고, 남아 있는 것(손이 지나간 빛 자국 · 퍼지는 고리)을 그린다
  function begin(dt) {
    if (dirty) { g.clearRect(0, 0, w, h); dirty = false; }
    drew = false;
    for (let i = trail.length - 1; i >= 0; i--) {                    // 빛 자국: 0.7초에 걸쳐 옅어짐
      const t = trail[i];
      t.a -= dt / 0.7;
      if (t.a <= 0) { trail.splice(i, 1); continue; }
      g.fillStyle = `rgba(${PAPER}, ${0.1 * t.a})`;
      g.beginPath(); g.arc(t.x, t.y, (10 + 16 * t.a) * u, 0, 6.283); g.fill();
      drew = true;
    }
    for (let i = rings.length - 1; i >= 0; i--) {                    // 고리: 손 자리에서 물결처럼 세 겹이 퍼짐(작은 고리는 한 겹, 짧게)
      const r = rings[i];
      r.t += dt / (r.small ? 0.55 : r.big ? 2 : 1.3);
      if (r.t >= 1) { rings.splice(i, 1); continue; }
      for (let k = 0; k < (r.small ? 1 : 3); k++) {
        const t = r.t - k * 0.14;
        if (t <= 0) continue;
        const e = 1 - Math.pow(1 - t, 3);
        line(`rgba(${r.rgb || PAPER}, ${0.7 * (1 - t) * (1 - t)})`, r.rgb ? 1.5 : 1);
        g.beginPath(); g.arc(r.x, r.y, (r.small ? 12 + e * 34 : 20 + e * (r.big ? 1400 : 520)) * u, 0, 6.283); g.stroke();
      }
      drew = true;
    }
    for (let i = sparks.length - 1; i >= 0; i--) {                   // 불꽃(07): 불이 켜진 자리에서 작은 십자 · 점이 튀어 나갔다 사그라짐
      const s = sparks[i];
      s.t += dt / s.life;
      if (s.t >= 1) { sparks.splice(i, 1); continue; }
      const slow = Math.pow(0.04, dt);
      s.x += s.vx * dt * u; s.y += s.vy * dt * u; s.vx *= slow; s.vy *= slow;
      const a = Math.min(s.t / 0.08, 1) * (1 - s.t) * (1 - s.t), x = Math.round(s.x) + 0.5, y = Math.round(s.y) + 0.5, arm = s.size * u;
      if (s.cross) {
        line(`rgba(${s.rgb}, ${a})`, 1);
        g.beginPath(); g.moveTo(x - arm, y); g.lineTo(x + arm, y); g.moveTo(x, y - arm); g.lineTo(x, y + arm); g.stroke();
      } else { g.fillStyle = `rgba(${s.rgb}, ${a})`; g.fillRect(x - arm / 2, y - arm / 2, arm, arm); }
      drew = true;
    }
  }
  function end() { if (drew) dirty = true; }

  // 손 표시: 빨간 점 10px + 1px 고리. 손을 놓치면 점선 고리만
  function marker(x, y, lost = false) {
    line(`rgba(${PAPER}, ${lost ? 0.3 : 0.5})`, 1, lost ? [3 * u, 4 * u] : null);
    g.beginPath(); g.arc(x, y, 20 * u, 0, 6.283); g.stroke();
    g.setLineDash([]);
    if (!lost) {
      g.fillStyle = RED;
      g.beginPath(); g.arc(x, y, 5 * u, 0, 6.283); g.fill();
      const last = trail[trail.length - 1];
      if (!last || Math.hypot(last.x - x, last.y - y) > 14 * u) trail.push({ x, y, a: 1 });
    }
    drew = true;
  }

  // 손바닥 비추기: 손 뼈대 둘레 1px 틀 안을 빨간 선 한 줄이 위에서 아래로 훑는다. 옆에 작은 숫자(0 – 100)
  function scan(points, progress) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of points) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const px = (x1 - x0) * 0.22 + 14 * u, py = (y1 - y0) * 0.16 + 14 * u;
    x0 -= px; x1 += px; y0 -= py; y1 += py;
    line(`rgba(${PAPER}, 0.7)`, 1);
    g.beginPath();
    for (const [a, b] of BONES) { g.moveTo(points[a][0], points[a][1]); g.lineTo(points[b][0], points[b][1]); }
    g.stroke();
    g.fillStyle = `rgba(${PAPER}, 0.7)`;
    for (const [x, y] of points) { g.beginPath(); g.arc(x, y, 2 * u, 0, 6.283); g.fill(); }
    line(`rgba(${PAPER}, 0.3)`, 1);
    g.strokeRect(Math.round(x0) + 0.5, Math.round(y0) + 0.5, Math.round(x1 - x0), Math.round(y1 - y0));
    const y = Math.round(y0 + (y1 - y0) * progress) + 0.5;
    line(RED, 1);
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
    g.fillStyle = RED;
    g.font = `${11 * u}px "Martian Mono", monospace`;
    g.textBaseline = 'middle';
    g.fillText(String(Math.round(progress * 100)).padStart(2, '0'), x1 + 10 * u, y);
    drew = true;
  }

  // 켜지는 순간 손 자리에서 고리가 퍼진다
  // rgb: 물결 색('r, g, b'). 없으면 종이색(06 게임을 고르면 그 게임 색)
  // big: 화면을 다 덮는 큰 물결(07 · 도시가 다 켜질 때)
  function ripple(x, y, rgb, big = false) { rings.push({ x, y, t: 0, rgb, big }); }
  // 불꽃 한 줌(07 · 건물에 불이 켜지는 자리). rgb: 색 'r, g, b'
  function spark(x, y, rgb) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.283, v = 140 + Math.random() * 620;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, life: 0.5 + Math.random() * 0.5, rgb, cross: i % 3 === 0, size: i % 3 === 0 ? 5 + Math.random() * 4 : 2 + Math.random() * 2.5 });
    }
  }
  // 쓸기 선(07): 손이 지나간 길을 가는 선으로(피그마 시안: 머리는 자홍, 꼬리는 청록). 오래된 쪽부터 옅어진다. points: [x, y, 찍은 때(초)] · now: 지금(초)
  function sweep(points, now) {
    if (points.length < 2) return;
    g.setLineDash([]); g.lineCap = 'round';
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1], q = points[i], a = 1 - (now - q[2]) / 0.6;
      if (a <= 0 || Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.4 * w) continue;
      g.strokeStyle = `rgb(${Math.round(25 + 230 * a)}, ${Math.round(211 - 132 * a)}, ${Math.round(197 + 19 * a)})`; g.globalAlpha = Math.min(a * 1.6, 1); g.lineWidth = (1 + 2 * a) * u;
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    }
    g.globalAlpha = 1; g.lineCap = 'butt';
    drew = true;
  }
  // 작은 고리 하나(04 · 1/4 바퀴 감을 때마다)
  function ping(x, y) { rings.push({ x, y, t: 0, small: true }); }

  // 원 그리기(04): 1px 점선 길 위로 감은 만큼 빨간 호가 차고, 아래에 작은 숫자. 두 바퀴째는 옅게 남은 첫 바퀴 위로 다시 찬다.
  // x, y: 원 가운데 · r: 반지름 · from: 그리기 시작한 각도 · turn: 지금까지 돈 각도(+ 시계 방향) · amount: 감은 정도 0 – 1 · show: 나타난 정도 0 – 1
  function circle(x, y, r, from, turn, amount, show) {
    if (show <= 0) return;
    g.globalAlpha = show;
    line(`rgba(${PAPER}, 0.35)`, 1, [2 * u, 6 * u]);
    g.beginPath(); g.arc(x, y, r, 0, 6.283); g.stroke();
    if (Math.abs(turn) > 0.002) {
      // 한 바퀴를 넘기면: 다 돈 바퀴는 옅은 빨간 고리로 남고, 지금 도는 바퀴의 호가 그 위에 다시 찬다(다 감기면 진한 고리)
      const laps = Math.floor(Math.abs(turn) / 6.2832 + 0.0005), rest = turn - Math.sign(turn) * laps * 6.2832;
      if (laps > 0) {
        g.globalAlpha = show * (amount >= 1 ? 1 : 0.4);
        line(RED, 2);
        g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.stroke();
        g.globalAlpha = show;
      }
      if (Math.abs(rest) > 0.002 && amount < 1) {
        line(RED, 2);
        g.beginPath(); g.arc(x, y, r, from, from + rest, rest < 0); g.stroke();
      }
    }
    g.fillStyle = `rgba(${PAPER}, 0.9)`;
    g.font = `${13 * u}px "Martian Mono", monospace`;
    g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText(`${Math.round(amount * 100)}%`, x, y + r + 18 * u);
    g.textAlign = 'left';
    g.globalAlpha = 1;
    drew = true;
  }

  // 안내 손(홀로그램 손) · 03 손바닥 비추기: 손바닥이 물체 앞에서 커지며 다가간다(2초마다). 잔상 둘(25% · 50%)이 뒤따른다.
  // x, y: 손바닥 가운데 자리 · size: 다 커졌을 때 손 높이(px) · t: 시범 0 – 1 · show: 나타난 정도 0 – 1
  // shrink: 내 손이 잡혀 빨간 점으로 줄어든 정도 0 – 1(to 자리로 가며)
  function guide(x, y, size, t, show, shrink = 0, to = null) {
    if (show <= 0) return;
    const grow = (k) => 0.62 + 0.38 * (k * k * (3 - 2 * k)), fade = Math.min(t / 0.12, 1) * Math.min((1 - t) / 0.2, 1);
    const cx = to ? x + (to[0] - x) * shrink : x, cy = to ? y + (to[1] - y) * shrink : y;
    for (const [lag, alpha] of [[0.3, 0.25], [0.15, 0.5], [0, 1]]) {
      const k = Math.max(t - lag, 0) / (1 - lag), s = size / PALM_H * grow(k) * (1 - shrink);
      if (s <= 0.001) continue;
      g.save();
      g.translate(cx, cy); g.scale(s, s); g.translate(-PALM_DOT[0], -PALM_DOT[1]);
      g.globalAlpha = alpha * show * fade;
      g.setLineDash([]);
      g.lineWidth = 3.4 / s * u; g.strokeStyle = `rgba(${INK}, 0.5)`; g.stroke(PALM);          // 밝은 곳에서도 보이게 아래에 먹색 테두리
      if (lag === 0) { g.fillStyle = `rgba(${PAPER}, 0.06)`; g.fill(PALM); }
      g.lineWidth = 1.5 / s * u; g.strokeStyle = `rgba(${PAPER}, 0.9)`; g.stroke(PALM);
      g.restore();
    }
    g.globalAlpha = show;
    line(RED, 1);
    g.beginPath(); g.arc(cx, cy, 11 * u * (1 - 0.5 * shrink), 0, 6.283); g.stroke();
    g.fillStyle = RED;
    g.beginPath(); g.arc(cx, cy, 5 * u, 0, 6.283); g.fill();
    g.globalAlpha = 1;
    drew = true;
  }

  // 안내 손 · 04 원 그리기: 검지만 편 손이 물체 둘레를 시계 방향으로 돈다(2초에 한 바퀴). 잔상 둘(25% · 50%)이 뒤따르고, 지나간 자리에 점선 원이 남는다.
  // x, y: 원 가운데 · r: 반지름 · size: 손 높이(px) · t: 시범 0 – 1 · show: 나타난 정도 · shrink: 내 손이 잡혀 빨간 점으로 줄어든 정도(to 자리로 가며)
  function guideCircle(x, y, r, size, t, show, shrink = 0, to = null) {
    if (show <= 0 || !POINT.path) return;
    const fade = Math.min(t / 0.1, 1) * Math.min((1 - t) / 0.15, 1), top = -Math.PI / 2;
    const at = (k) => {
      const a = top + k * 6.283, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      return to ? [px + (to[0] - px) * shrink, py + (to[1] - py) * shrink] : [px, py];
    };
    g.globalAlpha = show * fade * (1 - shrink);
    line(`rgba(${PAPER}, 0.8)`, 1, [4 * u, 4 * u]);
    g.beginPath(); g.arc(x, y, r, top, top + t * 6.283); g.stroke();
    g.setLineDash([]);
    for (const [lag, alpha] of [[0.14, 0.25], [0.07, 0.5], [0, 1]]) {
      const s = size / POINT.h * (1 - shrink);
      if (t < lag || s <= 0.001) continue;
      const [tx, ty] = at(t - lag);
      g.save();
      g.translate(tx, ty); g.scale(s, s); g.translate(-POINT.tip[0], -POINT.tip[1]);
      g.globalAlpha = alpha * show * fade;
      g.lineWidth = 3.4 / s * u; g.strokeStyle = `rgba(${INK}, 0.5)`; g.stroke(POINT.path);     // 밝은 곳에서도 보이게 아래에 먹색 테두리
      if (lag === 0) { g.fillStyle = `rgba(${PAPER}, 0.06)`; g.fill(POINT.path); }
      g.lineWidth = 1.5 / s * u; g.strokeStyle = `rgba(${PAPER}, 0.9)`; g.stroke(POINT.path);
      g.restore();
    }
    const [cx, cy] = at(t);
    g.globalAlpha = show * (shrink > 0 ? 1 : fade);
    line(RED, 1);
    g.beginPath(); g.arc(cx, cy, 11 * u * (1 - 0.5 * shrink), 0, 6.283); g.stroke();
    g.fillStyle = RED;
    g.beginPath(); g.arc(cx, cy, 5 * u, 0, 6.283); g.fill();
    g.globalAlpha = 1;
    drew = true;
  }

  // ── 06 안내 손(홀로그램 손): 쓸어 넘기기 · 손 뒤집기 · 검지 대고 있기 ──
  // 손 그림 하나: 빨간 점 자리(x, y)에 맞춰, 높이 size로. alpha: 진하기 · wide: 가로로 눌린 정도(뒤집힐 때 1 → 0) · body: 안을 옅게 채움
  function drawHand(kind, x, y, size, alpha, wide = 1, body = true) {
    const it = HANDS[kind], s = size / it.h;
    if (!it.path || s <= 0.001 || alpha <= 0.001) return;
    const shape = new Path2D();                                        // 선 굵기가 눌리지 않게 모양만 옮겨 그린다
    shape.addPath(it.path, new DOMMatrix().translateSelf(x, y).scaleSelf(s * Math.max(wide, 0.02), s).translateSelf(-it.tip[0], -it.tip[1]));
    g.globalAlpha = alpha;
    g.setLineDash([]);
    g.lineWidth = 4.5 * u; g.strokeStyle = `rgba(${INK}, 0.6)`; g.stroke(shape);            // 밝은 곳에서도 보이게 아래에 먹색 테두리
    if (body) { g.fillStyle = `rgba(${INK}, 0.5)`; g.fill(shape); g.fillStyle = `rgba(${PAPER}, 0.08)`; g.fill(shape); }   // 그림이 복잡한 표지 위에서도 손이 읽히게 안을 먹색으로 깔고 옅게 채움
    g.lineWidth = 2 * u; g.strokeStyle = `rgba(${PAPER}, 0.95)`; g.stroke(shape);
    g.globalAlpha = 1;
  }
  // 손끝(손바닥) 빨간 점 + 1px 고리
  function drawDot(x, y, alpha, small = 0) {
    g.globalAlpha = alpha;
    line(RED, 1);
    g.beginPath(); g.arc(x, y, 11 * u * (1 - 0.5 * small), 0, 6.283); g.stroke();
    g.fillStyle = RED;
    g.beginPath(); g.arc(x, y, 5 * u, 0, 6.283); g.fill();
    g.globalAlpha = 1;
  }
  // 시범 하나의 나타났다 사라지는 흐름 + 내 손 표시로 줄어드는 자리
  const cycle = (t) => Math.min(t / 0.12, 1) * Math.min((1 - t) / 0.16, 1);
  const toMe = (x, y, shrink, to) => (to ? [x + (to[0] - x) * shrink, y + (to[1] - y) * shrink] : [x, y]);
  // 쓸어 넘기기: 손바닥이 표지 위를 오른쪽에서 왼쪽으로 지나간다. 잔상 둘(25% · 50%)이 뒤따르고, 지나갈 길은 점선과 화살표
  // box: 표지 자리 · size: 손 높이 · t: 시범 0 – 1 · show: 나타난 정도 · shrink: 내 손이 잡혀 빨간 점으로 줄어든 정도(to 자리로 가며)
  // dir: −1 오른쪽에서 왼쪽(06 표지 넘기기), +1 왼쪽에서 오른쪽(07 도시 위를 쓸기) · kind: 손 그림(palm 손바닥 · open 편 손)
  function guideSwipe(box, size, t, show, shrink = 0, to = null, dir = -1, kind = 'palm') {
    if (show <= 0 || !HANDS[kind].path) return;
    const bw = box[2] - box[0], y = box[1] + (box[3] - box[1]) * 0.56, fade = cycle(t);
    const x0 = dir < 0 ? box[2] - bw * 0.08 : box[0] + bw * 0.08, x1 = dir < 0 ? box[0] + bw * 0.08 : box[2] - bw * 0.08, end = x1 + dir * bw * 0.1;
    const at = (k) => { const e = Math.min(Math.max((k - 0.14) / 0.6, 0), 1); return x0 + (x1 - x0) * e * e * (3 - 2 * e); };
    const lineY = y + size * 0.5;
    g.globalAlpha = show * fade * (1 - shrink) * 0.8;                  // 갈 길: 손 아래 점선 + 가는 쪽 끝 화살표
    line(`rgba(${PAPER}, 0.9)`, 1, [4 * u, 5 * u]);
    g.beginPath(); g.moveTo(x0 - dir * bw * 0.1, lineY); g.lineTo(end, lineY); g.stroke();
    g.setLineDash([]);
    g.beginPath(); g.moveTo(end - dir * 9 * u, lineY - 6 * u); g.lineTo(end, lineY); g.lineTo(end - dir * 9 * u, lineY + 6 * u); g.stroke();
    g.globalAlpha = 1;
    for (const [lag, alpha] of [[0.16, 0.25], [0.08, 0.5], [0, 1]]) {
      const [x, hy] = toMe(at(t - lag), y, shrink, to);
      drawHand(kind, x, hy, size * (1 - shrink), alpha * show * fade, 1, lag === 0);
    }
    const [cx, cy] = toMe(at(t), y, shrink, to);
    drawDot(cx, cy, show * (shrink > 0 ? 1 : fade), shrink);
    drew = true;
  }
  // 손 뒤집기: 제자리에서 손바닥 → 옆 → 손등으로 돈다. 아래에 도는 방향을 보이는 점선 호
  function guideFlip(x, y, size, t, show, shrink = 0, to = null) {
    if (show <= 0 || !HANDS.palm.path) return;
    const fade = cycle(t), k = Math.min(Math.max((t - 0.2) / 0.5, 0), 1), turn = k * k * (3 - 2 * k) * Math.PI;   // 돈 각도 0 – 180°
    const wide = Math.abs(Math.cos(turn)), kind = wide < 0.3 ? 'side' : turn < Math.PI / 2 ? 'palm' : 'back';
    const [cx, cy] = toMe(x, y, shrink, to);
    drawHand(kind, cx, cy, size * (1 - shrink), show * fade, kind === 'side' ? 1 : wide);
    g.globalAlpha = show * fade * (1 - shrink) * 0.8;                  // 손목 아래 도는 방향: 납작한 점선 호 + 끝 화살표
    const ay = y + size * 0.52, rx = size * 0.3, ry = size * 0.07, a1 = Math.PI - turn;
    line(`rgba(${PAPER}, 0.9)`, 1, [4 * u, 5 * u]);
    g.beginPath(); g.ellipse(x, ay, rx, ry, 0, Math.PI, a1, true); g.stroke();
    g.setLineDash([]);
    const hx = x + Math.cos(a1) * rx, hy = ay + Math.sin(a1) * ry;
    g.fillStyle = `rgba(${PAPER}, 0.9)`;
    g.beginPath(); g.arc(hx, hy, 3 * u, 0, 6.283); g.fill();
    g.globalAlpha = 1;
    drawDot(cx, cy, show * (shrink > 0 ? 1 : fade), shrink);
    drew = true;
  }
  // 검지 대고 있기: 검지가 표지로 와서 멈추고, 손끝 둘레 고리가 한 바퀴 찬다
  function guideHold(x, y, size, t, show, shrink = 0, to = null) {
    if (show <= 0 || !POINT.path) return;
    const fade = cycle(t), k = Math.min(t / 0.28, 1), e = 1 - Math.pow(1 - k, 3), fill = Math.min(Math.max((t - 0.3) / 0.5, 0), 1);
    const [cx, cy] = toMe(x + (1 - e) * size * 0.45, y + (1 - e) * size * 0.3, shrink, to);
    drawHand('point', cx, cy, size * (1 - shrink), show * fade);
    if (shrink <= 0) {
      g.globalAlpha = show * fade;
      line(`rgba(${PAPER}, 0.5)`, 1);
      g.beginPath(); g.arc(cx, cy, 26 * u, 0, 6.283); g.stroke();
      if (fill > 0) { line(`rgba(${PAPER}, 1)`, 2); g.beginPath(); g.arc(cx, cy, 26 * u, -Math.PI / 2, -Math.PI / 2 + fill * 6.283); g.stroke(); }
      g.globalAlpha = 1;
    }
    drawDot(cx, cy, show * (shrink > 0 ? 1 : fade), shrink);
    drew = true;
  }

  // ── 06 게임 고르기 ──
  // 검지 조준 표시: 손끝에 1px 고리 + 빨간 점. 표지에 대고 있는 만큼(amount 0 – 1) 굵은 호가 차고 옆에 작은 숫자
  function aim(x, y, amount, show) {
    if (show <= 0) return;
    g.globalAlpha = show;
    line(`rgba(${PAPER}, 0.55)`, 1);
    g.beginPath(); g.arc(x, y, 30 * u, 0, 6.283); g.stroke();
    if (amount > 0.001) {
      line(`rgba(${PAPER}, 1)`, 2);
      g.beginPath(); g.arc(x, y, 30 * u, -Math.PI / 2, -Math.PI / 2 + amount * 6.283); g.stroke();
      g.fillStyle = `rgba(${PAPER}, 0.95)`;
      g.font = `${13 * u}px "Martian Mono", monospace`;
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillText(String(Math.round(amount * 100)).padStart(2, '0'), x + 34 * u, y - 24 * u);
    }
    g.fillStyle = RED;
    g.beginPath(); g.arc(x, y, 5 * u, 0, 6.283); g.fill();
    g.globalAlpha = 1;
    drew = true;
  }
  // 조준 틀: 네 귀퉁이 꺾쇠. box [왼쪽, 위, 오른쪽, 아래](px)에서 tight(0 – 1)만큼 조여 온다(0이면 바깥으로 물러나 있음)
  function corners(box, tight, show) {
    if (show <= 0) return;
    const pad = (8 + 40 * (1 - tight)) * u, arm = 22 * u, x0 = box[0] - pad, y0 = box[1] - pad, x1 = box[2] + pad, y1 = box[3] + pad;
    g.globalAlpha = show * (0.35 + 0.65 * tight);
    line(`rgba(${PAPER}, 1)`, 1);
    g.beginPath();
    for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) {
      g.moveTo(Math.round(x) + 0.5, Math.round(y + sy * arm) + 0.5); g.lineTo(Math.round(x) + 0.5, Math.round(y) + 0.5); g.lineTo(Math.round(x + sx * arm) + 0.5, Math.round(y) + 0.5);
    }
    g.stroke();
    g.globalAlpha = 1;
    drew = true;
  }
  // 반원 게이지(케이스 아래): 케이스가 돈 각도 0 – 180°. 1px 점선 반원 위로 빨간 호가 왼쪽에서 오른쪽으로 차고, 끝에 점
  function half(x, y, r, angle, show) {
    if (show <= 0) return;
    const k = Math.min(Math.max(angle / 180, 0), 1), a = Math.PI + k * Math.PI;
    g.globalAlpha = show;
    line(`rgba(${PAPER}, 0.35)`, 1, [2 * u, 5 * u]);
    g.beginPath(); g.arc(x, y, r, Math.PI, 6.283); g.stroke();
    g.setLineDash([]);
    if (k > 0.003) { line(RED, 2); g.beginPath(); g.arc(x, y, r, Math.PI, a); g.stroke(); }
    g.fillStyle = RED;
    g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 4 * u, 0, 6.283); g.fill();
    g.fillStyle = `rgba(${PAPER}, 0.9)`;
    g.font = `${12 * u}px "Martian Mono", monospace`;
    g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText(`${Math.round(k * 180)}°`, x, y + 10 * u);
    g.textAlign = 'left';
    g.globalAlpha = 1;
    drew = true;
  }
  // 표지를 넘길 때 화면을 가로지르는 빛줄 + 글리치 조각. t: 0 – 1 · dir: +1 왼쪽에서 오른쪽, −1 반대 · seed: 넘길 때마다 다른 수
  function streak(t, dir, seed) {
    if (t <= 0 || t >= 1) return;
    const e = 1 - Math.pow(1 - t, 2), x = (dir > 0 ? e : 1 - e) * (w + 400 * u) - 200 * u, a = Math.sin(Math.PI * t);
    const beam = g.createLinearGradient(x - 110 * u, 0, x + 110 * u, 0);
    beam.addColorStop(0, `rgba(${PAPER}, 0)`); beam.addColorStop(0.5, `rgba(${PAPER}, ${0.16 * a})`); beam.addColorStop(1, `rgba(${PAPER}, 0)`);
    g.save();
    g.transform(1, 0, -0.22, 1, 0.22 * h / 2, 0);                      // 조금 기울어진 빛줄
    g.fillStyle = beam; g.fillRect(x - 110 * u, 0, 220 * u, h);
    g.fillStyle = `rgba(${PAPER}, ${0.75 * a})`; g.fillRect(Math.round(x), 0, 1, h);
    g.restore();
    let n = seed * 9301 + 49297;
    const rnd = () => (n = (n * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 7; i++) {                                      // 빛줄 둘레에 잠깐 어긋나는 가는 조각들
      const gy = rnd() * h, gw = (60 + rnd() * 260) * u, gx = x + (rnd() - 0.5) * 320 * u - gw / 2, at = rnd();
      if (Math.abs(t - 0.2 - at * 0.5) > 0.09) continue;
      g.fillStyle = `rgba(${PAPER}, ${0.1 + 0.25 * rnd()})`;
      g.fillRect(gx, Math.round(gy), gw, Math.max(1, Math.round(rnd() * 3 * u)));
    }
    drew = true;
  }

  // 케이스가 돌 때 표지 위를 스치는 빛줄. box: 표지 자리 · k: 0 – 1(돈 정도만큼 왼쪽에서 오른쪽으로) · alpha: 세기
  function glint(box, k, alpha) {
    const bw = box[2] - box[0], bh = box[3] - box[1], x = box[0] + bw * (1.2 * k - 0.1), wide = bw * 0.22;
    g.save();
    g.beginPath(); g.rect(box[0], box[1], bw, bh); g.clip();
    g.transform(1, 0, -0.3, 1, 0.3 * (box[1] + bh / 2), 0);
    const beam = g.createLinearGradient(x - wide, 0, x + wide, 0);
    beam.addColorStop(0, `rgba(${PAPER}, 0)`); beam.addColorStop(0.5, `rgba(${PAPER}, ${0.3 * alpha})`); beam.addColorStop(1, `rgba(${PAPER}, 0)`);
    g.fillStyle = beam; g.fillRect(x - wide, box[1] - bh, wide * 2, bh * 3);
    g.restore();
    drew = true;
  }

  // 거울 창(오른쪽 아래): 웹캠 속 나(흑백, 거울처럼 좌우 뒤집음) + 손 뼈대.
  // t: 화면 속 얼굴이 빠져나와 창이 된 정도 0 – 1 · from: 빠져나오기 시작하는 자리(화면 px, [가운데 x, y, 폭])
  function showMirror(t, hand, from, now) {
    mirror.classList.toggle('on', t > 0.001);
    if (t <= 0.001) return;
    const e = t * t * (3 - 2 * t), wide = mirror.offsetWidth;
    const homeX = window.innerWidth - (64 + 128) * u, homeY = window.innerHeight - (120 + 80) * u;   // 제자리 가운데
    const s = from ? from[2] / wide + (1 - from[2] / wide) * e : 1;
    const x = from ? from[0] + (homeX - from[0]) * e : homeX, y = from ? from[1] + (homeY - from[1]) * e : homeY;
    mirror.style.transform = `translate(${x - homeX}px, ${y - homeY}px) scale(${s})`;
    mirror.style.opacity = Math.min(t / 0.25, 1);
    if (now - mirrorAt < 1 / 20) return;                               // 창 그림은 초당 20번이면 충분
    mirrorAt = now;
    const W = mcan.width, H = mcan.height, v = hand.video;
    mg.setTransform(1, 0, 0, 1, 0, 0);
    mg.clearRect(0, 0, W, H);
    if (!hand.live) return;
    const k = Math.max(W / v.videoWidth, H / v.videoHeight), dw = v.videoWidth * k, dh = v.videoHeight * k, ox = (W - dw) / 2, oy = (H - dh) / 2;   // 창을 꽉 채우게 잘라 그림
    mg.save();
    mg.translate(W, 0); mg.scale(-1, 1);
    mg.filter = 'grayscale(1) contrast(1.15) brightness(0.8)';
    mg.drawImage(v, ox, oy, dw, dh);
    mg.restore();
    if (!hand.seen) return;
    const at = ([px, py]) => [ox + px * dw, oy + py * dh];
    mg.strokeStyle = mg.fillStyle = `rgba(${PAPER}, 0.8)`;
    mg.lineWidth = Math.max(W / 256, 1);
    mg.beginPath();
    for (const [a, b] of BONES) { const p = at(hand.points[a]), q = at(hand.points[b]); mg.moveTo(p[0], p[1]); mg.lineTo(q[0], q[1]); }
    mg.stroke();
    for (const pt of hand.points) { const p = at(pt); mg.beginPath(); mg.arc(p[0], p[1], W / 256 * 2, 0, 6.283); mg.fill(); }
  }

  return { begin, end, marker, scan, circle, ripple, ping, spark, sweep, guide, guideCircle, aim, corners, half, streak, glint, guideSwipe, guideFlip, guideHold, mirror: showMirror, get unit() { return u; } };
}
