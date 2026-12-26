import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

let host, root, prayers, events;
const change = (input, value) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(
    input,
    value,
  );
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
async function run(action) {
  await act(async () => {
    action();
  });
}
const button = (parent, text) =>
  Array.from(parent.querySelectorAll('button')).find(
    (b) =>
      b.textContent.trim() === text || b.getAttribute('aria-label') === text,
  );
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 40));
  });
global.ResizeObserver = class {
  observe() {}
  disconnect() {}
};

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  global.TextEncoder = require('util').TextEncoder;
  prayers = [];
  events = [];
  global.fetch = jest.fn(async (url, options = {}) => {
    const path = new URL(url).pathname;
    const rows = path.includes('prayers') ? prayers : events;
    let value = rows;
    if (path.endsWith('/login') || path.endsWith('/register'))
      value = { message: 'ok', email:'demo@example.invalid', role:'gabbai' };
    else if (path.endsWith('/synagogue'))
      value = {
        name: 'Test synagogue',
        timezone: 'Asia/Jerusalem',
        latitude: 31.78,
        longitude: 35.22,
        rite: 'ashkenazi',
      };
    else if (path === '/api/board/prayers')
      value = { date: '2026-12-17', rows: [] };
    else if (path === '/zmanim')
      value = {
        times: {
          sunset: '2026-12-17T16:30:00+02:00',
          sunrise: '2026-12-17T06:30:00+02:00',
        },
      };
    else if (path === '/shabbat') value = { items: [] };
    else if (options.method === 'DELETE') value = rows.pop();
    else if (options.body) {
      value = { ...JSON.parse(options.body), id: 1 };
      rows.splice(0, rows.length, value);
    }
    return { ok: true, json: async () => JSON.parse(JSON.stringify(value)) };
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await run(() => root.unmount());
  host.remove();
  window.history.replaceState({}, '', '/');
  jest.restoreAllMocks();
});

test('login, edit schedules, publish events, cancel and confirm deletion', async () => {
  await run(() => root.render(<App />));
  await run(() => button(host, 'כניסה').click());
  expect(host.textContent).toContain('נא למלא');
  const [email, password] = host.querySelectorAll('input');
  await run(() => {
    change(email, 'demo@example.invalid');
    change(password, 'demo');
  });
  await run(() => button(host, 'כניסה').click());
  await settle();
  for (const [kind, rows] of [
    ['תפילה', prayers],
    ['אירוע', events],
  ]) {
    if (kind === 'אירוע') await run(() => button(host, 'אירועים').click());
    await run(() => button(host, 'הוסף ' + kind).click());
    const dialog = () => document.querySelector('[role=dialog]');
    await run(() => {
      change(dialog().querySelector('input'), 'Demo');
      change(dialog().querySelector('[type=time]'), '07:00');
      if (kind === 'אירוע')
        change(dialog().querySelector('[type=date]'), '2026-12-17');
    });
    if (kind === 'תפילה') {
      await run(() => button(dialog(), 'שבת').click());
      await run(() => button(dialog(), 'ראשון').click());
    }
    await run(() => button(dialog(), 'הוסף').click());
    await settle();
    expect(rows[0].starts_at).toBe('07:00');
    if (kind === 'תפילה') expect(rows[0].weekdays).toEqual([6, 7]);
    expect(host.textContent).toContain('Demo');
    await run(() => button(host, 'עריכה').click());
    await run(() => change(dialog().querySelector('input'), 'Updated'));
    await run(() => button(dialog(), 'עדכן').click());
    await settle();
    expect(host.textContent).toContain('Updated');
    const confirm = jest
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    await run(() => button(host, 'מחיקה').click());
    expect(rows.length).toBe(1);
    await run(() => button(host, 'מחיקה').click());
    await settle();
    expect(rows.length).toBe(0);
    expect(host.textContent).not.toContain('Updated');
    confirm.mockRestore();
  }
  await run(() => button(host, 'התנתק').click());
  expect(button(host, 'כניסה')).toBeTruthy();
});

test('public board loads settings and time data without login', async () => {
  window.history.replaceState({}, '', '/display');
  await run(() => root.render(<App />));
  expect(host.querySelector('h1').textContent).toBe('Test synagogue');
  expect(host.textContent).toContain('הנץ החמה');
  expect(host.textContent).toContain('אין אירועים להצגה');
  await run(() => window.dispatchEvent(new Event('online')));
  expect(fetch.mock.calls.some(([url]) => url.includes('/zmanim?'))).toBe(true);
});


test('public display highlights the next prayer and shows the two message types', async () => {
  window.history.replaceState({}, '', '/display');
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-17T07:15:00Z'));
  const baseFetch = global.fetch;
  global.fetch = jest.fn(async (url, options) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/synagogue')) return {ok:true,json:async()=>({
      name:'Demo',timezone:'UTC',latitude:0,longitude:0,ticker:'Community news',urgent:'Room changed'
    })};
    if (path.endsWith('/board/prayers')) return {ok:true,json:async()=>({date:'2026-12-17',rows:[
      {id:1,name:'Earlier',starts_at:'07:00:00'}, {id:2,name:'Next',starts_at:'07:16:00'},
      {id:3,name:'Later',starts_at:'08:30:00'}
    ]})};
    return baseFetch(url, options);
  });
  try {
    await run(()=>root.render(<App/>));
    const nextName=()=>host.querySelector('small').parentElement.textContent;
    expect(nextName()).toContain('Next');
    expect(host.textContent).toContain('07:15:00');
    expect(host.querySelector('[role=alert]').textContent).toContain('Room changed');
    expect(host.textContent).toContain('Community news');
    await run(()=>jest.advanceTimersByTime(61000+60000));
    expect(host.textContent).toContain('07:17:01');
    expect(nextName()).toContain('Later');
  } finally {jest.useRealTimers();}
});
