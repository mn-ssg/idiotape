// 웹캠 손 추적(MediaPipe Hand Landmarker · vendor/mediapipe). 카메라가 켜져 있고 손동작 장면에 왔을 때만 돈다.
// 손 자리는 거울처럼 좌우를 뒤집어 준다(내 오른손이 화면 오른쪽).
const WASM = 'vendor/mediapipe/wasm', MODEL = 'vendor/mediapipe/hand_landmarker.task';
const RATE = 1 / 24;                   // 초당 24번 찾는다
const KEEP = 0.25;                     // 손을 놓쳐도 이만큼은 잡힌 것으로 둔다(깜빡임 방지, 초)
const REACH = 1.25;                    // 손을 화면 끝까지 뻗지 않아도 닿게 가운데 기준으로 넓힘
const FINGERS = [[8, 6], [12, 10], [16, 14], [20, 18]];   // 손가락 끝 · 둘째 마디(검지 · 중지 · 약지 · 새끼)
const FACE = 0.6;                      // 손바닥(또는 손등)이 카메라를 똑바로 볼 때의 '손바닥 넓이 ÷ 손 길이²' 값(손바닥 사진으로 잰 값). 손이 옆으로 설수록 0에 가까워진다

export function createHand() {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true });
  let tracker = null, loading = false, failed = false, ranAt = 0, frameAt = -1, seenAt = -1;

  const hand = {
    video,
    seen: false,                       // 손이 잡힘
    open: false,                       // 손가락을 편 손바닥
    point: false,                      // 검지만 편 손(06 표지 고르기)
    face: 0,                           // 손이 돈 정도(06 뒷면 보기): 한쪽 면이 정면이면 +1, 옆으로 서면 0, 반대쪽 면이 정면이면 −1. 손바닥인지 손등인지는 가리지 않고, 뒤집히면 부호가 바뀐다
    x: 0.5, y: 0.5,                    // 손바닥 가운데(화면 기준 0 – 1)
    points: [],                        // 관절 21개 [x, y] · 웹캠 그림 기준 0 – 1(좌우 뒤집음)
    get live() { return !!video.srcObject && video.readyState >= 2; },   // 카메라가 켜져 그림이 들어옴
    stream(s) { video.srcObject = s || null; if (s) video.play().catch(() => {}); hand.seen = hand.open = hand.point = false; },
    screen(pt) { return [(0.5 + (pt[0] - 0.5) * REACH) * window.innerWidth, (0.5 + (pt[1] - 0.5) * REACH) * window.innerHeight]; },   // 웹캠 속 점 → 화면 px
    update,
  };

  async function load() {
    loading = true;
    try {
      const { FilesetResolver, HandLandmarker } = await import('../vendor/mediapipe/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(WASM);
      tracker = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1 });
    } catch (e) { failed = true; console.warn('손 추적을 읽지 못함', e); }
    loading = false;
  }

  // 매 프레임 부른다. now: 초 · want: 지금 손동작을 받는 장면인가(아니면 쉰다)
  function update(now, want) {
    if (!want || !hand.live) { hand.seen = hand.open = hand.point = false; return; }
    if (!tracker) { if (!loading && !failed) load(); return; }
    if (now - ranAt < RATE || video.currentTime === frameAt) return;
    ranAt = now; frameAt = video.currentTime;
    let found = null;
    try { found = tracker.detectForVideo(video, performance.now()).landmarks[0]; } catch (e) { found = null; }
    if (!found) {
      if (now - seenAt > KEEP) hand.seen = hand.open = hand.point = false;
      return;
    }
    seenAt = now;
    hand.points = found.map((p) => [1 - p.x, p.y]);
    const far = (a, b) => Math.hypot((found[a].x - found[b].x) * video.videoWidth, (found[a].y - found[b].y) * video.videoHeight);
    const out = FINGERS.map(([tip, mid]) => far(tip, 0) > far(mid, 0) * 1.12);     // 손가락 끝이 둘째 마디보다 손목에서 멀면 편 손가락
    hand.open = out.every(Boolean);
    hand.point = out[0] && out.slice(1).filter(Boolean).length <= 1;               // 검지는 펴고 나머지 셋 중 둘 넘게 접음
    // 손이 돈 정도: 손목(0) · 검지 뿌리(5) · 새끼 뿌리(17) 세 점이 화면에서 도는 방향과 넓이. 손을 뒤집으면 도는 방향이 반대가 되고, 옆으로 서면 넓이가 0이 된다
    const W = video.videoWidth, H = video.videoHeight, ax = (found[5].x - found[0].x) * W, ay = (found[5].y - found[0].y) * H, bx = (found[17].x - found[0].x) * W, by = (found[17].y - found[0].y) * H;
    const long = far(9, 0), face = Math.min(Math.max((ax * by - ay * bx) / (long * long || 1) / FACE, -1), 1);
    hand.face += (face - hand.face) * (hand.seen ? 0.5 : 1);
    let cx = 0, cy = 0;
    for (const i of [0, 5, 9, 13, 17]) { cx += hand.points[i][0] / 5; cy += hand.points[i][1] / 5; }
    const k = hand.seen ? 0.5 : 1;                                     // 떨림을 줄이려고 조금 따라감
    hand.x += (Math.min(Math.max(0.5 + (cx - 0.5) * REACH, 0), 1) - hand.x) * k;
    hand.y += (Math.min(Math.max(0.5 + (cy - 0.5) * REACH, 0), 1) - hand.y) * k;
    hand.seen = true;
  }

  return hand;
}
