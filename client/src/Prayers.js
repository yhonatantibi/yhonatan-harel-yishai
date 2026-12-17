import React, { useEffect, useState } from 'react';

const days = [[7,'א'], [1,'ב'], [2,'ג'], [3,'ד'], [4,'ה'], [5,'ו'], [6,'שבת']];

export default function Prayers({ server, email, password }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch(server + '/api/prayers');
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (active) setRows(data);
      } catch {
        if (active) setError('טעינת הרשימה נכשלה');
      } finally {
        if (active) setBusy(false);
      }
    }
    load();
    return () => { active = false; };
  }, [server]);

  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const weekdays = fields.getAll('day').map(Number);
    if (!weekdays.length) { setError('יש לבחור לפחות יום אחד'); return; }
    setBusy(true);
    setError('');
    try {
      const bytes = new TextEncoder().encode(email + ':' + password);
      const token = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
      const response = await fetch(server + '/api/prayers', {
        method: 'POST',
        headers: {Authorization: 'Basic ' + token, 'Content-Type': 'application/json'},
        body: JSON.stringify({name: fields.get('name'), starts_at: fields.get('time'), weekdays})
      });
      if (!response.ok) throw new Error(response.status === 403 ? 'נדרשת הרשאת גבאי' : 'שמירת התפילה נכשלה');
      const prayer = await response.json();
      setRows(previous => [...previous, prayer].sort((a,b) => a.starts_at.localeCompare(b.starts_at)));
      form.reset();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <section dir="rtl">
    <h2>מנייני תפילה</h2>
    <ul>{rows.map(row => <li key={row.id}>{row.name} · {row.starts_at.slice(0,5)} · {days.filter(([id]) => row.weekdays.includes(id)).map(([,label]) => label).join(', ')}</li>)}</ul>
    <form onSubmit={save}>
      <label>שם התפילה <input name="name" required /></label>
      <label>שעה <input name="time" type="time" required /></label>
      <fieldset><legend>ימי תפילה</legend>{days.map(([id,label]) => <label key={id}><input name="day" type="checkbox" value={id}/>{label} </label>)}</fieldset>
      <button disabled={busy}>שמירת תפילה</button>
    </form>
    {error && <p role="alert">{error}</p>}
  </section>;
}
