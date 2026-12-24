import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft, ArrowUpRight, BookOpen, ChevronDown, ChevronRight, Clock3, Cpu, Download,
  Languages, Moon, Plug, PlugZap, Send, Sun, Terminal, Trash2, Usb, X
} from 'lucide-react';
import { useSerial } from './useSerial';
import TestPanel from './TestPanel';

const timestamp = () => new Date().toTimeString().slice(0, 8);
const translators = { zh: (zh, en) => zh, en: (zh, en) => en };

function Header({ t, toggleLanguage, light, toggleTheme }) {
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  useEffect(() => {
    const close = e => {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !menu.current.contains(e.target))) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);
  const themeLabel = light ? t('深色模式', 'Dark mode') : t('浅色模式', 'Light mode');
  return (
    <header>
      <div className="wrap topbar">
        <div className="brand"><img src="/mark.svg" alt=""/><b>MAKCU</b><span>Tester</span></div>
        <nav>
          <div className="resources" ref={menu} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
            <button aria-expanded={open} onClick={() => setOpen(!open)} aria-label={t('工具下载', 'Downloads')}>
              <Download/><span>{t('工具下载', 'Downloads')}</span><ChevronDown size={14}/>
            </button>
            {open && <div className="dropdown" onClick={() => setOpen(false)}>
              <a href="https://www.wch.cn/download/file?id=315" download="CH343.exe" target="_blank" rel="noreferrer">CH343 {t('驱动', 'Driver')}<Download/></a>
              <a href="https://makcu.com/en/downloads/" target="_blank" rel="noreferrer">AIO Tool<ArrowUpRight/></a>
            </div>}
          </div>
          <a href="https://makcu.gitbook.io/makcu" target="_blank" rel="noreferrer" aria-label={t('使用文档', 'Docs')}>
            <BookOpen/><span>{t('使用文档', 'Docs')}</span>
          </a>
          <a href="https://discord.com/invite/tQMJMuV5" target="_blank" rel="noreferrer" aria-label="Discord">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M5 4.7A18 18 0 0 1 9 3.5L9.8 5a16 16 0 0 1 4.4 0l.8-1.5a18 18 0 0 1 4 1.2Q23 10 22.5 17.2a18 18 0 0 1-5.6 2.9l-1.3-1.9 2-1.1-.5-.4Q12 19 6.9 16.7l-.5.4 2 1.1-1.3 1.9a18 18 0 0 1-5.6-2.9Q1 10 5 4.7Zm3.4 5.6a1.9 2.3 0 1 0 0 4.6 1.9 2.3 0 1 0 0-4.6Zm7.2 0a1.9 2.3 0 1 0 0 4.6 1.9 2.3 0 1 0 0-4.6Z"/>
            </svg><span>Discord</span>
          </a>
          <i/>
          <button className="icon" title={t('English', '中文')} aria-label={t('English', '中文')} onClick={toggleLanguage}><Languages/></button>
          <button className="icon" title={themeLabel} aria-label={themeLabel} onClick={toggleTheme}>{light ? <Moon/> : <Sun/>}</button>
        </nav>
      </div>
    </header>
  );
}

function Uptime({ since }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    setSeconds(0);
    if (!since) return;
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - since) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}

function DeviceInfo({ stats, t }) {
  return (
    <section className="panel device">
      <div className="panel-head">
        <h2><Cpu/>{t('设备信息', 'Device info')}</h2>
        <span className="port"><Usb size={15}/> USB Serial</span>
      </div>
      <dl>
        <div><dt>{t('波特率', 'Baud rate')}</dt><dd>{stats.baud || t('自动', 'Auto')}</dd></div>
        <div><dt>{t('数据位', 'Data bits')}</dt><dd>8 <small>bit</small></dd></div>
        <div><dt>{t('停止位', 'Stop bits')}</dt><dd>1 <small>bit</small></dd></div>
        <div><dt><Clock3/>{t('连接时长', 'Uptime')}</dt><dd><Uptime since={stats.since}/></dd></div>
        <div><dt><ArrowUpRight className="TX"/>{t('已发送', 'Sent')}</dt><dd>{stats.sent} <small>B</small></dd></div>
        <div><dt><ArrowDownLeft className="RX"/>{t('已接收', 'Received')}</dt><dd>{stats.received} <small>B</small></dd></div>
      </dl>
    </section>
  );
}

const LogLine = memo(function LogLine({ entry, t }) {
  const { time, type, text } = entry;
  return <div><time>{time}</time><span className={type}>{type}</span><span>{Array.isArray(text) ? t(...text) : text}</span></div>;
});

