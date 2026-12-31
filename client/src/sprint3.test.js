import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {lessonToApi,lessonFromApi} from './sprint3Api';

let host,root;
const res=data=>({ok:true,json:async()=>data});
const change=(input,value)=>{
  Object.getOwnPropertyDescriptor(input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,'value').set.call(input,value);
  input.dispatchEvent(new Event('input',{bubbles:true}));
};
const click=(parent,text)=>Array.from(parent.querySelectorAll('button')).find(b=>b.textContent.trim()===text||b.getAttribute('aria-label')===text).click();
const run=async fn=>act(async()=>{fn();});
const settle=()=>act(async()=>{await new Promise(r=>setTimeout(r,35))});
global.ResizeObserver=class{observe(){} disconnect(){}};
beforeEach(()=>{
 global.IS_REACT_ACT_ENVIRONMENT=true;host=document.createElement('div');document.body.appendChild(host);root=createRoot(host);
});
afterEach(async()=>{await run(()=>root.unmount());host.remove();window.history.replaceState({},'','/');jest.restoreAllMocks()});

test('weekly and one-time mapping follows source lesson fields',()=>{
 const form={title:' Test ',speaker:' Rabbi ',time:'09:00',schedule_type:'weekly',days:['sunday','wednesday'],is_active:true,one_time_date:'2026-12-31'};
 const weekly=lessonToApi(form);
 expect(weekly.weekdays).toEqual([3,7]);expect(weekly.one_time_date).toBeNull();
 expect(lessonFromApi({...weekly,starts_at:'09:00:00'}).days).toEqual(['wednesday','sunday']);
 const once=lessonToApi({...form,schedule_type:'one_time'});
 expect(once.weekdays).toEqual([]);expect(once.one_time_date).toBe('2026-12-31');
});

test('rabbi sees focused dashboard and makes a lesson without Gabbai controls',async()=>{
 let rows=[];
 global.fetch=jest.fn(async(url,opts={})=>{
  const path=new URL(url).pathname;
  if(path==='/api/session')return res({email:'rabbi@example.invalid',role:'rabbi'});
  if(path==='/api/lessons'){
   if(opts.method==='POST'){rows=[{...JSON.parse(opts.body),id:1}];return res(rows[0]);}
   return res(rows);
  }
  if(path==='/api/lessons/1' && opts.method==='PUT'){rows=[{...JSON.parse(opts.body),id:1}];return res(rows[0])}
  if(path==='/api/lessons/1' && opts.method==='DELETE'){const prev=rows[0];rows=[];return res(prev)}
  return res({});
 });
 await run(()=>root.render(<App/>));await settle();
 expect(host.textContent).toContain('לוח ניהול הרב');expect(host.textContent).not.toContain('בקשות מתפללים');
 expect(host.textContent).not.toContain('פרטי בית הכנסת');
 await run(()=>click(host,'הוסף שיעור'));
 await run(()=>{change(document.querySelector('#lesson-title'),'Daily Torah');change(document.querySelector('#lesson-speaker'),'Rabbi');change(document.querySelector('#lesson-time'),'08:00');click(document.querySelector('[role=dialog]'),'ד׳')});
 await run(()=>click(document.querySelector('[role=dialog]'),'הוסף'));await settle();
 expect(rows[0].weekdays).toEqual([3]);expect(host.textContent).toContain('Daily Torah');
 await run(()=>click(host,'עריכה'));
 await run(()=>change(document.querySelector('#lesson-title'),'Edited'));
 await run(()=>click(document.querySelector('[role=dialog]'),'עדכן'));await settle();
 expect(host.textContent).toContain('Edited');
 jest.spyOn(window,'confirm').mockReturnValue(true);
 await run(()=>click(host,'מחיקה'));await settle();expect(rows).toHaveLength(0);
});

