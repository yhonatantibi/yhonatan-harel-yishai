import React from 'react';
import RecordEditor from './RecordEditor';

function fields(event) {
  return <>
    <label>שם האירוע <input name="name" required defaultValue={event?.name} /></label>
    <label>תאריך <input name="event_date" type="date" required defaultValue={event?.event_date} /></label>
    <label>שעת האירוע <input name="starts_at" type="time" required defaultValue={event?.starts_at.slice(0,5)} /></label>
    <label>תיאור קצר <input name="description" defaultValue={event?.description} /></label>
  </>;
}
const schedule = row => row.event_date + ' ' + row.starts_at;
export default function Events({server, ...credentials}) {
  return <RecordEditor {...credentials} endpoint={server + '/api/events'} title="אירועים מוסדיים" singular="אירוע"
    fields={fields} payload={form => Object.fromEntries(form)} describe={row => row.name + ' · ' + schedule(row).slice(0,16)}
    compare={(a,b) => schedule(a).localeCompare(schedule(b))} />;
}
