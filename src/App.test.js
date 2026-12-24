import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TextDecoder, TextEncoder } from 'util';
import App from './App';

const button = name => screen.getByRole('button', { name });
const encode = text => new TextEncoder().encode(text);

function mockPort(packets) {
  let pending;
  const reader = {
    read: jest.fn(async () => {
      if (packets.length) return { value: packets.shift() };
      return new Promise(resolve => { pending = resolve; });
    }),
    cancel: jest.fn(async () => pending?.({ done: true })),
    releaseLock: jest.fn()
  };
  const writer = { write: jest.fn(), releaseLock: jest.fn() };
  const port = {
    open: jest.fn(), close: jest.fn(),
    readable: { getReader: () => reader },
    writable: { getWriter: () => writer }
  };
  navigator.serial = { requestPort: async () => port };
  return { port, reader, writer };
}

beforeEach(() => {
  Object.assign(global, { TextEncoder, TextDecoder });
  localStorage.clear();
});
afterEach(() => { delete navigator.serial; });

test('manual button testing, reset and unsupported-browser guidance work offline', () => {
  render(<App/>);
  expect(button('自动测试')).toBeDisabled();
  fireEvent.mouseDown(screen.getByText('左键'), { button: 0, buttons: 1 });
  expect(within(screen.getByText('左键')).getByText('1')).toBeVisible();
  fireEvent.click(button('重置'));
  expect(within(screen.getByText('左键')).getByText('0')).toBeVisible();
  fireEvent.click(button('连接设备'));
  expect(screen.getByRole('alert')).toHaveTextContent('Chrome');
});

test('3.0 keeps reading after the split handshake and releases both locks on disconnect', async () => {
  const { port, writer, reader } = mockPort([encode('km.'), encode('MAKCU'), encode('ready')]);
  render(<App/>);
  fireEvent.click(button('连接设备'));
  expect(await screen.findByText('ready')).toBeVisible();
  expect(port.open).toHaveBeenCalledWith({ baudRate: 115200, dataBits: 8, stopBits: 1, parity: 'none' });
  const field = screen.getByRole('textbox');
  fireEvent.change(field, { target: { value: ' km.version() ' } });
  fireEvent.click(button('发送'));
  await waitFor(() => expect(field).toHaveValue(''));
  expect(writer.write).toHaveBeenLastCalledWith(encode('km.version()\r'));
  fireEvent.click(button('断开设备'));
  await screen.findByText('未连接');
  expect(reader.cancel).toHaveBeenCalledTimes(1);
  expect(reader.releaseLock).toHaveBeenCalledTimes(1);
  expect(writer.releaseLock).toHaveBeenCalledTimes(1);
  expect(port.close).toHaveBeenCalledTimes(1);
});

test('3.2 counts quick repeated button events in a single packet', async () => {
  const { writer } = mockPort([encode('km.MAKCU'), Uint8Array.of(1, 0, 1, 0, 16, 0)]);
  render(<App/>);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '3.2' } });
  fireEvent.click(button('连接设备'));
  expect(await within(screen.getByText('左键')).findByText('2')).toBeVisible();
  expect(within(screen.getByText('侧键 2')).getByText('1')).toBeVisible();
  expect(writer.write).toHaveBeenLastCalledWith(encode('km.buttons(1)\r'));
});

test('a canceled device picker permits retrying without a connection error', async () => {
  navigator.serial = { requestPort: async () => { throw new DOMException('Canceled', 'NotFoundError'); } };
  render(<App/>);
  fireEvent.click(button('连接设备'));
  expect(await screen.findByText('已取消选择串口')).toBeVisible();
  expect(button('连接设备')).toBeEnabled();
  expect(screen.queryByRole('alert')).toBeNull();
});
