import api from './meadow.py?raw';

export type Frame = {
  name: string; x: number; y: number; stars: [number, number][];
  score: number; remaining: number; message: string;
};
export const demo: Frame = {
  name: '狐狸', x: 320, y: 192, score: 0, remaining: 45, message: '',
  stars: [[140, 91], [393, 84], [529, 222], [235, 298], [96, 235]],
};
type Events = { draw: (frame: Frame) => void; fail: (text: string) => void; log: (text: string) => void };

export function play(code: string, events: Events) {
  const worker = new Worker('/game-worker.js', { type: 'module' });
  const keys = new Set<string>();
  let last = 0, elapsed = 0, fraction = 0, raf = 0;
  let closed = false, paused = false, inFlight = true;
  let timer: ReturnType<typeof setTimeout>;
  const close = () => {
    closed = true;
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    keys.clear();
    worker.terminate();
  };
  function fail(message: string) {
    close();
    events.fail(message);
  }
  function guard(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(() => fail(ms === 60000 ? 'Python 启动超时，请重试。' :
      '代码运行时间过长。update() 会自动重复执行，检查有没有停不下来的循环。'), ms);
  }
  // Fixed 30 Hz simulation, with at most one outstanding message. Wall time
  // drives the clock independently of the browser's animation frame rate.
  function tick(now: number) {
    if (closed || paused) return;
    const delta = Math.max(0, now - last) / 1000;
    last = now;
    elapsed += delta;
    fraction += delta * 30;
    if (!inFlight && fraction >= 1) {
      const steps = Math.min(4, Math.floor(fraction));
      fraction %= 1;
      inFlight = true;
      guard(3000);
      worker.postMessage({ type: 'tick', keys: [...keys].join(' '), steps, elapsed });
    }
    raf = requestAnimationFrame(tick);
  }
  worker.onmessage = ({data}) => {
    if (closed) return;
    if (data.type === 'log') return events.log(data.text);
    if (data.type === 'loaded') return guard(3000);
    if (data.type === 'error') return fail(data.text);
    if (data.type !== 'frame') return;
    clearTimeout(timer);
    inFlight = false;
    if (!last) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    if (data.state.remaining === 0) close();
    events.draw(data.state);
  };
  worker.onerror = event => fail(event.message || '游戏启动失败，请刷新后重试。');
  guard(60000);
  worker.postMessage({ type: 'start', api, code });
  return { close, keys, pause(value: boolean) {
    if (closed || value === paused) return;
    paused = value;
    keys.clear();
    cancelAnimationFrame(raf);
    if (!paused) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }};
}
