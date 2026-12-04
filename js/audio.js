// 효과음. 배경 음악은 없다(곡은 02 RECORDS의 대표곡 조각 clips()와 05 애니메이션에서만 · 05는 영상에 든 소리를 song()으로 같은 출구에 건다. 06 게임은 게임이 제 소리를 낸다). 00 – 01에는 새벽 밤 공기, 03 방에는 기계음이 아주 옅게 깔린다. 04는 카세트를 감는 소리.
let ctx, master, on = true, room, night, nightLevel = -1;

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = on ? 1 : 0;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setSound(v) {
  on = v;
  if (master) master.gain.value = on ? 1 : 0;
}

// 울림. 코드로 만든 소리가 마르고 딱딱하게 들리지 않게 조금 섞는다(잦아드는 잡음을 울림 모양으로 씀)
function space() {
  if (!room) {
    const ac = audio(), len = Math.floor(ac.sampleRate * 1.3), buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5);
    }
    room = ac.createConvolver();
    room.buffer = buf;
    const soft = ac.createBiquadFilter();
    soft.type = 'lowpass'; soft.frequency.value = 5200;
    room.connect(soft).connect(master);
  }
  return room;
}

// 00 – 01 새벽 밤 공기: 낮은 공기 소리 + 느리게 부풀었다 빠지는 바람결 + 멀리 지나가는 드론. level 0 – 1(창문 속으로 들어가면 0).
// 브라우저는 화면을 한 번 누르기 전에는 소리를 막으므로, 처음 누른 뒤(대개 PRESS PLAY)부터 천천히 들린다.
// 임시: 코드로 만든 소리. 녹음 파일이 생기면 이 함수만 바꾸면 된다.
const NIGHT = 1;               // 전체 세기(1 = 아래 겹들의 세기 그대로). 더 작게 · 크게는 이 값만 바꾸면 된다
const DRONE = 0.014;           // 드론이 가장 가까울 때 세기
const nightWant = [0, 0];       // 장면별로 바라는 세기: [00 – 01, 06 → 07 창밖]. 큰 쪽을 튼다
let droneBus = null, droneOn = true;   // 드론 소리만 따로 모은 출구 · 드론을 띄우는가
export function ambience(level, who = 0) {
  nightWant[who] = level;
  level = Math.max(nightWant[0], nightWant[1]);
  // 드론 소리는 00 – 01에서만 난다(12-01: 06 → 07 창밖 · 07 · 07 → 08에서는 뺌 → 거기는 밤 공기만). 지나가던 드론도 곧 잦아들고, 새로 띄우지 않는다
  const fly = nightWant[0] > 0.02;
  if (fly !== droneOn) { droneOn = fly; if (droneBus) droneBus.gain.setTargetAtTime(fly ? 1 : 0, ctx.currentTime, 0.25); }
  if (!night && level <= 0) return;
  if (!night) {
    const ac = audio(), rate = ac.sampleRate;
    night = ac.createGain();
    night.gain.value = 0;
    night.connect(master);
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, audio);   // 처음 누르는 순간 소리가 풀림

    // 끝과 처음이 이어지는 잡음(반복해도 이음매가 안 들리게 끝을 처음에 겹쳐 녹임)
    const loop = (seconds, make) => {
      const len = Math.floor(rate * seconds), fade = Math.floor(rate * 0.5), buf = ac.createBuffer(2, len, rate);
      for (let c = 0; c < 2; c++) {
        const raw = make(len + fade), d = buf.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = raw[i];
        for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = raw[i] * Math.sqrt(k) + raw[len + i] * Math.sqrt(1 - k); }
      }
      const src = ac.createBufferSource();
      src.buffer = buf; src.loop = true;
      src.start();
      return src;
    };
    const brown = (n) => { const a = new Float32Array(n); let v = 0; for (let i = 0; i < n; i++) { v = (v + (Math.random() * 2 - 1) * 0.02) / 1.02; a[i] = v * 3.5; } return a; };
    const white = (n) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1; return a; };
    const filter = (type, f, q = 0.7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const gain = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
    const sway = (param, hz, depth) => { const o = ac.createOscillator(), g = gain(depth); o.frequency.value = hz; o.connect(g).connect(param); o.start(); };   // 느리게 흔들기

    // 낮게 깔리는 공기(먼 도시)
    const air = gain(0.018);
    loop(9, brown).connect(filter('highpass', 70)).connect(filter('lowpass', 320)).connect(air).connect(night);
    sway(air.gain, 0.045, 0.005);
    // 바람결: 아주 느리게 부풀었다 빠진다
    const breeze = gain(0.006), band = filter('bandpass', 700, 0.5);
    loop(11, white).connect(band).connect(breeze).connect(night);
    sway(breeze.gain, 0.06, 0.0035);
    sway(band.frequency, 0.037, 180);
    droneBus = gain(droneOn ? 1 : 0);
    droneBus.connect(night);
    // 멀리 지나가는 드론: 프로펠러 넷이 조금씩 어긋나 웅웅거리고, 한쪽에서 다가와 반대쪽으로 멀어진다(가까울 때 높고 멀어지며 낮아짐)
    const fly = () => {
      const len = 8 + Math.random() * 5;                                             // 한 대가 지나가는 시간(초)
      setTimeout(fly, (len * 0.55 + Math.random() * 7) * 1000);                      // 다음 드론. 가끔 두 대가 겹친다
      if (!droneOn || nightLevel < 0.02 || ac.state !== 'running') return;           // 00 – 01 밖에서는 띄우지 않음
      const t = ac.currentTime + 0.1, hz = 92 + Math.random() * 70, side = Math.random() < 0.5 ? -1 : 1, far = 0.45 + 0.55 * Math.random();
      const out = gain(0), pan = ac.createStereoPanner(), swell = new Float32Array(64);
      for (let i = 0; i < 64; i++) swell[i] = DRONE * far * Math.sin(Math.PI * i / 63) ** 2.4;
      out.gain.setValueCurveAtTime(swell, t, len);
      pan.pan.setValueAtTime(-0.8 * side, t); pan.pan.linearRampToValueAtTime(0.8 * side, t + len);
      const body = filter('bandpass', 420 + hz, 0.6), dist = filter('lowpass', 500 + 900 * far);   // 멀수록 먹먹하게
      body.connect(dist).connect(out).connect(pan).connect(droneBus);
      for (const ratio of [1, 1.017, 0.988, 1.031]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = hz * ratio;
        o.detune.setValueAtTime(45, t); o.detune.linearRampToValueAtTime(-45, t + len);
        o.connect(body);
        o.start(t); o.stop(t + len + 0.1);
      }
    };
    setTimeout(fly, 1500);
  }
  if (Math.abs(level - nightLevel) < 0.01) return;
  nightLevel = level;
  night.gain.setTargetAtTime(level * NIGHT, ctx.currentTime, level > 0.5 ? 1.2 : 0.25);   // 들어올 때는 천천히
}

