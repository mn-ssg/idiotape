import { createStage } from './stage.js';
import { createScroll } from './scroll.js';
import { createTextLight } from './textlight.js';
import { createScene01 } from './scene01.js';
import { createScene02 } from './scene02.js';
import { createScene03 } from './scene03.js';
import { createScene04 } from './scene04.js';
import { createScene05 } from './scene05.js';
import { createScene06 } from './scene06.js';
import { createScene67 } from './scene67.js';
import { createScene07 } from './scene07.js';
import { createScene78 } from './scene78.js';
import { createHand } from './hand.js';
import { createHud } from './hud.js';
import { powerOn, setSound } from './audio.js';

const SCENES = [0, 0.14, 0.28, 0.36, 0.46, 0.64, 0.76, 0.92, 1];    // 장면 01 – 08 경계(진행 0 – 1)

const $ = (s) => document.querySelector(s);
const root = document.documentElement;

const stage = createStage($('#stage'));           // 배경(영상 · 구름 · 화면 효과)
const scroll = createScroll();                    // 스크롤 → 진행
const textLight = createTextLight();              // 글자 빛
const scene01 = createScene01(stage, textLight);  // 00 시작 화면의 배경(V00)도 여기서 건다
const scene02 = createScene02(stage, textLight);
const hand = createHand();                        // 웹캠 손 추적(03부터)
const hud = createHud();                          // 손 표시 · 안내 손 · 거울 창
const scene03 = createScene03(stage, textLight, scroll, hand, hud);
const scene04 = createScene04(stage, textLight, scroll, hand, hud, scene03.room);
const scene05 = createScene05(stage, scroll, scene03.room);
const scene06 = createScene06(stage, textLight, scroll, hand, hud, scene03.room);
const scene67 = createScene67(stage, scene03.room, scene06);
const scene07 = createScene07(stage, textLight, scroll, hand, hud, scene03.room, scene67.out);
const scene78 = createScene78(stage, scroll, scene03.room, scene67.out, scene07);

// 마우스가 머무는 자리는 구름이 흩어졌다가 다시 찬다
window.addEventListener('pointermove', (e) => { stage.pointer.set(e.clientX, e.clientY); stage.clear = 1; });
root.addEventListener('pointerleave', () => { stage.clear = 0; });

// ── 00 시작 ─────────────────────────────────────────────
const play = $('#play');
play.addEventListener('pointerenter', () => { stage.zoom = 1.04; });      // 올리면 배경이 살짝 커짐
play.addEventListener('pointerleave', () => { stage.zoom = 1; });

let started = false;
play.addEventListener('click', () => {
  if (started) return;
  started = true;
  stage.zoom = 1;
  powerOn();
  setCam(true);
  document.body.classList.add('started');
  root.classList.remove('locked');                                        // 누르기 전에는 스크롤 잠김
  scroll.go(0.05, 2.2);                                                   // 구름 사이로 내려가 5%에서 멈춤
});

// ── 오른쪽 위 SOUND · CAM ────────────────────────────────
const soundBtn = $('#sound'), camBtn = $('#cam');
const label = (btn, on) => { btn.classList.toggle('on', on); btn.querySelector('b').textContent = on ? 'ON' : 'OFF'; };

soundBtn.addEventListener('click', () => {
  const on = !soundBtn.classList.contains('on');
  setSound(on);
  label(soundBtn, on);
});

let camStream = null;                                                     // 웹캠(03부터 손 추적에 씀)
async function setCam(on) {
  if (on && !camStream) {
    try { camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }); } catch { camStream = null; }
  } else if (!on && camStream) {
    camStream.getTracks().forEach((t) => t.stop());
    camStream = null;
  }
  hand.stream(camStream);
  label(camBtn, !!camStream);
}
camBtn.addEventListener('click', () => setCam(!camStream));

// ── 장면 진행 ────────────────────────────────────────────
const line = $('.progress .line'), fill = $('.progress .fill'), dot = $('.progress .dot'), sceneNo = $('#scene-no');
for (let i = 0; i <= 8; i++) {
  const tick = document.createElement('i');
  tick.className = 'tick';
  tick.style.left = `${i * 12.5}%`;
  line.prepend(tick);
}

function showProgress(p) {
  if (!started) return;
  let i = SCENES.findIndex((end, n) => n > 0 && p < end) - 1;
  if (i < 0) i = 7;
  const pos = (i + (p - SCENES[i]) / (SCENES[i + 1] - SCENES[i])) / 8 * 100;
  fill.style.width = dot.style.left = `${pos}%`;
  sceneNo.textContent = `0${i + 1} / 08`;
}

// ── 매 프레임 ────────────────────────────────────────────
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (scene06.playing) { requestAnimationFrame(frame); return; }                   // 게임을 하는 동안은 뒤 화면을 그리지 않는다(게임이 느려지지 않게)
  const p = scroll.update(dt);
  hud.begin(dt);
  scene01.update(p, dt);
  scene03.update(p, dt, now / 1000);                                                 // 02보다 먼저: 문 영상이 화면을 이어받으면 02가 꺼진다
  scene04.update(p, dt, now / 1000);                                                 // 03 다음: 03이 깐 방 위에서 배경 · 흐림 · 글자 빛을 이어받는다
  scene05.update(p, dt, now / 1000);                                                 // 04 다음: 04의 끝 화면에서 전환 영상이 이어받고, 스크롤을 끌고 간다
  scene06.update(p, dt, now / 1000);                                                 // 05 다음: 애니메이션 끝 장면에서 이어받아 TV 앞으로
  scene67.update(p, dt, now / 1000);                                                 // 06 다음: TV 화면에서 뒤로 빠져 창밖으로
  scene07.update(p, dt, now / 1000);                                                 // 06 → 07 다음: 아파트 뒤에 도시 영상 판을 놓고, 카메라(둘러보기)와 불을 맡는다
  scene78.update(p, dt);                                                             // 07 다음: 도시가 다 켜지면 스크롤을 끌고 하늘로 오른다(전환 영상)
  scene02.update(p, dt, now / 1000);
  hud.end();
  showProgress(p);
  stage.dim = (1 - textLight.update(dt, now / 1000)) * 0.6;                // 창 불빛과 글자 빛이 같이 떨림
  stage.update(dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
