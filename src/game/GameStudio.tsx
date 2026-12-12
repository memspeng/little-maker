import { pythonPunctuationError } from '../punctuation';
import { useEffect, useRef, useState } from 'react';
import { Editor } from '../Editor';
import { lessons } from './lessons';
import { demo, play, type Frame } from './session';
import starter from './starter.py?raw';
import './studio.css';

type Project = { title: string; code: string; step: number; completed: number[]; versions: { time: string; code: string }[] };
const key = 'little-maker-v3:meadow';
function read(): Project {
  try {
    const p = JSON.parse(localStorage.getItem(key) || 'null');
    if (p && typeof p.title === 'string' && typeof p.code === 'string' &&
      Number.isInteger(p.step) && lessons[p.step] && Array.isArray(p.completed) && Array.isArray(p.versions)) return p;
  } catch { /* The editor can also run without local storage. */ }
  return { title: '星星收集者', code: starter, step: 0, completed: [], versions: [] };
}
function snapshot(p: Project) {
  if (p.versions[0]?.code === p.code) return p;
  const entry = { time: new Date().toLocaleString('zh-CN'), code: p.code };
  return { ...p, versions: [entry, ...p.versions].slice(0, 20) };
}
const directions: Record<string,string> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'right', ArrowLeft: 'left', Space: 'space',
};
const labels = { ready:'示例画面', loading:'正在启动 Python…', live:'游戏中', paused:'已暂停', stopped:'已停止', done:'本局结束', error:'需要修改' };
type Mode = keyof typeof labels;

