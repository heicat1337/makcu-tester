import { useEffect, useRef, useState } from 'react';
import { CircleHelp, Crosshair, Gauge, Maximize, Minimize, Mouse, Play, RotateCcw, Square } from 'lucide-react';
import { buttons, delay } from './useSerial';
import MouseDiagram from './MouseDiagram';

const modes = ['buttons', 'aim', 'benchmark'];
const icons = [Mouse, Crosshair, Gauge];
const totals = [buttons.length, 20, 100];
const initialCounts = buttons.map(() => 0);
function point() {
  let x = Math.random() * .78 + .11;
  const y = Math.random() * .74 + .13;
  if (Math.hypot(x - .5, y - .5) < .16) x += x < .5 ? -.16 : .16;
  return { x, y };
}

function Aim({ target, shoot, t }) {
  return (
    <button className="aim" onClick={shoot} disabled={!target} aria-label={t('点击中心', 'Click the center')}>
      <span className="reticle"><Crosshair size={40}/></span>
      {target && <span className="target" style={{ left: target.x * 100 + '%', top: target.y * 100 + '%' }}/>}
    </button>
  );
}

function Benchmark({ progress, result, t }) {
  return (
    <div className="benchmark">
      <svg viewBox="0 0 200 160" aria-hidden="true">
        <path d="M35 152 A84 84 0 1 1 165 152" pathLength="100"/>
        <path d="M35 152 A84 84 0 1 1 165 152" pathLength="100" strokeDasharray={progress + ' 100'}/>
      </svg>
      <strong>{result ? result.rate : progress}</strong>
      <span>{result ? t('次 / 秒', 'clicks / sec') : t('共 100 次', 'of 100 clicks')}</span>
      {result && <small>100 {t('次点击', 'clicks')} · {result.duration} s</small>}
    </div>
  );
}

