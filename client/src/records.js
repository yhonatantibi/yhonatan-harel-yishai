// Day names from the original UI, in the ISO order used by FastAPI.
const days = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];
export function toApi(type, form) {
  const base = { name: form.name.trim(), starts_at: form.time };
  if (type === 'events')
    return {
      ...base,
      event_date: form.date,
      description: form.description || '',
    };
  const weekdays = days.flatMap((day, i) =>
    form.days.includes('everyday') ||
    form.days.includes(day) ||
    (form.days.includes('weekdays') && [1, 2, 3, 4, 7].includes(i + 1))
      ? [i + 1]
      : [],
  );
  return { ...base, weekdays, location: form.notes || '' };
}
export function fromApi(type, row) {
  const base = { id: row.id, name: row.name, time: row.starts_at.slice(0, 5) };
  if (type === 'events')
    return { ...base, date: row.event_date, description: row.description };
  return {
    ...base,
    notes: row.location,
    days:
      row.weekdays.length === 7
        ? ['everyday']
        : row.weekdays.map((n) => days[n - 1]),
  };
}
export function records(server, type, email, password) {
  async function request(method, id, form) {
    const headers = {};
    if (method !== 'GET') {
      const bytes = new TextEncoder().encode(email + ':' + password);
      headers.Authorization =
        'Basic ' +
        btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
      headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(
      server + '/api/' + type + (id == null ? '' : '/' + id),
      {
        method,
        headers,
        cache: 'no-store',
        body: form && JSON.stringify(toApi(type, form)),
      },
    );
    if (!response.ok)
      throw new Error(
        [401, 403].includes(response.status)
          ? 'נדרשת הרשאת גבאי. בדקו את כתובת המייל'
          : 'הפעולה נכשלה. בדקו את החיבור ואת השדות',
      );
    if (method === 'GET')
      return (await response.json()).map((row) => fromApi(type, row));
  }
  return {
    list: () => request('GET'),
    create: (data) => request('POST', null, data),
    update: (id, data) => request('PUT', id, data),
    delete: (id) => request('DELETE', id),
  };
}
