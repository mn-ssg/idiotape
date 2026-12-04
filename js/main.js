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
import { createScene08 } from './scene08.js';
import { createHand } from './hand.js';
import { createHud } from './hud.js';
import { powerOn, setSound } from './audio.js';

const SCENES = [0, 0.14, 0.28, 0.36, 0.46, 0.64, 0.76, 0.92, 1];    // 장면 01 – 08 경계(진행 0 – 1)

const $ = (s) => document.querySelector(s);
const root = document.documentElement;

// 새로고침하면(직접 누르거나, 브라우저 · 편집기가 알아서 다시 읽거나) 브라우저가 보던 자리로 스크롤을 되돌려 놓는다 → 시작 화면 뒤에 보던 장면이 그대로 떠 버린다.
// 언제나 맨 위(00)에서 시작한다. 되돌리는 때가 브라우저마다 달라서, PRESS PLAY를 누르기 전에는 매 프레임에서도 맨 위에 붙잡아 둔다(frame)
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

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
const scene08 = createScene08(stage, scroll, scene03.room, scene01, scene78, restart);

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

// 08 끝 화면의 PLAY IT AGAIN: 도시 불이 다 꺼지면 그 화면 그대로 00 시작 화면이 된다(js/scene08.js가 부른다 → 그 프레임의 장면들이 다 돈 뒤에 rewind가 한다)
let again = false;
function restart() { again = true; }
function rewind(time) {
  started = false;
  document.body.classList.remove('started');
  root.classList.add('locked');
  scroll.jump(0);
  // 장면들은 스크롤이 되돌아가면 제 속도로 되감긴다(문이 닫히고 걸어 나오는 영상 등). 맨 위로 한 번에 건너뛰었으니, 그 되감기를 화면에 그리지 않고 여기서 다 돌려 둔다(8초어치)
  for (let i = 0; i < 240; i++) step(0, 1 / 30, time);
  stage.show(scene01.v00, 0);                                              // 배경은 꺼진 도시 영상 그대로(겹쳐 넘기는 중이면 바로 끝낸다)
  fill.style.width = dot.style.left = '0%';
  sceneNo.textContent = '00 / 08';
}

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
  if (!started && window.scrollY > 0) scroll.jump(0);                              // 시작 화면은 언제나 맨 위(새로고침으로 스크롤이 되돌아온 경우)
  const p = scroll.update(dt);
  step(p, dt, now / 1000);
  if (again) { again = false; rewind(now / 1000); }
  showProgress(p);
  stage.dim = (1 - textLight.update(dt, now / 1000)) * 0.6;                // 창 불빛과 글자 빛이 같이 떨림
  stage.update(dt, now / 1000);
  requestAnimationFrame(frame);
}
// 장면들을 한 번 돌린다(진행 p · 흐른 시간 dt)
function step(p, dt, time) {
  hud.begin(dt);
  scene01.update(p, dt);
  scene03.update(p, dt, time);  // 02보다 먼저: 문 영상이 화면을 이어받으면 02가 꺼진다
  scene04.update(p, dt, time);  // 03 다음: 03이 깐 방 위에서 배경 · 흐림 · 글자 빛을 이어받는다
  scene05.update(p, dt, time);  // 04 다음: 04의 끝 화면에서 전환 영상이 이어받고, 스크롤을 끌고 간다
  scene06.update(p, dt, time);  // 05 다음: 애니메이션 끝 장면에서 이어받아 TV 앞으로
  scene67.update(p, dt, time);  // 06 다음: TV 화면에서 뒤로 빠져 창밖으로
  scene07.update(p, dt, time);  // 06 → 07 다음: 아파트 뒤에 도시 영상 판을 놓고, 카메라(둘러보기)와 불을 맡는다
  scene78.update(p, dt);        // 07 다음: 도시가 다 켜지면 스크롤을 끌고 하늘로 오른다(전환 영상)
  scene08.update(p, dt);        // 07 → 08 다음: 00 자리에서 켜진 도시 반복 영상 · 로고와 링크 · PLAY IT AGAIN
  scene02.update(p, dt, time);
  hud.end();
}
requestAnimationFrame(frame);
