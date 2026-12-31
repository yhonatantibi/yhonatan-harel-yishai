import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster, toast } from 'sonner';
import { Clock, CalendarDays, Monitor, Settings, Megaphone, BookOpen, Inbox } from 'lucide-react';
import PrayerTimesAdmin from './admin/PrayerTimesAdmin';
import EventsAdmin from './admin/EventsAdmin';
import SiteForm from './admin/SiteForm';
import { records } from './records';
import LessonsAdmin from './admin/LessonsAdmin';
import CommunityQueue from './admin/CommunityQueue';
import {lessonRecords} from './sprint3Api';

export default function Admin({ server, email, role, logout }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1 },
          mutations: { onError: (e) => toast.error(e.message) },
        },
      }),
  );
  const [tab, setTab] = useState(role === 'gabbai' ? 'prayers' : 'lessons');
  const Panel = tab === 'prayers' ? PrayerTimesAdmin : EventsAdmin;
  return (
    <QueryClientProvider client={client}>
      <div
        dir="rtl"
        className="min-h-screen font-heebo"
        style={{
          background:
            'linear-gradient(160deg,#f0f8ff 0%,#e0f0fb 40%,#cce8f8 100%)',
        }}
      >
        <Toaster dir="rtl" richColors />
        <nav className="bg-white/90 border-b sticky top-0 z-10">
          <div className="max-w-4xl mx-auto flex flex-wrap gap-2 items-center p-3">
            {[
              ...(role === 'gabbai' ? [[Clock, 'זמני תפילות', 'prayers'],
              [CalendarDays, 'אירועים', 'events'], [Inbox, 'בקשות מתפללים', 'requests'], [Settings, 'פרטי בית הכנסת', 'settings']] : [[BookOpen,'שיעורי תורה','lessons']]),
              [Megaphone, 'הודעות', 'notices'],
            ].map(([Icon, label, id]) => (
              <button
                key={id}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
                className={
                  'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium ' +
                  (tab === id ? 'bg-primary text-white' : 'hover:bg-sky-50')
                }
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
            <a
              className="flex gap-2 items-center mr-auto text-primary"
              target="_blank"
              rel="noreferrer"
              href="/display"
            >
              <Monitor size={18} />
              תצוגה
            </a>
            <button
              className="px-2 text-sm"
              onClick={() => {
                client.clear();
                logout().catch(() => toast.error('ההתנתקות נכשלה'));
              }}
            >
              התנתק
            </button>
          </div>
        </nav>
        <main className="max-w-4xl mx-auto p-4 pb-24">
          <div className="flex flex-wrap items-center justify-between mb-6 gap-2">
            <h1 className="text-3xl font-frank font-bold">{role === 'rabbi' ? 'לוח ניהול הרב' : 'גבאי בקליק'}</h1>
            <span className="text-sm text-slate-600 break-all">{email}</span>
          </div>
           {tab === 'lessons' ? <LessonsAdmin api={lessonRecords(server)} /> :
             tab === 'requests' ? <CommunityQueue server={server} /> :
             ['settings','notices'].includes(tab) ? <SiteForm key={tab} server={server} mode={tab}/> : <Panel api={records(server, tab)} />}
        </main>
      </div>
    </QueryClientProvider>
  );
}
