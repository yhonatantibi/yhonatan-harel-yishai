import React from 'react';

export default function DisplayHeader({
  synagogueName,
  logo,
  timeStr,
  dateFormatted,
  hebrewDate,
  parasha,
}) {
  return (
    <header
      className="border-b border-white/20 px-3 lg:px-8 py-4 shadow-lg"
      style={{
        WebkitBackdropFilter: 'blur(24px)',
        backdropFilter: 'blur(24px)',
        background:
          'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.14) 100%)',
      }}
    >
      {/* Desktop layout */}
      <div className="hidden lg:flex items-center justify-between">
        <div className="text-right flex-1">
          <p className="text-3xl font-frank font-bold text-black">
            {hebrewDate}
          </p>
          {parasha && (
            <p className="text-xl font-heebo font-medium mt-0.5 text-black/80">
              {parasha}
            </p>
          )}
        </div>
        <div className="text-center flex-1">
          {logo && <img alt="" className="h-12 mx-auto" src={logo} />}
          <h1 className="text-3xl font-frank font-black text-black tracking-wide">
            {synagogueName || 'בית הכנסת'}
          </h1>
        </div>
        <div className="text-left flex-1">
          <p
            className="text-5xl font-heebo font-bold text-black tabular-nums tracking-tight"
            dir="ltr"
          >
            {timeStr}
          </p>
          <p className="text-black/70 mt-0.5 text-xl no-underline not-italic [font-family:'Frank_Ruhl_Libre',_serif]">
            {dateFormatted}
          </p>
        </div>
      </div>

      <div className="lg:hidden space-y-2 text-center">
        <div className="flex flex-wrap gap-2 items-center justify-center">
          {logo && <img alt="" className="h-9 max-w-[80px] object-contain" src={logo} />}
          <h1 className="text-2xl font-frank font-bold text-black break-words">{synagogueName || 'בית הכנסת'}</h1>
          <b dir="ltr" className="text-xl tabular-nums">{timeStr}</b>
        </div>
        <p className="font-frank font-bold">{hebrewDate} · {dateFormatted}</p>
        {parasha && <p className="text-sm text-black/80">{parasha}</p>}
      </div>
    </header>
  );
}
