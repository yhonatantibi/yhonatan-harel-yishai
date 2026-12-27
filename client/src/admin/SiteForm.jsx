import React, {useEffect, useState} from 'react';

const fields = {
  settings: [
    ['name','שם בית הכנסת','text'], ['logo','קישור HTTPS ללוגו','url'],
    ['latitude','קו רוחב','number'], ['longitude','קו אורך','number'],
    ['timezone','אזור זמן, לדוגמה Asia/Jerusalem','text'],
  ],
  notices: [['ticker','הודעה בפס הנע','textarea'], ['urgent','הודעה דחופה','textarea']],
};
export default function SiteForm({server, mode}) {
  const [form,setForm] = useState(null);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(server+'/api/synagogue', {signal:controller.signal, cache:'no-store'})
      .then(response => {if (!response.ok) throw new Error(); return response.json();})
      .then(data => setForm(Object.fromEntries(fields[mode].map(([key]) => [key,data[key] ?? '']))))
      .catch(() => {if (!controller.signal.aborted) setMessage('טעינת ההגדרות נכשלה');});
    return () => controller.abort();
  },[server,mode]);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const body = {...form};
      if (mode === 'settings') {
        body.latitude = Number(body.latitude);
        body.longitude = Number(body.longitude);
      }
      const result = await fetch(server+'/api/admin/'+mode, {
        method:'PUT', credentials:'include', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
      });
      if (!result.ok) throw new Error(result.status===401 ? 'פג תוקף החיבור. יש להיכנס מחדש' : 'השמירה נכשלה. בדקו את הערכים וההרשאות');
      setMessage('השינויים נשמרו');
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }
  return <section className="bg-white rounded-xl p-5">
    <h2 className="text-2xl font-bold mb-4">{mode==='settings'?'פרטי בית הכנסת ומיקום':'הודעות למסך הציבורי'}</h2>
    {form && <form className="grid gap-4" onSubmit={submit}>
      {fields[mode].map(([key,label,type]) => {
        const props={className:'block w-full border rounded-lg p-2',value:form[key],onChange:e=>setForm({...form,[key]:e.target.value})};
        return <label key={key}>{label}{type==='textarea' ? <textarea {...props} maxLength={key==='urgent'?300:600}/>
        : <input {...props} type={type} required={key!=='logo'} step={type==='number'?'any':undefined}
          min={key==='latitude'?-90:key==='longitude'?-180:undefined} max={key==='latitude'?90:key==='longitude'?180:undefined}/>}</label>;
      })}
      {mode==='notices' && <p>כדי להסיר הודעה מהלוח, רוקנו את השדה ושמרו.</p>}
      <button disabled={busy} className="bg-primary text-white rounded-lg p-2">שמירה</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}