function Console({ entries, clear, send, enabled, t }) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const list = useRef(null);
  const follow = useRef(true);
  const history = useRef([]);
  const cursor = useRef(0);
  const clearLabel = t('清空日志', 'Clear log');
  const saveLabel = t('导出日志', 'Export log');

  useLayoutEffect(() => {
    if (follow.current) list.current.scrollTop = list.current.scrollHeight;
  }, [entries]);

  function download() {
    const data = entries.map(({ time, type, text }) => time + ' [' + type + '] ' + (Array.isArray(text) ? t(...text) : text)).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([data], { type: 'text/plain' }));
    link.download = 'makcu-' + Date.now() + '.log';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  async function submit(event) {
    event.preventDefault();
    const command = input.trim();
    if (!enabled || sending || !command) return;
    setSending(true);
    follow.current = true;
    if (await send(command)) {
      history.current = [...history.current.slice(-49), command];
      cursor.current = history.current.length;
      setInput('');
    }
    setSending(false);
  }

  function recall(event) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const next = cursor.current + (event.key === 'ArrowUp' ? -1 : 1);
    cursor.current = Math.max(0, Math.min(next, history.current.length));
    setInput(history.current[cursor.current] || '');
  }

  return (
    <section className="panel console">
      <div className="panel-head">
        <h2><Terminal/>{t('串口终端', 'Serial terminal')}</h2>
        <button className="icon" onClick={download} title={saveLabel} aria-label={saveLabel} disabled={!entries.length}><Download/></button>
        <button className="icon" title={clearLabel} aria-label={clearLabel} disabled={!entries.length} onClick={() => { follow.current = true; clear(); }}><Trash2/></button>
      </div>
      <div className="log" role="log" ref={list} onScroll={e => {
        const el = e.currentTarget;
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 20;
      }}>
        {entries.map(entry => <LogLine key={entry.id} entry={entry} t={t}/>)}
        <i/>
      </div>
      <form onSubmit={submit}>
        <ChevronRight size={18}/>
        <input aria-label={t('串口指令', 'Serial command')} placeholder={t('输入指令…', 'Enter command…')} spellCheck="false"
          value={input} readOnly={sending} onChange={e => setInput(e.target.value)} onKeyDown={recall}/>
        <button disabled={!enabled || !input.trim() || sending} title={t('发送', 'Send')}><Send size={15}/>{t('发送', 'Send')}</button>
      </form>
    </section>
  );
}

export default function SerialConsole() {
  const [lang, setLang] = useState(() => localStorage.getItem('language') === 'en' ? 'en' : 'zh');
  const [light, setLight] = useState(() => localStorage.getItem('theme') === 'light');
  const [running, setRunning] = useState(false);
  const t = translators[lang];
  const [entries, setEntries] = useState(() => [
    { time: timestamp(), type: 'SYS', text: ['串口终端已就绪', 'Serial terminal ready'], id: 0 },
    { time: timestamp(), type: 'SYS', text: ['等待设备连接…', 'Waiting for device…'], id: 1 }
  ]);
  const sequence = useRef(2);
  const log = useCallback((type, text) => {
    const entry = { time: timestamp(), type, text, id: sequence.current++ };
    setEntries(prev => [...prev.slice(-999), entry]);
  }, []);
  const serial = useSerial(log, t);
  const { online, status, version, setVersion, connect, disconnect, error, clearError } = serial;
  const busy = status === 'opening' || status === 'closing';
  const statuses = {
    offline: t('未连接', 'Disconnected'), opening: t('连接中…', 'Connecting…'),
    online: t('已连接', 'Connected'), closing: t('断开中…', 'Disconnecting…')
  };
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    localStorage.setItem('language', lang);
    localStorage.setItem('theme', light ? 'light' : 'dark');
  }, [lang, light]);

  return (
    <div className={light ? 'app light' : 'app'}>
      <Header t={t} light={light} toggleLanguage={() => setLang(lang === 'zh' ? 'en' : 'zh')} toggleTheme={() => setLight(!light)}/>
      <main className="wrap">
        <div className="toolbar">
          <h1>{t('测试工作台', 'Test workspace')}</h1>
          <span role="status" className={'status ' + status}><i/>{statuses[status]}</span>
          <div className="controls">
            <label>{t('固件版本', 'Firmware')}
              <span className="select">
                <select disabled={status !== 'offline'} value={version} onChange={e => setVersion(e.target.value)}>
                  <option value="3.0">v3.0</option><option value="3.2">v3.2</option>
                </select><ChevronDown size={15}/>
              </span>
            </label>
            <button className={'connect' + (online ? ' connected' : '')} disabled={busy || running}
              onClick={() => online ? disconnect() : connect()}>
              {online ? <PlugZap size={18}/> : <Plug size={18}/>}
              {busy ? statuses[status] : online ? t('断开设备', 'Disconnect') : t('连接设备', 'Connect device')}
            </button>
          </div>
        </div>
        {error && <div className="error" role="alert">{error}<button className="icon" aria-label={t('关闭', 'Close')} onClick={clearError}><X/></button></div>}
        <div className="workspace">
          <TestPanel t={t} serial={serial} log={log} running={running} setRunning={setRunning}/>
          <DeviceInfo stats={serial.stats} t={t}/>
          <Console t={t} entries={entries} clear={() => setEntries([])} send={serial.send} enabled={online && !running}/>
        </div>
      </main>
      <footer className="wrap">
        <span className={navigator.serial ? 'available' : ''}><i/>{navigator.serial ? t('Web Serial 可用', 'Web Serial available') : t('Web Serial 不可用', 'Web Serial unavailable')}</span>
        <span>Made by <a href="https://github.com/bitc0de" target="_blank" rel="noreferrer">bitc0de <ArrowUpRight size={13}/></a></span>
      </footer>
    </div>
  );
}