// 03 방 안 기계음: 낮게 깔리는 전원 험(진공관 전원 장치) + 장비 팬의 공기 소리. level 0 – 1(문이 열린 만큼, 방에 들어가면 더 큼).
// 00 – 01 밤 공기처럼 아주 옅게 깐다.
// 임시: 코드로 만든 소리. 녹음 파일이 생기면 이 함수만 바꾸면 된다.
const ROOM = 0.5;              // 전체 세기. 더 작게 · 크게는 이 값만 바꾸면 된다
let hum, humLevel = 0;
export function roomTone(level) {
  if (!hum) {
    if (level <= 0) return;
    const ac = audio(), rate = ac.sampleRate;
    hum = ac.createGain();
    hum.gain.value = 0;
    hum.connect(master);
    const gain = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
    const filter = (type, f, q = 0.7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const sway = (param, hz, depth) => { const o = ac.createOscillator(), g = gain(depth); o.frequency.value = hz; o.connect(g).connect(param); o.start(); };
    // 전원 험: 60Hz와 그 배음 둘. 숨 쉬듯 아주 느리게 부풀었다 빠진다(진공관 불빛처럼)
    const power = gain(1);
    for (const [f, v] of [[60, 0.006], [120, 0.004], [180, 0.0012]]) {
      const o = ac.createOscillator();
      o.frequency.value = f;
      o.connect(gain(v)).connect(power);
      o.start();
    }
    power.connect(hum);
    sway(power.gain, 0.11, 0.25);
    // 팬 공기 소리: 끝과 처음이 이어지는 잡음을 낮게 걸러서
    const len = Math.floor(rate * 7), fade = Math.floor(rate * 0.5), buf = ac.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const raw = new Float32Array(len + fade), d = buf.getChannelData(c);
      let v = 0;
      for (let i = 0; i < raw.length; i++) { v = (v + (Math.random() * 2 - 1) * 0.02) / 1.02; raw[i] = v * 3.5; }
      for (let i = 0; i < len; i++) d[i] = raw[i];
      for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = raw[i] * Math.sqrt(k) + raw[len + i] * Math.sqrt(1 - k); }
    }
    const fan = ac.createBufferSource(), air = gain(0.02);
    fan.buffer = buf; fan.loop = true;
    fan.connect(filter('highpass', 90)).connect(filter('lowpass', 520)).connect(air).connect(hum);
    fan.start();
    sway(air.gain, 0.07, 0.004);
  }
  if (Math.abs(level - humLevel) < 0.01) return;
  humLevel = level;
  hum.gain.setTargetAtTime(level * ROOM, ctx.currentTime, 0.2);
}

// 04 카세트를 감는 소리: 테이프가 릴에 감기며 스치는 소리 + 축이 도는 낮은 소리. speed 0 – 1(손 빠르기). 빠를수록 크고 높아진다.
// 릴이 덜걱거리는 알갱이 소리는 감은 각도에 맞춰 cue('reel')로 따로 낸다.
// 임시: 코드로 만든 소리. 녹음 파일이 생기면 이 함수만 바꾸면 된다.
const WIND = 1;                // 전체 세기. 더 작게 · 크게는 이 값만 바꾸면 된다
let spool, spoolSpeed = 0;
export function rewind(speed) {
  if (!spool) {
    if (speed <= 0) return;
    const ac = audio(), rate = ac.sampleRate;
    const len = Math.floor(rate * 3), fade = Math.floor(rate * 0.4), buf = ac.createBuffer(1, len, rate), d = buf.getChannelData(0);
    const raw = new Float32Array(len + fade);
    for (let i = 0; i < raw.length; i++) raw[i] = Math.random() * 2 - 1;
    for (let i = 0; i < len; i++) d[i] = raw[i];
    for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = raw[i] * Math.sqrt(k) + raw[len + i] * Math.sqrt(1 - k); }   // 끝과 처음이 이어지게
    const src = ac.createBufferSource(), band = ac.createBiquadFilter(), rub = ac.createGain();
    src.buffer = buf; src.loop = true;
    band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 1.1;
    rub.gain.value = 0;
    src.connect(band).connect(rub).connect(master);
    src.start();
    const axle = ac.createOscillator(), low = ac.createBiquadFilter(), turn = ac.createGain();
    axle.type = 'triangle'; axle.frequency.value = 60;
    low.type = 'lowpass'; low.frequency.value = 300;
    turn.gain.value = 0;
    axle.connect(low).connect(turn).connect(master);
    axle.start();
    spool = { band, rub, axle, turn };
  }
  if (Math.abs(speed - spoolSpeed) < 0.01) return;
  spoolSpeed = speed;
  const t = ctx.currentTime;
  spool.rub.gain.setTargetAtTime(0.05 * speed * WIND, t, 0.06);
  spool.turn.gain.setTargetAtTime(0.035 * speed * WIND, t, 0.06);
  spool.band.frequency.setTargetAtTime(900 + 1500 * speed, t, 0.08);
  spool.axle.frequency.setTargetAtTime(60 + 70 * speed, t, 0.08);
}