test('public request confirms submission and private rejection status',async()=>{
 window.history.replaceState({},'','/request');
 const token='a'.repeat(43);
 global.fetch=jest.fn(async(url,opts={})=>{
  const path=new URL(url).pathname;
  if(path==='/api/synagogue')return res({name:'Synagogue'});
  if(path==='/api/community/requests')return res({token,status:'pending'});
  if(path==='/api/community/status')return res({name:'Community',status:'rejected',rejection_reason:'No room'});
  return res({});
 });
 await run(()=>root.render(<App/>));
 await run(()=>{
  change(host.querySelector('#request-requester_name'),'Member');
  change(host.querySelector('#request-name'),'Community');
  change(host.querySelector('#request-event_date'),'2026-12-31');
  change(host.querySelector('#request-starts_at'),'12:00');
  host.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
 });
 await settle();
 expect(window.location.hash).toBe('#'+token);
 expect(host.textContent).toContain('No room');
 expect(fetch.mock.calls.some(([u])=>u.includes('/api/session'))).toBe(false);
 expect(fetch.mock.calls.find(([u])=>u.endsWith('/api/community/requests'))[1].credentials).toBe('omit');
});

test('Gabbai can review a pending request and enter rejection reason',async()=>{
 let rows=[{id:1,name:'Community',requester_name:'Member',event_date:'2026-12-31',starts_at:'12:00',status:'pending'}];
 global.fetch=jest.fn(async(url,opts={})=>{
  const path=new URL(url).pathname;
  if(path==='/api/session')return res({email:'gabbai@example.invalid',role:'gabbai'});
  if(path==='/api/prayers')return res([]);
  if(path==='/api/admin/community/requests')return res(rows);
  if(path==='/api/admin/community/requests/1'){rows=[{...rows[0],status:JSON.parse(opts.body).decision,rejection_reason:JSON.parse(opts.body).reason}];return res(rows[0])}
  return res({});
 });
 await run(()=>root.render(<App/>));await settle();
 await run(()=>click(host,'בקשות מתפללים'));await settle();
 expect(host.textContent).toContain('Community');
 await run(()=>click(host,'דחייה'));
 const dialog=document.querySelector('[role=dialog]');
 expect(Array.from(dialog.querySelectorAll('button')).find(b=>b.textContent==='אישור דחייה').disabled).toBe(true);
 await run(()=>change(document.querySelector('#reject-reason'),'No room'));
 await run(()=>click(dialog,'אישור דחייה'));await settle();
 await run(()=>click(host,'נדחתה'));expect(host.textContent).toContain('No room');
});

test('public board renders local-day lessons and supports switching mobile sections',async()=>{
 window.history.replaceState({},'','/display');
 Object.defineProperty(window,'innerWidth',{configurable:true,writable:true,value:390});
 jest.useFakeTimers();
 jest.setSystemTime(new Date('2026-12-30T08:00:00Z'));
 global.fetch=jest.fn(async(url)=>{
  const path=new URL(url).pathname;
  if(path==='/api/synagogue')return res({name:'Synagogue',timezone:'UTC',latitude:0,longitude:0});
  if(path==='/api/board/prayers')return res({date:'2026-12-30',rows:[]});
  if(path==='/api/board/lessons')return res({date:'2026-12-30',rows:[{id:1,title:'Today Torah',speaker:'Rabbi',weekdays:[3],starts_at:'09:00:00'}]});
  if(path==='/api/board/events')return res([{id:1,name:'Approved event',event_date:'2026-12-31',starts_at:'10:00:00'}]);
  if(path==='/zmanim')return res({times:{sunset:'2026-12-30T17:00:00Z'}});
  return res({items:[]});
 });
 try{
  await run(()=>root.render(<App/>));
  for(const label of ['שיעורים','אירועים','זמני היום','תפילות']){
    await run(()=>click(host,label));
    expect(Array.from(host.querySelectorAll('nav button')).find(b=>b.textContent===label).getAttribute('aria-pressed')).toBe('true');
  }
  expect(host.textContent).toContain('Today Torah');
  expect(host.textContent).toContain('Approved event');
  expect(host.querySelector('a[href="/request"]')).not.toBeNull();
 }finally{jest.useRealTimers();}
});
