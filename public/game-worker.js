// One interpreter per play session. Only one frame request is in flight.
let frame;
let logSize = 0;
function log(text) {
  if (logSize > 4000) return;
  logSize += text.length + 1;
  postMessage({ type: 'log', text: text.slice(0, 4000) });
}
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'start') {
      const url = '/python/pyodide.mjs';
      const { loadPyodide } = await import(/* @vite-ignore */ url);
      const py = await loadPyodide({ indexURL: '/python/', stdLibURL: '/python/stdlib.data',
        stdout: log, stderr: log, stdin: () => undefined });
      py.FS.writeFile('meadow.py', data.api);
      py.runPython('import meadow');
      postMessage({ type: 'loaded' });
      py.runPython(data.code, { filename: '星星收集者.py' });
      frame = py.runPython('lambda keys, steps, elapsed: meadow._frame(globals(), keys, steps, elapsed)');
    }
    const state = JSON.parse(frame(data.keys || '', data.steps || 0, data.elapsed || 0));
    postMessage({ type: 'frame', state });
  } catch (e) {
    postMessage({ type: 'error', text: String(e).slice(-5000) });
  }
};
