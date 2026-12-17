import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';

let host, root, prayers, events;
const change = (input, value) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);
  input.dispatchEvent(new Event('input',{bubbles:true}));
};
async function run(action) { await act(async () => {action();}); }
const button = (parent, text) => Array.from(parent.querySelectorAll('button')).find(b => b.textContent === text);
const save = form => form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT=true;
  global.TextEncoder=require('util').TextEncoder;
  prayers=[]; events=[];
  global.fetch=jest.fn(async (url,options={}) => {
    const path=new URL(url).pathname;
    const rows=path.includes('prayers') ? prayers : events;
    let value=rows;
    if(path.endsWith('/login') || path.endsWith('/register')) value={message:'ok'};
    else if(path.endsWith('/synagogue')) value={name:'Test synagogue',timezone:'Asia/Jerusalem',latitude:31.78,longitude:35.22,rite:'ashkenazi'};
    else if(path==='/api/board/prayers') value={date:'2026-12-17',rows:[]};
    else if(path==='/zmanim') value={times:{sunset:'2026-12-17T16:30:00+02:00',sunrise:'2026-12-17T06:30:00+02:00'}};
    else if(path==='/shabbat') value={items:[]};
    else if(options.method==='DELETE') value=rows.pop();
    else if(options.body) {
      value={...JSON.parse(options.body),id:1};
      rows.splice(0,rows.length,value);
    }
    return {ok:true,json:async()=>value};
  });
  host=document.createElement('div');document.body.appendChild(host);root=createRoot(host);
});
afterEach(async()=>{await run(()=>root.unmount());host.remove();window.history.replaceState({},'','/');jest.restoreAllMocks();});

test('login, edit schedules, publish events, cancel and confirm deletion',async()=>{
  await run(()=>root.render(<App/>));
  await run(()=>button(host,'כניסה').click());
  expect(host.textContent).toContain('נא למלא');
  const [email,password]=host.querySelectorAll('input');
  await run(()=>{change(email,'demo@example.invalid');change(password,'demo');});
  await run(()=>button(host,'כניסה').click());
  for(const [title,name] of [['מנייני תפילה','Prayer'],['אירועים מוסדיים','Event']]){
    const section=Array.from(host.querySelectorAll('section')).find(s=>s.querySelector('h2').textContent===title);
    const form=section.querySelector('form');
    form.elements.name.value=name;
    if(title==='מנייני תפילה'){
      form.elements.time.value='07:00';
      await run(()=>save(form));expect(section.textContent).toContain('יש לבחור');
      form.querySelector('[type=checkbox]').checked=true;
    }else{
      form.elements.event_date.value='2026-12-17'; form.elements.starts_at.value='18:00';
    }
    await run(()=>save(form));expect(section.querySelector('li').textContent).toContain(name);
    await run(()=>button(section,'עריכה').click());
    section.querySelector('[name=name]').value=name+' updated';
    await run(()=>save(section.querySelector('form')));
    expect(section.querySelector('li').textContent).toContain('updated');
    const confirm=jest.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    await run(()=>button(section,'מחיקה').click());expect(section.querySelector('li')).toBeTruthy();
    await run(()=>button(section,'מחיקה').click());expect(section.querySelector('li')).toBeNull();
    confirm.mockRestore();
  }
  await run(()=>button(host,'התנתק').click());expect(button(host,'כניסה')).toBeTruthy();
});

test('public board loads settings and time data without login',async()=>{
  window.history.replaceState({},'','/display');
  await run(()=>root.render(<App/>));
  expect(host.querySelector('h1').textContent).toBe('Test synagogue');
  expect(host.textContent).toContain('הנץ החמה');
  expect(host.textContent).toContain('אין אירועים להצגה');
  await run(()=>window.dispatchEvent(new Event('online')));
  expect(fetch.mock.calls.some(([url])=>url.includes('/zmanim?'))).toBe(true);
});
