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
      className="border-b border-white/20 px-3 md:px-8 py-4 shadow-lg"
      style={{
        WebkitBackdropFilter: 'blur(24px)',
        backdropFilter: 'blur(24px)',
        background:
          'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.14) 100%)',
      }}
    >
      {/* Desktop layout */}
      <div className="hidden md:flex items-center justify-between">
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

      <div className="flex md:hidden items-center justify-between px-0 py-0">
        <div className="text-right">
          <p className="text-xl font-frank font-bold text-black">
            {hebrewDate}
          </p>
          {parasha && (
            <p className="text-sm font-heebo font-medium mt-0.5 text-black/80">
              {parasha}
            </p>
          )}
        </div>
        <div className="text-center">
          {logo && <img alt="" className="h-8 mx-auto" src={logo} />}
          <b dir="ltr">{timeStr}</b>
          <h1 className="text-xl font-frank font-black text-black tracking-wide">
            {synagogueName || 'בית הכנסת'}
          </h1>
        </div>
        <div className="text-left">
          <p className="text-xl text-black/70 font-heebo" dir="ltr">
            {dateFormatted}
          </p>
        </div>
      </div>
    </header>
  );
}
