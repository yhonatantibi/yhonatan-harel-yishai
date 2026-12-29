import React from 'react';
import { BookOpen } from 'lucide-react';
import AutoScrollList from './AutoScrollList';

export default function LessonsPanel({ lessons, hideTitle = false, manualScroll = false }) {
  // FastAPI returns only active lessons for the synagogue's local date.
  const active = [...lessons].sort((a,b) => a.time.localeCompare(b.time));

  return (
    <div className="h-full flex flex-col min-h-0">
      {!hideTitle &&
      <div className="flex items-center gap-3 mb-5 w-fit px-4 py-3 rounded-2xl border border-white/20 shadow-sm" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.07) 100%)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' }}>
          <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-accent" />
          </div>
          <h2 className="text-3xl font-frank font-bold text-[hsl(var(--popover-foreground))]">שיעורי תורה</h2>
        </div>
      }

      <AutoScrollList manualScroll={manualScroll}>
        <div className="space-y-3">
          {active.map((lesson) =>
          <div
            key={lesson.id}
            className="bg-secondary/95 rounded-xl border border-border/60 overflow-hidden">

              {lesson.image_url &&
            <img referrerPolicy="no-referrer" src={lesson.image_url} alt={lesson.title} className="w-full max-h-40 object-contain block" />
            }
              <div className="px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0 break-words">
                  <h3 className="text-2xl font-heebo font-bold text-foreground">{lesson.title}</h3>
                  <p className="text-lg text-accent font-heebo font-medium">{lesson.speaker}</p>
                </div>
                <div className="text-left">
                  <span className="text-2xl font-heebo font-black text-primary tabular-nums" dir="ltr">
                    {lesson.time}
                  </span>
                  <p className="text-base text-muted-foreground font-heebo">{lesson.day}</p>
                </div>
              </div>
              {lesson.location &&
              <p className="text-base text-foreground/75 font-heebo mt-1">📍 {lesson.location}</p>
              }
              </div>
            </div>
          )}
          {active.length === 0 &&
          <p className="text-center text-muted-foreground text-xl py-10 font-heebo">
              אין שיעורים כרגע
            </p>
          }
        </div>
      </AutoScrollList>
    </div>);

}