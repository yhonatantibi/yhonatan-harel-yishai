import React, { useEffect, useState } from 'react';

export default function RecordEditor({ title, singular, endpoint, email, password, fields, describe, payload, compare }) {
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, {signal: controller.signal});
        if (!response.ok) throw new Error('טעינת הרשימה נכשלה');
        const data = await response.json();
        if (!controller.signal.aborted) setRows(data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    load();
    return () => controller.abort();
  }, [endpoint]);

  async function write(method, id, body) {
    const bytes = new TextEncoder().encode(email + ':' + password);
    const token = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
    const response = await fetch(id == null ? endpoint : endpoint + '/' + id, {
      method, headers: {Authorization: 'Basic ' + token, 'Content-Type': 'application/json'},
      body: JSON.stringify(body)
    });
    if (!response.ok) throw new Error(response.status === 403 ? 'נדרשת הרשאת גבאי' : 'הפעולה נכשלה');
    return response.json();
  }
  function reset() { setEditing(null); setVersion(value => value + 1); }
  async function save(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const body = payload(new FormData(event.currentTarget));
      const row = await write(editing ? 'PUT' : 'POST', editing?.id, body);
      setRows(previous => [...previous.filter(item => item.id !== row.id), row].sort(compare));
      reset();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function remove(row) {
    if (!window.confirm('למחוק את ' + row.name + '?')) return;
    setBusy(true); setError('');
    try {
      await write('DELETE', row.id);
      setRows(previous => previous.filter(item => item.id !== row.id));
      if (editing?.id === row.id) reset();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section dir="rtl">
    <h2>{title}</h2>
    <ul>{rows.map(row => <li key={row.id}>{describe(row)}{' '}
      <button disabled={busy} onClick={() => setEditing(row)}>עריכה</button>{' '}
      <button disabled={busy} onClick={() => remove(row)}>מחיקה</button>
    </li>)}</ul>
    <form key={(editing?.id || 'new') + '-' + version} onSubmit={save}>
      {fields(editing)}
      <button disabled={busy}>שמירת {singular}</button>
      {editing && <button type="button" disabled={busy} onClick={reset}>ביטול עריכה</button>}
    </form>
    {error && <p role="alert">{error}</p>}
  </section>;
}
