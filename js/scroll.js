// 스크롤: 전체 약 30,000px. 느리게 가는 구간 · 부드럽게 따라가기 · 자동 진행 · 멈추면 붙기 · 장면이 스크롤을 끌고 가기(05).
// 진행(progress)은 0 – 1, 와이어프레임 카메라 경로 표의 % 그대로다.
const TOTAL = 30000;                               // 전체 스크롤 길이(px)
const FOLLOW = 0.1;                                // 매 프레임 남은 거리의 10%씩 따라감
const SLOW = [[0.05, 0.11, 1.6], [0.12, 0.14, 1.5], [0.25, 0.26, 3.5], [0.46, 0.48, 2.5], [0.76, 0.81, 1.5]];   // [시작, 끝, 몇 배 느리게]. 뒤 장면 구간은 그 장면을 만들 때 넣는다. 25 – 26% = 02 RECORDS 음반을 넘기며 듣기(음반 한 장 = 0.2% ≈ 스크롤 185px · 휠 한 칸이면 다음 장으로 붙는다) · 46 – 48% = 05 카세트가 도크로(전환 영상) · 76 – 81% = 06 → 07 화면 밖으로 · 창밖으로
// 멈추면 붙는 자리 [자리, 붙는 구간 시작, 끝]: 5% 하강 끝 · 12% 창문 앞 · 02 물체 다섯(가장 가까운 멈춤 자리로 · RECORDS는 음반 여섯 장마다 25 – 26%) · 03 문 앞 · 책상 앞(34%, 손바닥 비추는 자리) · 04 카세트 앞(43%, 원 그리는 자리)
const SNAPS = [[0.05, 0.035, 0.065], [0.12, 0.112, 0.128],
  [0.16, 0.1395, 0.175], [0.19, 0.175, 0.205], [0.22, 0.205, 0.235],
  [0.25, 0.235, 0.251], [0.252, 0.251, 0.253], [0.254, 0.253, 0.255], [0.256, 0.255, 0.257], [0.258, 0.257, 0.259], [0.26, 0.259, 0.2625], [0.27, 0.2625, 0.2745],
  [0.288, 0.2795, 0.2915], [0.34, 0.2915, 0.3445], [0.43, 0.372, 0.445]];
const SNAP_WAIT = 1;                               // 1초 뒤 붙음

// 진행 ↔ 스크롤 px 구간표(느린 구간은 같은 진행에 스크롤이 더 든다)
const table = [[0, 0]];
{
  const cuts = [0, ...SLOW.flatMap(([a, b]) => [a, b]), 1];
  let weight = 0;
  for (let i = 1; i < cuts.length; i++) {
    const slow = SLOW.find(([a, b]) => cuts[i - 1] >= a && cuts[i] <= b);
    weight += (cuts[i] - cuts[i - 1]) * (slow ? slow[2] : 1);
    table.push([cuts[i], weight]);
  }
  for (const row of table) row[1] *= TOTAL / weight;
}
const lerpTable = (v, from, to) => {
  for (let i = 1; i < table.length; i++) {
    const a = table[i - 1], b = table[i];
    if (v <= b[from] || i === table.length - 1) return a[to] + (b[to] - a[to]) * Math.min(Math.max((v - a[from]) / (b[from] - a[from] || 1), 0), 1);
  }
};
export const toProgress = (y) => lerpTable(y, 1, 0);
export const toY = (p) => lerpTable(p, 0, 1);

export function createScroll() {
  let progress = 0, auto = null, idle = 0, lastY = window.scrollY, quiet = 99, gesture = 0;   // quiet: 사람이 마지막으로 스크롤한 뒤 흐른 시간(초) · gesture: 스크롤 동작 번호(0.2초 넘게 쉬었다 다시 스크롤하면 새 동작. 한 번 쓸어내린 관성은 같은 동작)

  // 브레이크: from까지 스크롤하면 at 자리로 알아서 가서 멈춘다. open을 켜기 전에는 at을 넘어가지 못한다(손동작이 끝나야 풀림)
  const brakes = [];
  function brake(from, at) {
    const b = { from, at, open: false, back: false };
    brakes.push(b);
    return b;
  }

  // 스크롤 없이 자동으로 p 자리까지 간다(seconds초). 사람이 스크롤하면 그만둔다
  function go(p, seconds) {
    auto = { from: window.scrollY, to: toY(p), t: 0, time: seconds };
  }
  const stop = (e) => {
    if (e.type === 'keydown' && (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement)) return;   // 소리 크기 선 · 버튼을 키보드로 다루는 것은 스크롤이 아니다
    if (quiet > 0.2) gesture++;
    auto = null; idle = 0; quiet = 0;
  };
  for (const type of ['wheel', 'touchstart', 'touchmove', 'keydown']) window.addEventListener(type, stop, { passive: true });

  // 장면이 스크롤을 직접 끌고 간다(05 자동 진행): 매 프레임 가야 할 자리를 넣는다. 사람이 스크롤하면(quiet가 0이 됨) 장면이 그만둔다
  function drive(p) {
    auto = null;
    window.scrollTo(0, toY(p));
  }

  // 따라가는 움직임 없이 곧바로 p 자리로 옮긴다(08 PLAY IT AGAIN: 끝 화면에서 그대로 00으로)
  function jump(p) {
    auto = null; idle = 0;
    window.scrollTo(0, toY(p));
    lastY = window.scrollY;
    progress = p;
  }

  // 매 프레임 불러 부드럽게 따라간 진행을 돌려준다
  function update(dt) {
    quiet += dt;
    if (auto) {
      auto.t = Math.min(auto.t + dt / auto.time, 1);
      const e = auto.t * auto.t * (3 - 2 * auto.t);
      window.scrollTo(0, auto.from + (auto.to - auto.from) * e);
      if (auto.t >= 1) auto = null;
    }
    for (const b of brakes) {
      if (b.open) continue;
      const stop = toY(b.at), now = window.scrollY;
      if (now > stop) { window.scrollTo(0, stop); continue; }                  // 넘어가지 못함
      if (!auto && now < lastY) b.back = true;                                // 위로 되돌아가는 중이면 붙잡지 않는다
      if (!auto && now > lastY) b.back = false;
      if (!auto && !b.back && toProgress(now) >= b.from && now < stop - 1) go(b.at, 0.9);
    }
    const y = window.scrollY, target = toProgress(y);
    progress += (target - progress) * (1 - Math.pow(1 - FOLLOW, dt * 60));

    // 붙는 자리 가까이에서 멈춰 있으면 그 자리로
    idle = y === lastY && !auto ? idle + dt : 0;
    lastY = y;
    if (idle > SNAP_WAIT) {
      const snap = SNAPS.find(([, from, to]) => target >= from && target < to);
      if (snap && Math.abs(y - toY(snap[0])) > 1) go(snap[0], 0.6 + Math.abs(target - snap[0]) * 60);   // 멀수록 조금 더 천천히
      idle = 0;
    }
    return progress;
  }

  return { update, go, drive, jump, brake, get progress() { return progress; }, get target() { return toProgress(window.scrollY); }, get quiet() { return quiet; }, get gesture() { return gesture; } };
}