export default function TestPanel({ serial, log, running, setRunning, t }) {
  const { online, send, mask, presses, version } = serial;
  const [mode, setMode] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [progress, setProgress] = useState(0);
  const [counts, setCounts] = useState(initialCounts);
  const [pressed, setPressed] = useState(0);
  const [target, setTarget] = useState(null);
  const [result, setResult] = useState(null);
  const task = useRef(null);
  const previousPresses = useRef(presses);
  const names = t(['按键测试', '瞄准测试', '性能测试'], ['Button test', 'Aim test', 'Benchmark']);
  const hints = t(
    ['点击测试区检查按键，连接设备可自动测试', '从中心移动并点击 20 个随机目标', '连续点击中键 100 次，测量点击速率'],
    ['Press mouse buttons here or connect for an automatic test', 'Move from the center to 20 random targets', 'Measure the rate of 100 middle clicks']
  );
  const fromDevice = online && version === '3.2';

  useEffect(() => {
    const previous = previousPresses.current;
    previousPresses.current = presses;
    if (!running && mode === 0 && previous !== presses) {
      setCounts(values => values.map((n, i) => n + presses[i] - previous[i]));
    }
  }, [presses, mode, running]);

  useEffect(() => {
    if (!online) {
      task.current = null;
      setRunning(false);
      setTarget(null);
      setPressed(0);
    }
  }, [online, setRunning]);

  useEffect(() => {
    function escape(event) {
      if (event.key === 'Escape') setExpanded(false);
    }
    function release(event) { if (!task.current) setPressed(event.buttons || 0); }
    window.addEventListener('mouseup', release);
    window.addEventListener('blur', release);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('mouseup', release);
      window.removeEventListener('blur', release);
      window.removeEventListener('keydown', escape);
    };
  }, []);

  const recordPress = event => {
    if (mode !== 0 || running || event.button > 4) return;
    event.preventDefault();
    if (fromDevice) return;
    const index = [0, 2, 1, 3, 4][event.button];
    setPressed(event.buttons || (1 << index));
    setCounts(values => values.map((n, i) => i === index ? n + 1 : n));
  };

  function reset(nextMode = mode) {
    setMode(nextMode);
    if (mode === nextMode) setCounts(initialCounts);
    setProgress(0);
    setResult(null);
    setPressed(0);
  }

  function finish(job) {
    if (task.current !== job) return;
    log('SYS', names[mode] + (job.stop ? t('已停止', ' stopped') : t('已完成', ' complete')));
    setTarget(null);
    setPressed(0);
    setRunning(false);
    task.current = null;
  }

  function stop() {
    const job = task.current;
    if (!job) return;
    job.stop = true;
    // Finish each press/release pair before stopping.
    if (mode === 1 && !job.busy) finish(job);
  }

  async function click(name, duration) {
    if (!await send('km.' + name + '(1)')) return false;
    await delay(duration);
    return send('km.' + name + '(0)');
  }

  async function start() {
    if (!online || task.current) return;
    reset();
    const job = { stop: false, busy: false };
    task.current = job;
    setRunning(true);
    log('SYS', names[mode] + t('开始', ' started'));
    if (mode === 1) {
      setTarget(point());
      return;
    }
    const startTime = performance.now();
    for (let i = 0; i < totals[mode]; i++) {
      if (job.stop || task.current !== job) break;
      if (mode === 0) {
        setPressed(1 << i);
        if (!await click(buttons[i], 50)) return;
        setCounts(values => values.map((n, j) => i === j ? n + 1 : n));
      } else if (!await click('middle', 1)) return;
      setProgress(i + 1);
      await delay(mode === 0 ? 300 : 1);
    }
    if (task.current !== job) return;
    if (mode === 2 && !job.stop) {
      const seconds = (performance.now() - startTime) / 1000;
      const rate = (100 / seconds).toFixed(1);
      const duration = seconds.toFixed(2);
      setResult({ rate, duration });
      log('SYS', '100 clicks · ' + duration + ' s · ' + rate + ' clicks/s');
    }
    finish(job);
  }

  async function shoot(event) {
    const job = task.current;
    if (!job || job.busy || !target) return;
    job.busy = true;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    const dx = Math.round(width * (target.x - .5));
    const dy = Math.round(height * (target.y - .5));
    if (!await send('km.move(' + dx + ',' + dy + ')')) return;
    await delay(100);
    if (!await click('left', 50)) return;
    if (!await send('km.move(' + -dx + ',' + -dy + ')')) return;
    if (version === '3.2') await delay(50);
    if (task.current !== job) return;
    job.busy = false;
    const next = progress + 1;
    log('SYS', t('目标 ', 'Target ') + next + ' / 20');
    setProgress(next);
    if (next === 20 || job.stop) finish(job);
    else setTarget(point());
  }

  const expandLabel = expanded ? t('退出全屏', 'Exit full screen') : t('全屏', 'Full screen');
  const testHint = mode === 0 && online ? t('在测试区域内按下鼠标按键', 'Press mouse buttons in the test area') : hints[mode];
  const startLabel = mode === 0 ? t('自动测试', 'Auto test') : t('开始测试', 'Start test');
  return (
    <section className={'panel testing ' + (expanded ? 'expanded' : '')}>
      <div className="panel-head">
        <div className="tabs">
          {modes.map((id, i) => {
            const Icon = icons[i];
            return <button key={id} aria-pressed={mode === i} disabled={running && mode !== i}
              onClick={() => { if (mode !== i) reset(i); }}>
              <Icon size={18}/>{names[i]}
            </button>;
          })}
        </div>
        <button className="icon" onClick={() => setExpanded(!expanded)} aria-label={expandLabel} title={expandLabel}>
          {expanded ? <Minimize/> : <Maximize/>}
        </button>
      </div>
      <div className="stage" onMouseDown={recordPress} onContextMenu={e => e.preventDefault()}
        onAuxClick={e => e.preventDefault()}>
        <div className="corners" aria-hidden="true"><i/><i/><i/><i/></div>
        {mode === 0 && <MouseDiagram counts={counts} mask={running ? pressed : pressed | mask} t={t}/>}
        {mode === 1 && <Aim target={target} shoot={shoot} t={t}/>}
        {mode === 2 && <Benchmark progress={progress} result={result} t={t}/>}
      </div>
      <div className="test-actions">
        <div className="hint">
          {running || progress ? <>
            <strong>{progress} / {totals[mode]}</strong>
            {running ? (mode === 1 ? t('点击中心十字准星', 'Click the center crosshair') : t('正在测试…', 'Running…'))
              : (progress === totals[mode] ? t('测试完成', 'Complete') : t('已停止', 'Stopped'))}
          </> : <><CircleHelp size={16}/>{testHint}</>}
        </div>
        <button className="icon reset" disabled={running} aria-label={t('重置', 'Reset')} title={t('重置', 'Reset')} onClick={() => reset()}><RotateCcw/></button>
        {/* Keep Stop away from the pointer when the device generates a left click. */}
        <button className={running && mode === 0 ? 'run stopping' : 'run'} onClick={running ? stop : start} disabled={!online}
          title={!online ? t('请先连接设备', 'Connect a device first') : undefined}>
          {running ? <Square size={15}/> : <Play size={16}/>}
          {running ? t('停止测试', 'Stop') : startLabel}
        </button>
      </div>
    </section>
  );
}
