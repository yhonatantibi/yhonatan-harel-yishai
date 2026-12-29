import React, {useEffect,useState} from 'react';
import {CalendarDays, Send, CheckCircle2} from 'lucide-react';
import {Button} from './ui/button';
import {Card} from './ui/card';
import {Input} from './ui/input';
import {Label} from './ui/label';
import {Textarea} from './ui/textarea';
import {requestJson} from './sprint3Api';

const blank = {requester_name:'', name:'', event_date:'', starts_at:'', description:''};
const validReceipt = token=>/^[A-Za-z0-9_-]{43}$/.test(token);
const statusText = {pending:'ממתינה לאישור הגבאי',approved:'אושרה ופורסמה',rejected:'נדחתה'};

export default function CommunityRequest({server}) {
  const [form,setForm] = useState(blank);
  const [receipt,setReceipt] = useState(()=>window.location.hash.slice(1));
  const [status,setStatus] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [site,setSite] = useState(null);
  useEffect(()=>{
    let active=true;
    requestJson(server,'/api/synagogue','GET',undefined,'omit').then(data=>active && setSite(data)).catch(()=>{});
    return ()=>{active=false};
  },[server]);
  useEffect(()=>{
    if (!validReceipt(receipt)) return;
    let active=true;
    const refresh=async()=>{
      try {
        const data=await requestJson(server,'/api/community/status','POST',{token:receipt},'omit');
        if(active){setStatus(data);setError('');}
      } catch(e){if(active)setError(e.message);}
    };
    refresh();
    const timer=setInterval(refresh,5000);
    return ()=>{active=false;clearInterval(timer);};
  },[server,receipt]);
  async function submit(e){
    e.preventDefault();
    if(busy) return;
    setError('');
    if(!form.requester_name.trim() || !form.name.trim() || !form.event_date || !form.starts_at){
      setError('יש למלא שם מתפלל, שם אירוע, תאריך ושעה');return;
    }
    setBusy(true);
    try{
      const data=await requestJson(server,'/api/community/requests','POST',form,'omit');
      if(!validReceipt(data.token)) throw new Error('לא התקבל קוד מעקב');
      setStatus({name:form.name,status:data.status});
      window.history.replaceState({},'', '/request#'+data.token);
      setReceipt(data.token);
      setForm(blank);
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  function startNew(){
    window.history.replaceState({},'', '/request');
    setReceipt('');setStatus(null);setError('');setForm(blank);
  }
  const update=key=>e=>setForm(f=>({...f,[key]:e.target.value}));
  const fields=[
    ['requester_name','שם המתפלל','text',120],['name','שם האירוע','text',120],
    ['event_date','תאריך','date'],['starts_at','שעה','time']
  ];
  return <main dir="rtl" className="min-h-screen font-heebo p-4 sm:p-8 bg-gradient-to-bl from-sky-50 to-sky-200">
    <div className="max-w-lg mx-auto space-y-4">
      <a className="text-primary" href="/display">ללוח בית הכנסת</a>
      <Card className="p-5 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 text-primary p-3"><CalendarDays size={24}/></div>
          <div className="min-w-0"><h1 className="text-2xl font-frank font-bold">בקשת פרסום אירוע</h1>
          <p className="text-muted-foreground">{site?.name || 'גבאי בקליק'}</p></div>
        </div>
        {validReceipt(receipt) ? <div className="space-y-4">
          {status ? <div role="status" className="rounded-xl border bg-secondary/60 p-4 space-y-2">
            <CheckCircle2 className="text-primary"/><h2 className="font-bold text-lg">{statusText[status.status]}</h2>
            <p>{status.name}</p>
            {status.status==='pending' && <p>הבקשה התקבלה בהצלחה. היא תוצג בלוח רק לאחר אישור הגבאי.</p>}
            {status.status==='rejected' && <p className="break-words">סיבת הדחייה: {status.rejection_reason}</p>}
          </div> : <p>טוען את מצב הבקשה…</p>}
          <Label htmlFor="receipt-link">קישור פרטי למעקב (שמרו אותו)</Label>
          <Input id="receipt-link" readOnly dir="ltr" value={window.location.href} onFocus={e=>e.target.select()}/>
          <Button variant="outline" className="w-full" onClick={startNew}>בקשה חדשה</Button>
        </div> : <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-muted-foreground">מלאו את הפרטים שיועברו לגבאי. שם המתפלל נשמר לצורך הטיפול ואינו מוצג בלוח.</p>
          {fields.map(([key,label,type,maxLength])=><div key={key}>
            <Label htmlFor={'request-'+key}>{label} *</Label>
            <Input id={'request-'+key} type={type} required dir={type==='text'?'rtl':'ltr'} maxLength={maxLength}
              value={form[key]} onChange={update(key)} className="mt-1 min-h-11"/>
          </div>)}
          <div><Label htmlFor="request-description">תיאור לפרסום (רשות)</Label>
            <Textarea id="request-description" maxLength={1000} value={form.description} onChange={update('description')} className="mt-1"/></div>
          <Button type="submit" disabled={busy} className="w-full min-h-11"><Send size={16} className="ml-2"/>{busy?'שולח…':'שליחת בקשה'}</Button>
        </form>}
        {error && <p role="alert" className="text-red-700 break-words">{error}</p>}
      </Card>
    </div>
  </main>;
}
