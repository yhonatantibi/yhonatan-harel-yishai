import React from 'react';
import RecordEditor from './RecordEditor';

const days = [[7,'א'], [1,'ב'], [2,'ג'], [3,'ד'], [4,'ה'], [5,'ו'], [6,'שבת']];

function fields(row) {
  return <>
    <label>שם התפילה <input name="name" required defaultValue={row?.name} /></label>
    <label>שעה <input name="time" type="time" required defaultValue={row?.starts_at.slice(0,5)} /></label>
    <label>אולם <input name="location" defaultValue={row?.location} /></label>
    <fieldset><legend>ימי תפילה</legend>{days.map(([id,label]) =>
      <label key={id}><input name="day" type="checkbox" value={id} defaultChecked={row?.weekdays.includes(id)} />{label} </label>)}</fieldset>
  </>;
}
function payload(form) {
  const weekdays = form.getAll('day').map(Number);
  if (!weekdays.length) throw new Error('יש לבחור לפחות יום אחד');
  return {name: form.get('name'), starts_at: form.get('time'), location: form.get('location'), weekdays};
}
function describe(row) {
  return [row.name, row.starts_at.slice(0,5), days.filter(([id]) => row.weekdays.includes(id)).map(([,label]) => label).join(', ')].join(' · ');
}
export default function Prayers({server, ...credentials}) {
  return <RecordEditor {...credentials} endpoint={server + '/api/prayers'} title="מנייני תפילה" singular="תפילה"
    fields={fields} payload={payload} describe={describe} compare={(a,b) => a.starts_at.localeCompare(b.starts_at)} />;
}