// 05 애니메이션의 곡: 영상에 든 소리를 효과음과 같은 출구로 보낸다(오른쪽 위 SOUND를 끄면 같이 꺼진다). 영상마다 한 번만 부른다
// 곡 세기는 재생 게이지 옆 VOL로 조절한다(songVolume · 0 – 1, 1 = 영상에 든 그대로). 처음 값은 index.html의 #vol(80)
let songGain = null, songLevel = 0.8;
export function song(el) {
  const ac = audio();
  songGain = ac.createGain();
  songGain.gain.value = songLevel;
  ac.createMediaElementSource(el).connect(songGain).connect(master);
}
export function songVolume(v) {
  songLevel = v;
  if (songGain) songGain.gain.setTargetAtTime(v, ctx.currentTime, 0.03);   // 뚝 끊기지 않게 아주 짧게 따라감
}

// 02 RECORDS 대표곡 조각: 음반을 넘기면 그 음반의 곡이 원본 그대로 나온다(거르거나 잡음을 얹지 않는다). 효과음과 같은 출구라 SOUND를 끄면 같이 꺼진다.
// list = [[파일, 들려주는 길이(초)] 또는 null(곡 없음), …]. 파일이 더 길면 앞에서부터 그 길이만 쓰고, 파일이 없으면 그 곡만 조용히 건너뛴다.
const MUSIC = 0.8;             // 곡 세기(1 = 파일에 든 그대로 · 05 애니메이션 곡의 처음 값과 같다). 더 작게 · 크게는 이 값만 바꾸면 된다
const CLIP_IN = 0.5, CLIP_OUT = 0.5;   // 조각의 처음과 끝을 줄이는 시간(초). 미리 줄여 둔 파일이면 그 위에 한 번 더 걸릴 뿐이다
export function clips(list) {
  const bufs = list.map(() => null);
  let asked = false, cur = null;                   // cur: 지금 나오는 곡 { src, out, from, len }
  // 겹쳐 바뀌는 동안 전체 크기가 꺼지지 않게, 줄어드는 쪽은 cos · 커지는 쪽은 sin 모양으로
  const fall = Float32Array.from({ length: 33 }, (_, i) => Math.cos(i / 32 * Math.PI / 2)), rise = fall.map((v, i) => Math.sin(i / 32 * Math.PI / 2) * MUSIC);
  // 파일을 읽어 둔다(한 번만). 길이만큼만 남기고 나머지는 버린다
  function load() {
    if (asked) return;
    asked = true;
    list.forEach(async (item, i) => {
      if (!item) return;
      try {
        const res = await fetch(item[0]);
        if (!res.ok) return;
        const ac = audio(), full = await ac.decodeAudioData(await res.arrayBuffer());
        const n = Math.min(full.length, Math.ceil(item[1] * full.sampleRate));
        if (n === full.length) { bufs[i] = full; return; }
        const cut = ac.createBuffer(full.numberOfChannels, n, full.sampleRate);
        for (let c = 0; c < full.numberOfChannels; c++) cut.copyToChannel(full.getChannelData(c).subarray(0, n), c);
        bufs[i] = cut;
      } catch { /* 파일이 없거나 못 읽으면 그 곡 없이 간다 */ }
    });
  }
  // 지금 곡을 fade초 동안 줄여 끈다
  function stop(fade) {
    if (!cur) return;
    const t = ctx.currentTime;
    cur.out.gain.setValueCurveAtTime(fall, t, fade);
    cur.src.stop(t + fade + 0.05);
    cur = null;
  }
  // i번 곡을 처음부터 튼다. 나오던 곡은 fade초 동안 줄어들고 새 곡은 fade초 동안 커진다(겹쳐 바뀜). 아직 못 읽었으면 false
  function play(i, fade) {
    const buf = bufs[i];
    if (!buf) return false;
    stop(fade);
    const ac = audio(), t = ac.currentTime, len = buf.duration;
    const src = ac.createBufferSource(), shape = ac.createGain(), out = ac.createGain();
    src.buffer = buf;
    shape.gain.setValueCurveAtTime(rise, t, Math.min(Math.max(fade, CLIP_IN), len / 3));   // 조각 모양: 처음에 커지고 끝에서 줄어든다
    shape.gain.setValueAtTime(MUSIC, t + len - Math.min(CLIP_OUT, len / 3));
    shape.gain.linearRampToValueAtTime(0, t + len);
    src.connect(shape).connect(out).connect(master);                        // out: 다른 곡으로 넘어갈 때 줄이는 손잡이
    src.start(t);
    cur = { src, out, from: t, len };
    return true;
  }
  return {
    load, play, stop,
    get progress() { return cur ? Math.min((ctx.currentTime - cur.from) / cur.len, 1) : 0; },   // 지금 곡이 흐른 만큼 0 – 1(끝나면 1)
  };
}

// 00 시작 버튼 · 전원이 켜지는 소리.
// 임시: 코드로 만든 소리(딸깍 + 낮은 쿵 + 올라오는 험). 녹음 파일이 생기면 이 함수만 바꾸면 된다.
export function powerOn() {
  const ac = audio(), t = ac.currentTime;
  const env = (peak, attack, end) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + end);
    g.connect(master);
    return g;
  };
  const osc = (type, f0, f1, dur, out) => {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  };

  // 스위치 딸깍
  const click = ac.createBufferSource();
  const buf = ac.createBuffer(1, ac.sampleRate * 0.02, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  click.buffer = buf;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 1800;
  click.connect(hp).connect(env(0.5, 0.002, 0.05));
  click.start(t);

  osc('sine', 110, 42, 0.35, env(0.7, 0.01, 0.4));          // 낮은 쿵
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 500;
  lp.connect(env(0.16, 0.5, 1.4));
  osc('sawtooth', 48, 96, 1.3, lp);                          // 올라오는 험
  osc('sine', 2400, 9000, 0.9, env(0.012, 0.3, 1.0));        // 브라운관 고주파
}

