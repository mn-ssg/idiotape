// 01 멈춘 도시 (0 – 14%)
// 하강 0 – 5% (V01a) → 도시 눕히며 창문까지 5 – 12% (V01b) → 창문 앞 12% (V01c 반복)
// → 01 → 02 창문 속으로 12 – 14% (V12): 창 불빛이 화면을 다 덮으면 0.4초에 걸쳐 검게 꺼지고, 그 검은 화면이 02의 검은 공간
import { wind, ambience } from './audio.js';

const DESCENT = 0.05;      // V01a가 끝나는 자리
const FRONT = 0.1195;      // V01b가 끝나고 창문 앞에 서는 자리
const INTO = 0.1205;       // V12가 시작하는 자리
const LIGHT = 0.139;       // V12가 끝나는 자리: 창 불빛이 화면을 다 덮음
const DARK = 0.4;          // 빛이 검게 꺼지는 시간(초)
const PAST = 0.15;         // 여기부터는 01 영상을 걸지 않음(02 검은 공간 안)
const CLOUD_ALT = [190, 250];   // 구름 판 높이(m): 뒤 · 앞. 카메라는 330 m에서 150 m로 내려가며 둘을 지난다
const WINDOW_ALT = 68;     // 우리 방 창문 높이(m). 빛 자리 표의 창문 크기 변화에서 구함

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export function createScene01(stage, textLight) {
  const v00 = stage.video('assets/video/V00.mp4', { loop: true });     // 도시 내려다보기 · 반복 8초
  const v01a = stage.video('assets/video/V01a.mp4');                   // 내려가기 · 60장
  const v01b = stage.video('assets/video/V01b.mp4');                   // 눕히며 창문까지 · 91장
  const v01c = stage.video('assets/video/V01c.mp4', { loop: true });   // 창문 앞 · 반복 3초
  const v12 = stage.video('assets/video/V12.mp4');                     // 창문 속으로 · 60장
  stage.poster('assets/video/V00_poster.webp');

  // 빛 자리 표(DT): 우리 방 창문의 화면 자리와 크기. V01a · V01b · V12는 프레임마다
  let table = null;
  fetch('assets/data/DT_V01.json').then((r) => r.json()).then((json) => { table = json; });

  const text = document.querySelector('#s01');
  let dark = 0, blown = false;
  const scene = { update, v00, keep: false };                           // v00 · keep: 08 끝 화면이 PLAY IT AGAIN에서 꺼진 도시 영상을 다시 쓴다(keep을 켜 두면 여기서 멈추지 않는다 · js/scene08.js)

  function update(p, dt) {
    if (!table) return;
    textLight.steady = false;                                          // 00 – 01은 창 불빛이 떨린다(02 · 03이 켜지면 끈다)
    const scrub = (source, list, from, to) => {
      const f = clamp((p - from) / (to - from)) * (list.length - 1);
      source.frame(f);
      stage.show(source);
      return list[Math.round(f)];
    };

    // ── 영상 ──
    let win;   // 지금 창문 자리 { x, y, h }
    if (p < 0.0005) { stage.show(v00); v00.play(); win = table.V00; }
    else if (p < DESCENT) { win = scrub(v01a, table.V01a, 0, DESCENT); }
    else if (p < FRONT) { win = scrub(v01b, table.V01b, DESCENT, FRONT); }
    else if (p < INTO) { stage.show(v01c); v01c.play(); win = table.V01c; }
    else if (p < PAST) { win = scrub(v12, table.V12, INTO, LIGHT); }
    else { win = table.V12[table.V12.length - 1]; }                    // 02부터는 배경을 건드리지 않는다(03이 방 영상을 건다)
    if (p >= 0.0005 && !scene.keep) v00.pause();
    if (p < FRONT || p >= INTO) v01c.pause();
    stage.setLight(win.x, win.y);

    // ── 빛 → 검정: 창 불빛이 화면을 다 덮은 뒤 0.4초에 걸쳐 꺼진다(되돌아오면 다시 켜진다) ──
    dark = clamp(dark + (p >= LIGHT ? dt : -dt) / DARK);
    stage.blank = dark >= 1;                                           // 다 꺼지면 영상 없이 검은 공간(02)
    stage.black = stage.blank ? 0 : dark;
    const into = clamp((p - INTO) / (LIGHT - INTO));                   // 창문 속으로 들어간 정도
    if (into > 0.35 && !blown) { wind(); blown = true; }               // 창문을 지나가는 소리
    if (into === 0) blown = false;
    ambience(1 - smooth(0, 0.85, into));                               // 새벽 밤 공기: 00 – 01에만, 창문 속으로 들어가면 사라짐

    // ── 구름: 구름 사이로 내려감 ──
    // 창문 크기에서 카메라 높이를 되짚어, 구름 판까지 남은 거리만큼 구름을 키우고 지나치면 지운다
    const far = table.V00.h / win.h;                                   // 처음 거리 대비 지금 창문까지 거리
    const height = WINDOW_ALT + (330 - WINDOW_ALT) * far;              // 카메라 높이(m)
    const haze = smooth(0.105, FRONT, p) * (1 - smooth(0, 0.3, into)) * 0.4;   // 창문 앞에서는 옅은 안개만
    stage.clouds.forEach((c, i) => {
      const start = 330 - CLOUD_ALT[i], left = height - CLOUD_ALT[i];  // 구름 판까지 처음 거리 · 남은 거리
      c.zoom = left > 0 ? Math.min(start / left, 12) : 1.6;
      c.fade = left > 0 ? smooth(0, start * 0.3, left) : (i === 1 ? haze : 0);
    });

    // ── 제목 · 글자 빛 ──
    // 창문이 가까워질수록 창 불빛 반경이 0 → 화면 높이의 30%(밝은 속) · 60%(흐린 가장자리 끝)로 커져 창 쪽 글자부터 채워진다.
    // V01c에서는 다 채워지지 않고, V12에서 창이 커지는 만큼 더 커져 다 채워졌다가 화면과 함께 꺼진다
    const near = clamp((win.h - table.V00.h) / (table.V01c.h - table.V00.h));
    const grow = Math.pow(Math.max(win.h / table.V01c.h, 1), 0.6);
    const at = stage.toScreen(win.x, win.y);
    textLight.scene.x = at.x;
    textLight.scene.y = at.y;
    textLight.scene.r = near * grow * 0.6 * window.innerHeight;
    text.classList.toggle('show', p > 0.006 && dark < 1);
    text.style.opacity = dark > 0 ? 1 - dark : '';
    text.style.transition = dark > 0 ? 'none' : '';                    // 꺼질 때는 화면과 정확히 같이(늦게 따라오지 않게)
  }

  return scene;
}
