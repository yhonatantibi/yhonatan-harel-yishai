import React from 'react';
import { Clock } from 'lucide-react';
import AutoScrollList from './AutoScrollList';

export default function PrayerTimesPanel({
  prayerTimes,
  nextId,
  hideTitle = false,
  manualScroll = false,
}) {
  const sorted = prayerTimes;
  // Get days label for display
  const getDaysLabel = (prayer) => {
    const days =
      prayer.days || (prayer.day_of_week ? [prayer.day_of_week] : []);
    if (!days || days.length === 0 || days.includes('everyday')) return null;
    const labels = {
      weekdays: 'חול',
      sunday: 'א',
      monday: 'ב',
      tuesday: 'ג',
      wednesday: 'ד',
      thursday: 'ה',
      friday: 'ו',
      saturday: 'שבת',
    };
    return days.map((d) => labels[d] || d).join(', ');
  };

  return (
    <div className="h-full flex flex-col min-h-0">
      {!hideTitle && (
        <div
          className="flex items-center gap-3 mb-5 w-fit px-4 py-3 rounded-2xl border border-white/20 shadow-sm"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.07) 100%)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
        >
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
            <Clock className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-3xl font-frank font-bold text-[hsl(var(--popover-foreground))]">
            זמני תפילות
          </h2>
        </div>
      )}

      <AutoScrollList manualScroll={manualScroll}>
        <div className="space-y-3">
          {sorted.map((prayer) => (
            <div
              key={prayer.id}
              className={"flex items-center justify-between bg-secondary/95 rounded-xl px-5 py-4 border border-border/60 " + (prayer.id === nextId ? "ring-4 ring-sky-600" : "")}
            >
              <div className="flex-1">
                <span className="text-2xl font-heebo font-bold text-foreground">
                  {prayer.name} {prayer.id === nextId && <small>התפילה הקרובה</small>}
                </span>
                {getDaysLabel(prayer) && (
                  <span className="text-sm text-foreground/70 mr-3 font-heebo">
                    ({getDaysLabel(prayer)})
                  </span>
                )}
                {prayer.notes && (
                  <p className="text-base text-foreground/75 font-heebo mt-0.5">
                    {prayer.notes}
                  </p>
                )}
              </div>
              <span
                className="text-3xl font-heebo font-black text-primary tabular-nums"
                dir="ltr"
              >
                {prayer.time}
              </span>
            </div>
          ))}
          {sorted.length === 0 && (
            <p className="text-center text-muted-foreground text-xl py-10 font-heebo">
              אין תפילות נוספות להיום
            </p>
          )}
        </div>
      </AutoScrollList>
    </div>
  );
}