// 01 창문을 지나가는 바람 소리.
// 임시: 코드로 만든 소리(걸러 낸 잡음이 부풀었다 빠짐). 녹음 파일이 생기면 이 함수만 바꾸면 된다.
export function wind() {
  const ac = audio(), t = ac.currentTime, len = 1.6;
  const src = ac.createBufferSource();
  const buf = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  src.buffer = buf;
  const band = ac.createBiquadFilter();
  band.type = 'bandpass'; band.Q.value = 0.8;
  band.frequency.setValueAtTime(250, t);
  band.frequency.exponentialRampToValueAtTime(1400, t + 0.6);
  band.frequency.exponentialRampToValueAtTime(400, t + len);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.45, t + 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(band).connect(g).connect(master);
  src.start(t);
}

// 02 거실: 칸마다 하나씩 + 물체가 날아들 때 바람 소리.
// 임시: 전부 코드로 만든 소리. 녹음 파일이 생기면 이름(name)별로 파일을 틀게 바꾸면 된다.
export function cue(name, ...how) {
  const ac = audio(), t0 = ac.currentTime;
  // 걸러 낸 잡음 한 번: 시작(초) · 길이 · 세기 · 거르는 방식 · 주파수(처음 → 끝)
  const hiss = (at, dur, peak, type, f0, f1 = f0, q = 0.8, out = master) => {
    const src = ac.createBufferSource(), buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    const f = ac.createBiquadFilter(), g = ac.createGain(), t = t0 + at;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.3 * dur, 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t);
  };
  // 음 하나: 시작 · 길이 · 세기 · 파형 · 주파수(처음 → 끝)
  const tone = (at, dur, peak, type, f0, f1 = f0, out = master) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = t0 + at;
    o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  };
  // 울림을 섞는 출구: 여기로 보낸 소리는 그대로 + 울림(wet만큼)으로 나간다
  const wet = (amount) => {
    const out = ac.createGain(), send = ac.createGain();
    send.gain.value = amount;
    out.connect(master);
    out.connect(send).connect(space());
    return out;
  };
  // 왼쪽(-1) – 오른쪽(1) 자리에 놓인 출구(울림 포함)
  const side = (pan, amount) => { const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(wet(amount)); return p; };
  // 딸깍: 바로 터지고 곧 잦아드는 잡음 알갱이. 시작 · 길이 · 세기 · 가운데 주파수 · 좁기
  const click = (at, dur, peak, f, q, out) => {
    const src = ac.createBufferSource(), n = Math.ceil(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    src.buffer = buf;
    const band = ac.createBiquadFilter(), g = ac.createGain();
    band.type = 'bandpass'; band.frequency.value = f; band.Q.value = q;
    g.gain.value = peak;
    src.connect(band).connect(g).connect(out);
    src.start(t0 + at);
  };
  // 유리 조각 하나: 맑게 울리고 빨리 잦아드는 음(어긋난 배음 하나를 얹어 유리처럼). 자리는 왼쪽 -1 – 오른쪽 1
  const shard = (at, dur, peak, f, pan, out) => {
    const g = ac.createGain(), side = ac.createStereoPanner(), t = t0 + at;
    side.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(side).connect(out);
    for (const [ratio, level] of [[1, 1], [2.76, 0.3]]) {
      const o = ac.createOscillator(), part = ac.createGain();
      o.frequency.value = f * ratio; part.gain.value = level;
      o.connect(part).connect(g);
      o.start(t); o.stop(t + dur + 0.05);
    }
  };
  // 부풀다 끊기는 소리: 걸러 낸 잡음 + 낮은 음이 dur 동안 점점 커지다가 끝에서 빨리 잦아든다. 시작 · 길이 · 세기 · 잡음 주파수(처음 → 끝) · 낮은 음(처음, 끝에는 두 배)
  const swell = (at, dur, peak, f0, f1, low) => {
    const t = t0 + at, g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + dur * 0.86); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(master);
    const src = ac.createBufferSource(), buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    const f = ac.createBiquadFilter(), air = ac.createGain(), o = ac.createOscillator(), body = ac.createGain();
    f.type = 'bandpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    air.gain.value = peak; body.gain.value = peak * 0.7;
    o.frequency.setValueAtTime(low, t); o.frequency.exponentialRampToValueAtTime(low * 2, t + dur);
    src.connect(f).connect(air).connect(g);
    o.connect(body).connect(g);
    src.start(t); o.start(t); o.stop(t + dur + 0.05);
  };
  const sounds = {
    whoosh() { hiss(0, 0.7, 0.22, 'bandpass', 300, 1300); },                                       // 물체가 날아듦
    shutter() {                                                                                    // WHO 카메라 셔터 세 번(화면 글리치 세 번과 같은 박자)
      const out = wet(0.22);
      // 한 번 = 찰(셔터 막이 열림) + 몸통의 낮은 울림 + 칵(닫힘). 세 번이 똑같지 않게 세기와 높이를 조금씩 다르게
      for (const [at, k, f] of [[0, 1, 2300], [0.18, 0.7, 2050], [0.36, 0.85, 2500]]) {
        click(at, 0.022, 0.8 * k, f, 1.1, out);
        tone(at, 0.06, 0.1 * k, 'sine', 230, 110, out);
        click(at + 0.062, 0.03, 0.58 * k, f * 0.62, 0.9, out);
      }
      hiss(0.47, 0.2, 0.035, 'bandpass', 650, 1000, 3.5);                                          // 필름이 감기는 짧은 소리
    },
    chord() {                                                                                      // SOUND 신시사이저 화음과 드럼
      for (const f of [220, 261.63, 329.63]) tone(0, 1.3, 0.05, 'sawtooth', f);
      tone(0.05, 0.25, 0.5, 'sine', 150, 45);
      hiss(0.42, 0.16, 0.25, 'bandpass', 1900);
    },
    cassette() { hiss(0, 0.03, 0.4, 'highpass', 1500); tone(0.12, 0.09, 0.4, 'sine', 180, 70); tone(0.3, 1.1, 0.04, 'sawtooth', 90, 150); },   // NAME 카세트를 넣고 감는 소리
    flip() { hiss(0, 0.13, 0.22, 'bandpass', 3200, 1800, 0.6); },                                  // RECORDS 음반을 넘김
    needle() { tone(0.1, 0.1, 0.3, 'sine', 95, 50); for (let i = 0; i < 14; i++) hiss(0.2 + Math.random() * 1.1, 0.012, 0.12, 'highpass', 3000); },   // 바늘이 내려앉음
    award() {                                                                                      // AWARD 종소리와 박수
      for (const [f, peak] of [[880, 0.12], [1318.5, 0.06], [2093, 0.03]]) tone(0, 2.2, peak, 'sine', f);
      for (let i = 0; i < 40; i++) hiss(0.5 + Math.random() * 1.8, 0.03, 0.07, 'bandpass', 1500 + Math.random() * 1500);
    },
    shatter() {                                                                                    // 상패가 부서짐: 금이 가는 순간 + 무게 + 흩어지는 유리 조각
      const out = wet(0.45);
      click(0, 0.06, 0.4, 2400, 0.5, out);                                                         // 금이 쩍 가는 순간
      tone(0, 0.24, 0.2, 'sine', 125, 46, out);                                                   // 두꺼운 판의 무게
      for (let i = 0; i < 34; i++) {                                                               // 조각들: 처음에 몰려 터지고 점점 드물어짐
        const r = Math.random(), at = 0.012 + r * r * 0.95;
        shard(at, 0.07 + Math.random() * 0.3, 0.05 * (1 - at * 0.7) * (0.4 + 0.6 * Math.random()), 1700 + Math.pow(Math.random(), 1.5) * 5600, Math.random() * 1.6 - 0.8, out);
      }
      for (let i = 0; i < 22; i++) click(0.1 + Math.random() * 1.2, 0.014, 0.25 * Math.random(), 3500 + Math.random() * 4500, 6, out);   // 떨어져 구르는 부스러기
    },
    door() {                                                                                       // 02 → 03 미닫이문이 밀려 열림: 걸쇠 풀림 + 레일을 구르는 소리(0.7초) + 끝에 닿음
      const out = wet(0.3);
      click(0, 0.03, 0.18, 1500, 1.2, out);                                                        // 걸쇠가 풀림
      tone(0, 0.12, 0.09, 'sine', 95, 60, out);
      const src = ac.createBufferSource(), n = Math.ceil(ac.sampleRate * 0.9), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      let v = 0;
      for (let i = 0; i < n; i++) { v = (v + (Math.random() * 2 - 1) * 0.05) / 1.05; d[i] = v * 4; }   // 낮고 묵직한 잡음(무거운 문짝이 구름)
      src.buffer = buf;
      const band = ac.createBiquadFilter(), g = ac.createGain(), t = t0 + 0.14;
      band.type = 'bandpass'; band.Q.value = 0.7;
      band.frequency.setValueAtTime(170, t); band.frequency.linearRampToValueAtTime(300, t + 0.4); band.frequency.linearRampToValueAtTime(210, t + 0.72);   // 빨라졌다 느려짐
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.16); g.gain.setValueAtTime(0.25, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.76);
      src.connect(band).connect(g).connect(out);
      src.start(t);
      hiss(0.16, 0.6, 0.012, 'bandpass', 1500, 2300, 1.2);                                         // 문틈으로 새는 공기
      tone(0.84, 0.2, 0.11, 'sine', 78, 44, out);                                                  // 끝에 닿아 멈춤
      click(0.84, 0.03, 0.12, 800, 1, out);
    },
    crtTurn() {                                                                                    // 03 CRT가 돌아서며 다가옴: 받침이 끌리는 낮은 소리 + 공기를 가르는 소리
      const out = wet(0.3);
      tone(0, 0.5, 0.07, 'sawtooth', 62, 96, out);
      tone(0.08, 0.16, 0.08, 'sine', 140, 70, out);
      hiss(0.05, 1.2, 0.07, 'bandpass', 220, 700, 0.7);
    },
    crtOn() {                                                                                      // 03 CRT가 켜짐: 탁 + 자석이 웅 하고 떨렸다 잦아듦 + 아주 높은 고주파
      const out = wet(0.25);
      click(0, 0.02, 0.3, 1800, 1, out);
      tone(0, 0.3, 0.26, 'sine', 120, 48, out);
      const o = ac.createOscillator(), wob = ac.createOscillator(), depth = ac.createGain(), g = ac.createGain(), low = ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 100; wob.frequency.value = 13; depth.gain.value = 0.045;
      low.type = 'lowpass'; low.frequency.value = 420;
      g.gain.setValueAtTime(0.09, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);
      wob.connect(depth).connect(g.gain);
      o.connect(low).connect(g).connect(out);
      o.start(t0 + 0.02); wob.start(t0 + 0.02); o.stop(t0 + 1); wob.stop(t0 + 1);
      tone(0.05, 1.1, 0.006, 'sine', 9000, 15000);
      hiss(0.03, 0.35, 0.03, 'highpass', 4500);
    },
    tapeLift() {                                                                                   // 04 카세트가 책상에서 떠오름: 플라스틱이 바닥에서 떨어지는 톡 + 공기를 가르는 옅은 소리
      const out = wet(0.3);
      click(0, 0.022, 0.25, 1700, 1.4, out);
      tone(0, 0.09, 0.07, 'sine', 210, 120, out);
      hiss(0.03, 1.1, 0.07, 'bandpass', 240, 820, 0.7);
    },
    reel() {                                                                                       // 04 감는 동안 릴이 덜걱거리는 작은 알갱이(감은 각도마다 한 번, 매번 조금씩 다르게)
      const out = wet(0.12), k = 0.6 + 0.4 * Math.random();
      click(0, 0.012, 0.2 * k, 2300 + Math.random() * 900, 2.2, out);
      tone(0, 0.03, 0.03 * k, 'sine', 330, 210, out);
    },
    tapeTick() {                                                                                   // 04 1/4 바퀴마다 틱: 톱니가 한 칸 걸리는 소리
      const out = wet(0.25);
      click(0, 0.016, 0.34, 3100, 3, out);
      click(0.012, 0.02, 0.14, 1300, 1.5, out);
      tone(0, 0.07, 0.035, 'sine', 1568, 1480, out);
    },
    tapeDone() {                                                                                   // 04 다 감김: 테이프 끝에서 릴이 턱 걸려 멈춤 + 걸쇠가 튕겨 돌아옴
      const out = wet(0.35);
      click(0, 0.03, 0.42, 1300, 0.9, out);
      tone(0, 0.2, 0.24, 'sine', 150, 58, out);
      click(0.085, 0.02, 0.2, 2700, 2.5, out);
      tone(0.085, 0.12, 0.03, 'sine', 620, 540, out);
    },
    lightsOn() {                                                                                   // 04 방에 불이 들어옴: 형광등이 지직 – 지직 떨다가 탁 붙고, 낮은 전기음이 올라와 잦아듦
      const out = wet(0.3);
      for (const [at, dur, k] of [[0, 0.07, 0.8], [0.13, 0.09, 1]]) {                              // 지직 두 번(불빛이 떠는 박자와 같다)
        hiss(at, dur, 0.05 * k, 'bandpass', 3400, 2900, 5);
        tone(at, dur, 0.035 * k, 'sawtooth', 120, 120, out);
      }
      click(0.3, 0.022, 0.36, 1600, 1, out);                                                       // 탁
      tone(0.3, 0.22, 0.2, 'sine', 118, 52, out);
      tone(0.3, 1.6, 0.03, 'sine', 120, 120, out);                                                 // 켜진 뒤 남는 전기음
      tone(0.3, 1.2, 0.012, 'sine', 240, 240, out);
    },
    tapeFly() {                                                                                    // 05 카세트가 도크로 날아감: 공기를 가르며 멀어지는 소리(멀어질수록 낮아짐)
      hiss(0, 1.2, 0.13, 'bandpass', 900, 320, 0.7);
      hiss(0.04, 0.5, 0.045, 'bandpass', 2200, 1200, 1.2);
    },
    dockIn() {                                                                                     // 05 위 슬롯에 꽂힘: 플라스틱이 미끄러져 들어감 + 바닥에 턱 닿음 + 걸쇠 딸깍
      const out = wet(0.22);
      hiss(0, 0.13, 0.05, 'bandpass', 1800, 900, 1.5);
      click(0.1, 0.03, 0.32, 1200, 0.9, out);
      tone(0.1, 0.22, 0.2, 'sine', 140, 54, out);
      click(0.2, 0.02, 0.17, 2700, 2.5, out);
      tone(0.2, 0.1, 0.03, 'sine', 560, 500, out);
    },
    dockReel() {                                                                                   // 05 도크 안에서 릴이 돌기 시작: 모터가 올라오는 낮은 소리 + 테이프가 스치는 소리
      const out = wet(0.15);
      tone(0, 2.8, 0.03, 'triangle', 38, 92, out);
      tone(0, 2.8, 0.008, 'triangle', 76, 184, out);
      hiss(0.1, 2.7, 0.022, 'bandpass', 600, 1500, 1.2);
    },
    screenOn() {                                                                                   // 05 렌즈에서 빛 화면이 켜짐: 낮게 툭 + 빛이 벌어지는 공기 소리
      const out = wet(0.35);
      tone(0, 0.28, 0.18, 'sine', 96, 58, out);
      hiss(0, 0.7, 0.1, 'bandpass', 500, 2600, 0.9);
      hiss(0.05, 0.9, 0.02, 'highpass', 5000, 7000);
    },
    screenGrow() { swell(0, 1.55, 0.1, 220, 1500, 52); },                                          // 05 빛 화면이 커져 화면을 덮음: 점점 부풀다가 흰 화면에서 끊김(바로 곡이 시작됨)
    // ── 06 게임 ──
    screenOff() {                                                                                  // 빛 화면이 가는 선으로 접히며 꺼짐: 빛이 오므라드는 공기 소리 + 끝에 낮게 툭
      const out = wet(0.35);
      hiss(0, 0.5, 0.085, 'bandpass', 2400, 420, 0.9);
      hiss(0, 0.35, 0.016, 'highpass', 6500, 4500);
      tone(0.4, 0.3, 0.14, 'sine', 84, 50, out);
    },
    deckOn() {                                                                                     // TV 밑 게임기에 불이 들어옴: 릴레이 딸깍 + 낮은 전원음이 올라와 잦아듦
      const out = wet(0.3);
      click(0, 0.02, 0.3, 2100, 1.4, out);
      tone(0, 0.16, 0.16, 'sine', 130, 62, out);
      tone(0.03, 1.3, 0.028, 'sine', 100, 100, out);
      tone(0.03, 1.0, 0.01, 'sine', 200, 200, out);
      hiss(0.05, 0.9, 0.014, 'bandpass', 900, 1500, 0.8);
    },
    caseIn() {                                                                                     // 케이스 셋이 옆에서 흘러 들어옴: 낮게 공기를 가르는 소리
      hiss(0, 1.1, 0.2, 'bandpass', 260, 820, 0.7);
      hiss(0.15, 0.7, 0.05, 'bandpass', 1400, 2200, 1.1);
    },
    caseSwipe() {                                                                                  // 표지를 넘김(휙): 짧게 스치는 바람 + 플라스틱이 살짝 닿는 소리
      const out = wet(0.2);
      hiss(0, 0.24, 0.24, 'bandpass', 700, 2400, 0.8);
      click(0.2, 0.014, 0.18, 1900, 1.6, out);
    },
    caseTurn() {                                                                                   // 케이스가 도는 소리(슥)
      hiss(0, 0.26, 0.14, 'bandpass', 1500, 650, 1);
    },
    caseSnap() {                                                                                   // 한 면에 붙음(톡)
      const out = wet(0.22);
      click(0, 0.016, 0.36, 1500, 1.5, out);
      tone(0, 0.07, 0.12, 'sine', 190, 110, out);
    },
    casePick() {                                                                                   // 검지로 고름: 낮게 눌리는 툭 + 작은 딸깍
      const out = wet(0.3);
      tone(0, 0.16, 0.16, 'sine', 170, 82, out);
      click(0, 0.02, 0.18, 1200, 1.2, out);
    },
    caseOpen() {                                                                                   // 표지가 열림(딸깍): 잠금쇠가 풀리고 뚜껑이 젖혀짐
      const out = wet(0.28);
      click(0, 0.018, 0.3, 2700, 2.4, out);
      click(0.05, 0.026, 0.24, 1300, 1.1, out);
      tone(0.05, 0.1, 0.06, 'sine', 240, 150, out);
      hiss(0.08, 0.4, 0.022, 'bandpass', 500, 900, 1.2);
    },
    chipOut() {                                                                                    // 카트리지가 받침에서 빠져나옴: 플라스틱이 미끄러지는 소리 + 톡
      const out = wet(0.2);
      hiss(0, 0.2, 0.1, 'bandpass', 1700, 2700, 1.5);
      click(0.02, 0.014, 0.3, 2300, 2, out);
    },
    chipFly() {                                                                                    // 카트리지가 눕혀지며 게임기로 날아감
      hiss(0, 0.9, 0.16, 'bandpass', 850, 340, 0.7);
      hiss(0.05, 0.4, 0.05, 'bandpass', 2100, 1300, 1.2);
    },
    chipIn() {                                                                                     // 슬롯에 꽂힘(철컥): 미끄러져 들어감 + 단자가 턱 물림 + 잠금 탭 딸깍
      const out = wet(0.25);
      hiss(0, 0.12, 0.05, 'bandpass', 1900, 1000, 1.5);
      click(0.1, 0.03, 0.36, 1100, 0.9, out);
      tone(0.1, 0.2, 0.22, 'sine', 150, 56, out);
      tone(0.1, 0.07, 0.03, 'triangle', 430, 380, out);
      click(0.19, 0.018, 0.2, 2800, 2.6, out);
    },
    tvOn() {                                                                                       // TV가 켜짐: 탁 + 자석이 웅 하고 떨렸다 잦아듦 + 아주 높은 고주파(03 CRT보다 작게)
      const out = wet(0.25);
      click(0, 0.02, 0.22, 1800, 1, out);
      tone(0, 0.28, 0.18, 'sine', 115, 48, out);
      const o = ac.createOscillator(), wob = ac.createOscillator(), depth = ac.createGain(), g = ac.createGain(), low = ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 100; wob.frequency.value = 12; depth.gain.value = 0.03;
      low.type = 'lowpass'; low.frequency.value = 400;
      g.gain.setValueAtTime(0.06, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.8);
      wob.connect(depth).connect(g.gain);
      o.connect(low).connect(g).connect(out);
      o.start(t0 + 0.02); wob.start(t0 + 0.02); o.stop(t0 + 0.85); wob.stop(t0 + 0.85);
      tone(0.05, 0.9, 0.004, 'sine', 9000, 14000);
      hiss(0.03, 0.3, 0.022, 'highpass', 4500);
    },
    loading() {                                                                                    // 로딩 막대가 참: 데이터를 읽는 작은 알갱이들이 조금씩 촘촘해짐
      const out = wet(0.15);
      let at = 0;
      for (let i = 0; i < 13; i++) {
        click(at, 0.012, 0.15 + 0.008 * i, 2000 + i * 70, 3, out);
        if (i % 3 === 0) tone(at, 0.03, 0.024, 'sine', 300 + i * 12, 280 + i * 12, out);
        at += 0.15 - i * 0.004;
      }
    },
    gameStart() {                                                                                  // 화면 판이 커져 게임으로: 부풀다가 낮게 쿵
      const out = wet(0.3);
      swell(0, 0.75, 0.085, 240, 1300, 58);
      tone(0.72, 0.4, 0.2, 'sine', 120, 44, out);
      click(0.72, 0.03, 0.16, 900, 0.9, out);
    },
    // ── 06 → 07 넘어가기 ──
    tvAway() {                                                                                     // 결과 화면이 작아지며 물러남: 뒤로 빠지는 공기 소리 + 브라운관 소리가 낮아지며 멀어짐
      const out = wet(0.4);
      hiss(0, 1.3, 0.085, 'bandpass', 1500, 320, 0.8);
      tone(0, 1.1, 0.09, 'sine', 170, 62, out);
      tone(0, 0.9, 0.003, 'sine', 11000, 6000);
    },
    // ── 07 도시에 불 ──
    cityLamp() {                                                                                   // 건물 하나에 불이 들어옴: 멀리서 차단기가 탁 붙고 변압기가 낮게 웅 하다 잦아듦(건물마다 높이가 조금씩 다름)
      const out = wet(0.5), f = 62 + Math.random() * 46;
      click(0, 0.018, 0.2, 1300 + Math.random() * 900, 1.2, out);
      tone(0, 0.16, 0.09, 'sine', f * 1.7, f * 0.85, out);
      tone(0.02, 0.8, 0.016, 'sine', f * 2, f * 2, out);
    },
    cityOn() {                                                                                     // 도시 전체가 켜짐: 큰 차단기가 쿵 붙고, 전기가 차오르는 낮은 소리가 번져 나가다 잦아듦 + 멀리서 여기저기 불이 붙는 딸깍
      const out = wet(0.55);
      click(0, 0.03, 0.4, 800, 0.8, out);
      tone(0, 0.5, 0.2, 'sine', 96, 40, out);
      hiss(0.02, 2.4, 0.026, 'bandpass', 260, 1300, 0.7);
      tone(0.05, 2.8, 0.028, 'sine', 60, 60, out);
      tone(0.05, 2.3, 0.012, 'sine', 120, 120, out);
      tone(0.05, 1.8, 0.007, 'sine', 240, 240, out);
      for (let i = 0; i < 14; i++) click(0.12 + Math.random() * 1.2, 0.014, 0.04 + Math.random() * 0.05, 1300 + Math.random() * 1700, 1.4, out);
    },
    // ── 07 → 08 하늘로 오르기 ──
    skyRise() {                                                                                    // 카메라가 도시 위로 크게 오름: 낮은 바람이 천천히 부풀었다가 높아지며 잦아듦
      const src = ac.createBufferSource(), n = Math.ceil(ac.sampleRate * 3.6), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      src.buffer = buf;
      const band = ac.createBiquadFilter(), g = ac.createGain();
      band.type = 'bandpass'; band.Q.value = 0.6;
      band.frequency.setValueAtTime(190, t0); band.frequency.exponentialRampToValueAtTime(620, t0 + 1.6); band.frequency.exponentialRampToValueAtTime(950, t0 + 3.6);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.085, t0 + 1.3); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.6);
      src.connect(band).connect(g).connect(wet(0.2));
      src.start(t0);
    },
    fireUp(pan = 0, k = 1) {                                                                       // 폭죽이 올라감: 멀리서 가늘게 솟는 공기 소리
      hiss(0, 0.8, 0.06 * k, 'bandpass', 600, 1900, 3, side(pan, 0.4));
    },
    fireBurst(pan = 0, k = 1) {                                                                    // 폭죽이 터짐: 터지는 순간 + 낮은 펑 + 퍼져 나가는 공기 + 타닥타닥 잦아드는 불티
      const out = side(pan, 0.6);
      click(0, 0.05, 0.26 * k, 420, 0.6, out);
      tone(0, 0.5, 0.15 * k, 'sine', 110, 36, out);
      hiss(0.01, 1.0, 0.03 * k, 'lowpass', 1600, 400, 0.7, out);
      for (let i = 0; i < 22; i++) { const r = Math.random(); click(0.18 + r, 0.012, 0.045 * k * (1 - r * 0.7) * (0.4 + 0.6 * Math.random()), 2800 + Math.random() * 4200, 3, out); }
    },
    // ── 08 끝 화면 ──
    logoOn() {                                                                                     // 로고가 켜짐: 네온 간판의 차단기가 탁 붙고, 형광등처럼 두 번 떨다가 낮은 웅 소리로 붙어 잦아듦
      const out = wet(0.5);
      click(0, 0.02, 0.22, 1500, 1.2, out);
      click(0.07, 0.012, 0.08, 2600, 2, out);
      click(0.38, 0.014, 0.12, 2200, 2, out);
      tone(0.07, 0.1, 0.03, 'sine', 120, 120, out);
      tone(0.38, 0.16, 0.04, 'sine', 120, 120, out);
      tone(0.72, 1.9, 0.05, 'sine', 60, 60, out);
      tone(0.72, 1.5, 0.022, 'sine', 120, 120, out);
      tone(0.72, 1.1, 0.008, 'sine', 240, 240, out);
      hiss(0.7, 1.4, 0.014, 'bandpass', 900, 2600, 0.7, out);
    },
    cityOff(span = 3) {                                                                            // 도시 불이 바깥부터 꺼짐: 멀리서 차단기가 여기저기 탁탁 떨어지고, 깔려 있던 전기 소리가 낮아지며 잦아듦. 끝에 큰 차단기 하나
      const out = wet(0.55);
      tone(0, span + 0.4, 0.03, 'sine', 62, 34, out);
      tone(0, span, 0.012, 'sine', 124, 68, out);
      hiss(0, span, 0.022, 'bandpass', 1200, 240, 0.7);
      for (let i = 0; i < 26; i++) { const r = Math.random(); click(r * span * 0.95, 0.014, 0.035 + 0.06 * r * Math.random(), 1100 + Math.random() * 1500, 1.4, side((Math.random() * 2 - 1) * (1 - r * 0.8), 0.5)); }   // 바깥(양옆)에서 가운데로 모여 든다
      click(span, 0.03, 0.3, 700, 0.8, out);
      tone(span, 0.45, 0.14, 'sine', 90, 38, out);
    },
    ding() {                                                                                       // 안내 손이 나타날 때 작은 "띵" 하나
      const out = wet(0.4);
      tone(0, 0.7, 0.035, 'sine', 1318.5, 1318.5, out);
      tone(0, 0.45, 0.012, 'sine', 2637, 2637, out);
    },
  };
  sounds[name](...how);
}
