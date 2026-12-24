import { useCallback, useEffect, useRef, useState } from 'react';

export const buttons = ['left', 'right', 'middle', 'side1', 'side2'];
export const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const serialOptions = { dataBits: 8, stopBits: 1, parity: 'none' };
const emptyStats = { sent: 0, received: 0, baud: null, since: null };

async function open(session, baudRate) {
  await session.port.open({ ...serialOptions, baudRate });
  session.open = true;
  session.writer = session.port.writable.getWriter();
  session.reader = session.port.readable.getReader();
}

async function close(session) {
  const { reader, writer, port } = session;
  if (reader) {
    try { await reader.cancel(); } catch { /* Already unplugged */ }
    reader.releaseLock();
    session.reader = null;
  }
  writer?.releaseLock();
  session.writer = null;
  if (session.open) {
    await port.close();
    session.open = false;
  }
}

// The version response may arrive in several USB packets.
async function probe(session) {
  const request = new TextEncoder().encode('km.version()\r');
  await session.writer.write(request);
  const decoder = new TextDecoder();
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(resolve, 300); });
  let reply = '';
  let received = 0;
  try {
    while (!reply.includes('km.MAKCU')) {
      const packet = await Promise.race([session.reader.read(), timeout]);
      if (!packet || packet.done) break;
      reply += decoder.decode(packet.value, { stream: true });
      received += packet.value.length;
    }
    return { reply, received, sent: request.length };
  } finally {
    clearTimeout(timer);
  }
}

export function useSerial(log, t) {
  const current = useRef(null);
  const [status, setStatus] = useState('offline');
  const [version, setVersion] = useState('3.0');
  const [stats, setStats] = useState(emptyStats);
  const [mask, setMask] = useState(0);
  const [presses, setPresses] = useState(() => buttons.map(() => 0));
  const [error, setError] = useState('');

  useEffect(() => () => {
    const session = current.current;
    current.current = null;
    if (session?.ready) close(session).catch(() => {});
  }, []);

  const disconnect = useCallback(async (reason) => {
    const session = current.current;
    if (!session) return;
    current.current = null;
    setStatus('closing');
    setMask(0);
    setStats(emptyStats);
    try {
      await close(session);
    } catch (err) {
      reason = reason || err;
    }
    if (reason && reason.name !== 'NotFoundError') {
      log('ERR', reason.message);
      setError(reason.message);
    } else {
      log('SYS', reason ? t('已取消选择串口', 'Port selection canceled') : t('设备已断开', 'Device disconnected'));
    }
    setStatus('offline');
  }, [log, t]);

  async function listen(session) {
    const decoder = new TextDecoder();
    let lastMask = 0;
    // Count transitions before React batches updates. A single USB packet
    // can contain both press and release, or several clicks.
    function isText(byte) {
      if (byte > 31 || byte === 13 || byte === 10) return true;
      if (byte !== lastMask) {
        const down = byte & ~lastMask;
        buttons.forEach((name, i) => {
          if (down & (1 << i)) log('BTN', name.toUpperCase());
        });
        if (down) setPresses(prev => prev.map((n, i) => n + ((down >> i) & 1)));
        lastMask = byte;
        setMask(byte);
      }
      return false;
    }
    try {
      while (session === current.current) {
        const { value, done } = await session.reader.read();
        if (session !== current.current) return;
        if (done) throw new Error(t('串口已关闭', 'Serial port closed'));
        setStats(s => ({ ...s, received: s.received + value.length }));
        const text = version === '3.2' ? value.filter(isText) : value;
        const reply = decoder.decode(text, { stream: true }).trim();
        if (reply) log('RX', reply);
      }
    } catch (err) {
      if (current.current === session) await disconnect(err);
    }
  }

  async function connect() {
    if (current.current) return;
    if (!navigator.serial) {
      const message = t('请使用桌面版 Chrome 或 Edge，通过 HTTPS 或 localhost 打开。', 'Use desktop Chrome or Edge on HTTPS or localhost.');
      setError(message);
      log('ERR', message);
      return;
    }
    const session = {};
    current.current = session;
    setError('');
    setStatus('opening');
    try {
      session.port = await navigator.serial.requestPort();
      if (current.current !== session) return;
      let baud = 115200;
      await open(session, baud);
      const { reply, sent, received } = await probe(session);
      let totalSent = sent;
      if (reply.includes('km.MAKCU')) {
        log('RX', reply.trim());
      } else {
        await close(session);
        await delay(100);
        baud = 4000000;
        await open(session, baud);
      }
      if (version === '3.2') {
        const enable = new TextEncoder().encode('km.buttons(1)\r');
        await session.writer.write(enable);
        totalSent += enable.length;
        log('SYS', t('已开启按键监听', 'Button reporting enabled'));
      }
      if (session !== current.current) return;
      session.ready = true;
      setStats({ baud, sent: totalSent, received, since: Date.now() });
      setStatus('online');
      log('SYS', t('设备已连接', 'Device connected') + ' · ' + baud + ' baud');
      listen(session);
    } catch (err) {
      if (current.current === session) await disconnect(err);
    } finally {
      if (!session.ready && session.open) await close(session).catch(() => {});
    }
  }

  // Bind a sequence to its original port, even if the user reconnects.
  const session = current.current;
  async function send(command) {
    if (!session?.ready || current.current !== session) return false;
    const data = new TextEncoder().encode(command + '\r');
    try {
      await session.writer.write(data);
      if (current.current !== session) return false;
      setStats(s => ({ ...s, sent: s.sent + data.length }));
      log('TX', command);
      return true;
    } catch (err) {
      if (current.current === session) await disconnect(err);
      return false;
    }
  }

  return {
    status, version, setVersion, stats, mask, presses, connect, disconnect, send,
    online: status === 'online', error, clearError: () => setError('')
  };
}
