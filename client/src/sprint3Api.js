const dayNames = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];

export async function requestJson(server, path, method = 'GET', values, credentials = 'include') {
  const response = await fetch(server + path, {
    method, credentials, cache: 'no-store',
    ...(values === undefined ? {} : {headers:{'Content-Type':'application/json'},body:JSON.stringify(values)})
  });
  if (!response.ok) {
    let detail;
    try { detail = (await response.json()).detail; } catch {}
    throw new Error(typeof detail === 'string' ? detail : 'הפעולה נכשלה. בדקו את השדות ואת החיבור');
  }
  return response.json();
}

export function lessonToApi(form) {
  return {
    title:form.title.trim(), speaker:form.speaker.trim(), schedule_type:form.schedule_type,
    weekdays:form.schedule_type === 'weekly' ? dayNames.flatMap((name,i)=>form.days.includes(name)?[i+1]:[]) : [],
    one_time_date:form.schedule_type === 'one_time' ? form.one_time_date : null,
    starts_at:form.time, location:form.location || '', image_url:form.image_url || '',
    is_active:form.is_active !== false
  };
}
export function lessonFromApi(row) {
  return {...row, time:row.starts_at.slice(0,5), days:row.weekdays.map(n=>dayNames[n-1]),
    one_time_date:row.one_time_date || ''};
}
export function lessonRecords(server) {
  const path = '/api/lessons';
  return {
    list:async()=> (await requestJson(server,path)).map(lessonFromApi),
    create:form=>requestJson(server,path,'POST',lessonToApi(form)),
    update:(id,form)=>requestJson(server,path+'/'+id,'PUT',lessonToApi(form)),
    delete:id=>requestJson(server,path+'/'+id,'DELETE')
  };
}