function explain(error: string) {
  const punctuation = pythonPunctuationError(error);
  if (punctuation) return punctuation;
  const match = [...error.matchAll(/星星收集者\.py["']?, line (\d+)/g)].at(-1);
  const line = match ? '第 ' + match[1] + ' 行附近，' : '';
  const detail = error.trim().split('\n').at(-1) || '';
  if (detail.includes('IndentationError')) return line + '检查缩进，同一组语句要对齐。';
  if (detail.includes('SyntaxError')) return line + '检查括号、引号和行末的英文冒号。';
  if (detail.includes('NameError')) return line + '有个名字没有定义，检查变量拼写。';
  if (detail.includes('EOFError')) return '游戏里请用 pressed() 检查按键，无需 input()。';
  if (detail.includes('KeyError')) return '找不到游戏变量 ' + detail.split('KeyError:').pop() + '，检查有没有改掉它的名字。';
  return line + detail.replace('ValueError: ', '');
}

export function GameStudio() {
  const [p, save] = useState(read);
  const [stored, setStored] = useState(true);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>('ready');
  const [frame, setFrame] = useState(demo);
  const [error, setError] = useState('');
  const [log, setLog] = useState('');
  const [lastCode, setLastCode] = useState<string>();
  const [hint, setHint] = useState(0);
  const [locate, setLocate] = useState<{text:string}>();
  const [notice, setNotice] = useState('');
  const canvas = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const versions = useRef<HTMLDialogElement>(null);
  const sceneFrame = useRef(demo);
  const session = useRef<ReturnType<typeof play> | null>(null);
  const lesson = lessons[p.step];
  const playing = mode === 'live' || mode === 'paused';
  const busy = playing || mode === 'loading';
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(p)); setStored(true); }
    catch { setStored(false); }
  }, [p]);
  useEffect(() => {
    let destroy: (()=>void) | undefined;
    let gone = false;
    import('./scene').then(({createScene}) => {
      if (gone) return;
      destroy = createScene(canvas.current!, () => sceneFrame.current);
      setReady(true);
    }).catch(() => setError('画面加载失败，请重新安装项目依赖并刷新。'));
    return () => { gone = true; session.current?.close(); destroy?.(); };
  }, []);
  function pause(value: boolean) {
    session.current?.pause(value);
    setMode(value ? 'paused' : 'live');
    if (!value) stage.current?.focus({ preventScroll:true });
  }
  useEffect(() => {
    if (mode !== 'live') return;
    const blur = () => pause(true);
    const release = (e:KeyboardEvent) => session.current?.keys.delete(directions[e.code]);
    window.addEventListener('blur', blur);
    window.addEventListener('keyup', release);
    return () => {
      window.removeEventListener('blur', blur);
      window.removeEventListener('keyup', release);
    };
  }, [mode]);
  function stop() {
    session.current?.close();
    session.current = null;
    setMode('stopped');
  }
  function run() {
    session.current?.close();
    save(snapshot);
    setError(''); setNotice(''); setLog(''); setLastCode(p.code);
    setMode('loading');
    stage.current?.focus({preventScroll:true});
    let first = true;
    session.current = play(p.code, {
      draw(next: Frame) {
        sceneFrame.current = next;
        if (first) {
          first = false;
          if (document.activeElement === stage.current && document.hasFocus()) setMode('live');
          else pause(true);
        }
        if (!next.remaining) setMode('done');
        setFrame(prev => prev.x === next.x && prev.y === next.y && prev.score === next.score &&
          prev.remaining === next.remaining && prev.name === next.name && prev.stars.length === next.stars.length ? prev : next);
      },
      log: text => setLog(value => (value + text + '\n').slice(-4000)),
      fail: message => { setError(message); setMode('error'); },
    });
  }
  function choose(step: number) {
    save(v => ({...v, step}));
    setHint(0); setNotice('');
  }
  function restore(code: string) {
    stop();
    save(v => ({ ...snapshot(v), code }));
    setError(''); setLastCode(undefined); setNotice('已恢复。点「运行游戏」试试看。');
    versions.current?.close();
  }
  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([p.code], {type:'text/plain;charset=utf-8'}));
    link.download = (p.title.trim() || '星星收集者') + '.py';
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return <div className="studio">
    <header>
      <a href="#" className="back">← 返回工作台</a>
      <span className="studio-name">游戏创作室</span>
      <span className={stored ? 'saved' : 'save-error'}>{stored ? '● 已在本机保存' : '保存失败，请导出备份'}</span>
      <button onClick={() => versions.current?.showModal()}>版本记录</button>
      <button onClick={download}>导出 .py</button>
    </header>
    <main>
      <div className="studio-title">
        <div className="star-icon">★</div>
        <input aria-label="游戏名称" maxLength={32} value={p.title} onChange={e=>save({...p,title:e.target.value})}/>
        <div className="journey"><b>任务进度　{p.completed.length} / 10</b><progress max="10" value={p.completed.length}/></div>
      </div>
      <div className="studio-grid">
        <div className="play-column">
          <section className="play-card">
            <div className="hud">
              <strong><i>★</i> <span aria-label="游戏分数">{frame.score}</span> 分</strong>
              <span aria-label="角色坐标">x {Math.round(frame.x)}　y {Math.round(frame.y)}</span>
              <strong className={frame.remaining<=10?'urgent':''}>◷ <span aria-label="剩余秒数">{frame.remaining}</span> 秒</strong>
            </div>
            <div className="game-stage" ref={stage} tabIndex={0} role="application" aria-label="星星收集者游戏区"
              onBlur={()=>{if(mode==='live') pause(true);}}
              onKeyDown={e=>{
                if (mode!=='live') return;
                const direction=directions[e.code];
                if(direction){ e.preventDefault(); session.current?.keys.add(direction); }
                if(e.code==='Escape') pause(true);
              }}>
              <div ref={canvas} className="meadow"/>
              {mode==='ready' && <span className="preview-badge">示例画面</span>}
              {(mode==='loading'||mode==='paused'||mode==='done') && <div className="game-overlay">
                <div>{mode==='done' && <><strong>{frame.message}</strong><p>本局得分　{frame.score}</p></>}
                {mode==='loading' ? '正在启动 Python…' : <button className="primary" onClick={()=>mode==='paused'?pause(false):run()}>{mode==='paused'?'▶ 继续游戏':'再玩一局'}</button>}</div>
              </div>}
            </div>
            <div className="controls">
              <span role="status">{labels[mode]}</span>
              <span className="keys">← ↑ ↓ →　移动</span>
              {playing && <button onMouseDown={e=>e.preventDefault()} onClick={()=>pause(mode==='live')}>{mode==='live'?'暂停':'继续'}</button>}
              {busy && <button onMouseDown={e=>e.preventDefault()} onClick={stop}>停止</button>}
              <button className="primary" disabled={!ready||mode==='loading'} onMouseDown={e=>e.preventDefault()} onClick={run}>{playing?'重新运行':'▶ 运行游戏'}</button>
            </div>
            {lastCode!==undefined && lastCode!==p.code && <div className="update-note">代码改好后，重新运行就能看到变化。</div>}
            {error && <div className="error" role="alert"><strong>{explain(error)}</strong><details><summary>查看原始报错</summary><pre>{error}</pre></details></div>}
            {log && <details className="game-log"><summary>查看 print 输出</summary><pre>{log}</pre></details>}
          </section>
          <section className="lesson-card">
            <nav aria-label="游戏任务">{lessons.map(([title],i)=><button key={i} title={title} aria-label={'任务 '+(i+1)+' '+title} aria-current={i===p.step?'step':undefined}
              className={p.completed.includes(i)?'complete':''} onClick={()=>choose(i)}>{p.completed.includes(i)?'✓':i+1}</button>)}</nav>
            <div className="lesson-title"><h2>{lesson[0]}</h2>
              <button onClick={()=>{
                if(p.code.includes(lesson[2])) {setLocate({text:lesson[2]});setNotice('');}
                else setNotice('没有找到 '+lesson[2]+'，可以对照提示检查修改过的代码。');
              }}>定位代码 ↗</button></div>
            <p>{lesson[1]}</p>
            <div className="lesson-actions">
              <button className="help" onClick={()=>setHint(h=>h===3?0:h+1)}>{hint===3?'收起提示':'提示 '+(hint+1)+' / 3'}</button>
              <button onClick={()=>{
                save(v=>({...v,completed:[...new Set([...v.completed,v.step])]}));
                setNotice('已记录自查。'+(p.step===9?'把你的特别版演示给家人吧！':'可以试试下一个任务了。'));
              }} disabled={p.completed.includes(p.step)}>{p.completed.includes(p.step)?'✓ 已完成':'自查完成'}</button>
              {p.step<9 && <button className="next" onClick={()=>choose(p.step+1)}>下一步 →</button>}
            </div>
            {hint>0 && <div className="clues">{lesson.slice(3,3+hint).map((text,i)=><pre key={i}>{text}</pre>)}</div>}
            <p className="check-line">自查目标　{lesson[6]}</p>
            {notice && <p className="feedback" aria-live="polite">{notice}</p>}
          </section>
        </div>
        <section className="code-panel game-code">
          <div className="panel-heading"><strong><span className="file-icon">Py</span> 星星收集者.py</strong><span>Python</span></div>
          <Editor code={p.code} language="python" locate={locate} onChange={code=>save(v=>v.code===code?v:{...v,code})}/>
          <div className="editor-footer"><span>改一处，运行看看。</span>
            <label>导入 .py<input hidden type="file" accept=".py" onChange={async e=>{
              const file=e.target.files?.[0]; e.target.value='';
              if(!file) return;
              if(file.size>100000) {setNotice('文件太大，请选择小于 100 KB 的游戏代码。');return;}
              restore(await file.text());
            }}/></label>
          </div>
        </section>
      </div>
    </main>
    <dialog ref={versions} className="modal game-history">
      <div className="panel-heading"><h2>游戏版本记录</h2><button onClick={()=>versions.current?.close()}>关闭</button></div>
      <p>运行前会保存代码，最多保留 20 份。恢复前也会备份当前代码。</p>
      <div className="versions">{p.versions.map((v,i)=><div key={i}>{v.time}<button onClick={()=>restore(v.code)}>恢复</button></div>)}</div>
      <button onClick={()=>restore(starter)}>重新载入起始代码</button>
    </dialog>
  </div>;
}
