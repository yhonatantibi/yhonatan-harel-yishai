import React, { useEffect, useState } from 'react';
import MessageTicker from './display/MessageTicker';
import DisplayHeader from './display/DisplayHeader';
import PrayerTimesPanel from './display/PrayerTimesPanel';
import EventsPanel from './display/EventsPanel';
import ZmanimPanel from './display/ZmanimPanel';
import LessonsPanel from './display/LessonsPanel';
import {lessonFromApi} from './sprint3Api';

const unavailable = 'המידע אינו זמין';
const localDate = (date, zone) =>
  date.toLocaleDateString('sv-SE', { timeZone: zone });
const clock = (date, zone) =>
  new Date(date).toLocaleTimeString('he-IL', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
function shift(day, offset) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
function useFeed(url, revision) {
  const [entry, setEntry] = useState({});
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let active = true;
    async function read() {
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok) throw new Error();
        const value = await response.json();
        if (active) setEntry({ url, value });
      } catch {
        if (active)
          setEntry((old) => ({
            url,
            value: old.url === url ? old.value : null,
            failed: true,
          }));
      } finally {
        clearTimeout(timeout);
      }
    }
    read();
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [url, revision]);
  return entry.url === url ? entry : {};
}
function omer(day) {
  if (!day) return null;
  const parts = new Intl.DateTimeFormat('en-u-ca-hebrew', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
  }).formatToParts(new Date(day + 'T12:00:00Z'));
  const get = (type) => parts.find((part) => part.type === type)?.value;
  const offset = { Nisan: -15, Iyar: 15, Sivan: 44 }[get('month')];
  const n = Number(get('day')) + offset;
  return n >= 1 && n <= 49 ? n : null;
}
export default function Board({ server }) {
  const [tab, setTab] = useState(0);
  const [mobile, setMobile] = useState(() => window.innerWidth < 1024);
  useEffect(() => {
    const resize = () => setMobile(window.innerWidth < 1024);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const [now, setNow] = useState(() => new Date());
  const [wake, setWake] = useState(0);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const resume = () => {
      if (!document.hidden) {
        tick();
        setWake((n) => n + 1);
      }
    };
    const timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    window.addEventListener('pageshow', resume);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', resume);
      window.removeEventListener('pageshow', resume);
    };
  }, []);
  const poll = Math.floor(now.getTime() / 15000) + ':' + wake;
  const settings = useFeed(server + '/api/synagogue', poll);
  const site = settings.value;
  const zone = site?.timezone || 'Asia/Jerusalem';
  const day = localDate(now, zone);
  const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
  const query =
    site &&
    new URLSearchParams({
      cfg: 'json',
      latitude: site.latitude,
      longitude: site.longitude,
      tzid: zone,
    });
  const retry = Math.floor(now.getTime() / 300000) + ':' + wake;
  const sun = useFeed(
    query && 'https://www.hebcal.com/zmanim?' + query + '&date=' + day,
    retry,
  );
  const times = sun.value?.times || {};
  const saturday = shift(day, (6 - weekday + 7) % 7);
  const shabbatUrl = (date) =>
    query &&
    'https://www.hebcal.com/shabbat?' +
      query +
      '&geo=pos&i=on&M=on&leyning=on&dt=' +
      date;
  const week = useFeed(shabbatUrl(saturday), retry);
  const items = week.value?.items || [];
  const exit = items.find(
    (item) => item.category === 'havdalah' && item.date.startsWith(saturday),
  );
  const afterShabbat = weekday === 6 && exit && now >= new Date(exit.date);
  const readingDate = afterShabbat ? shift(saturday, 7) : saturday;
  const next = useFeed(afterShabbat ? shabbatUrl(readingDate) : null, retry);
  const readings = (afterShabbat ? next.value?.items || [] : items).filter(
    (i) => i.date === readingDate,
  );
  const portion =
    readings.find((i) => i.category === 'parashat') ||
    readings.find((i) => i.leyning?.torah);
  const reading =
    readings.find((i) => i.category !== 'parashat' && i.leyning?.haftarah) ||
    portion;
  const leyning = reading?.leyning;
  const haft =
    site?.rite === 'sephardic'
      ? leyning?.haftarah_sephardic || leyning?.haftarah
      : site?.rite === 'ashkenazi'
        ? leyning?.haftarah
        : null;
  const candles = items.find(
    (i) => i.category === 'candles' && i.date.startsWith(shift(saturday, -1)),
  );
  const prayers = useFeed(server + '/api/board/prayers?day=' + day, poll);
  // Approval changes the database immediately; keep the public event list fresh.
  const fastPoll = Math.floor(now.getTime() / 3000) + ':' + wake;
  const events = useFeed(server + '/api/board/events?day=' + day, fastPoll);
  const lessons = useFeed(server + '/api/board/lessons?day=' + day, fastPoll);
  const lessonRows = lessons.value?.date === day ? lessons.value.rows.map(lessonFromApi) : [];
  const hhmm = clock(now, zone);
  const minutes = (str) =>
    Number(str.slice(0, 2)) * 60 + Number(str.slice(3, 5));
  const timeRows = [
    ['sunrise', 'הנץ החמה'],
    ['sofZmanShma', 'סוף זמן קריאת שמע'],
    ['chatzot', 'חצות היום'],
    ['sunset', 'שקיעה'],
  ];
  const prayerRows = (prayers.value?.date === day ? prayers.value.rows : [])
    .filter((p) => minutes(hhmm) - minutes(p.starts_at) < 30)
    .map((p) => ({
      id: p.id,
      time: p.starts_at.slice(0, 5),
      name: p.name,
      notes: p.location,
    }));
  const eventRows = (events.value || [])
    .filter((e) => e.event_date >= day)
    .map((e) => ({ ...e, date: e.event_date, time: e.starts_at.slice(0, 5) }));
  const relativeDay = (boundary) =>
    boundary ? shift(day, now >= new Date(boundary) ? 1 : 0) : null;
  const hebrewDay = relativeDay(times.sunset);
  const count = omer(
    relativeDay(
      site?.omer_boundary === 'sunset' ? times.sunset : times.tzeit85deg,
    ),
  );
  const problems = [settings, sun, week, next, prayers, events, lessons].some(
    (feed) => feed.failed,
  );
  const panels = [
    prayers.value?.date === day ? (
      <PrayerTimesPanel manualScroll={mobile} prayerTimes={prayerRows} nextId={prayerRows.find(p => p.time >= hhmm)?.id} />
    ) : (
      unavailable
    ),
    lessons.value?.date === day ? <LessonsPanel lessons={lessonRows} manualScroll={mobile} /> : unavailable,
    events.value ? <EventsPanel events={eventRows} manualScroll={mobile} /> : unavailable,
    <div className="flex h-full flex-col gap-3 min-h-0">
      <div className="flex-1 min-h-0">
        <ZmanimPanel
          currentMinutes={minutes(hhmm)}
          zmanim={timeRows.map(([key, label]) => ({
            key,
            label,
            time: times[key] ? clock(times[key], zone) : unavailable,
          }))}
        />
      </div>
      {weekday >= 4 && !afterShabbat && (
        <div className="rounded-xl bg-white p-3 text-lg">
          <b>זמני שבת</b>
          <div>
            כניסה {candles ? clock(candles.date, zone) : unavailable} · יציאה{' '}
            {exit ? clock(exit.date, zone) : unavailable}
          </div>
        </div>
      )}
    </div>,
  ];
  const labels = ['תפילות', 'שיעורים', 'אירועים', 'זמני היום'];
  return (
    <div
      dir="rtl"
      className="min-h-[100dvh] lg:h-[100dvh] flex flex-col font-heebo bg-gradient-to-bl from-sky-100 to-slate-50 lg:overflow-hidden break-words"
    >
      <DisplayHeader
        synagogueName={site?.name}
        logo={site?.logo}
        timeStr={now.toLocaleTimeString('he-IL',{timeZone:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'})}
        dateFormatted={now.toLocaleDateString('he-IL', {
          timeZone: zone,
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}
        hebrewDate={
          hebrewDay
            ? new Date(hebrewDay + 'T12:00:00Z').toLocaleDateString(
                'he-IL-u-ca-hebrew',
                {
                  timeZone: 'UTC',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                },
              )
            : 'תאריך עברי — ' + unavailable
        }
        parasha={
          <>
            {portion?.hebrew || 'קריאת התורה — ' + unavailable} · הפטרה:{' '}
            {haft || unavailable}
            {count && <span> · {count} לעומר</span>}
          </>
        }
      />
      <nav aria-label="תצוגת לוח" className="flex lg:hidden sticky top-0 z-10 bg-sky-50 border-b">
        {labels.map((label, i) => (
          <button
            key={label}
            aria-pressed={i === tab}
            onClick={() => setTab(i)}
            className={
              'flex-1 px-1 py-3 text-sm font-bold ' + (i === tab ? 'bg-primary text-white' : '')
            }
          >
            {label}
          </button>
        ))}
      </nav>
      <main className="grid lg:grid-cols-4 flex-1 gap-3 lg:gap-4 p-3 lg:p-4 min-h-0 lg:grid-rows-1">
        {panels.map((panel, i) => (
          <section
            key={labels[i]}
            className={
              'min-w-0 min-h-0 ' + (i === tab ? 'block' : 'hidden lg:block')
            }
          >
            {panel}
          </section>
        ))}
      </main>
      {site?.urgent && <aside role="alert" className="bg-red-800 text-white text-center font-bold p-3 text-2xl">הודעה דחופה · {site.urgent}</aside>}
      <MessageTicker message={site?.ticker}/>
      <a href="/request" className="lg:hidden text-center p-3 text-primary font-bold">בקשת פרסום אירוע</a>
      {problems && (
        <footer className="text-center bg-amber-100">
          חלק מהנתונים אינם זמינים לעדכון
        </footer>
      )}
    </div>
  );
}
