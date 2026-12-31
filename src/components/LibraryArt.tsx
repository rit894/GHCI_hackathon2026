import type { BuiltInModuleId } from '../lib/lessonCatalog.ts';

export function OrbitArt() {
  return (
    <svg
      className="atom"
      aria-hidden="true"
      viewBox="-225 -149 450 298"
      fill="none"
    >
      <defs>
        <radialGradient id="jade" cx=".31" cy=".22" r=".81">
          <stop stopColor="#f8fffa" />
          <stop offset=".32" stopColor="#aeffdf" />
          <stop offset=".75" stopColor="#32e4c8" />
          <stop offset="1" stopColor="#08a3a6" />
        </radialGradient>
        <radialGradient id="sun" cx=".28" cy=".2" r=".84">
          <stop stopColor="#fff7c1" />
          <stop offset=".48" stopColor="#ffd061" />
          <stop offset="1" stopColor="#f49428" />
        </radialGradient>
        <radialGradient id="bloom">
          <stop stopColor="#5cffe3" stopOpacity=".57" />
          <stop offset="1" stopColor="#33e8dc" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="loop" x1="0" x2="1" y1=".2" y2=".8">
          <stop stopColor="#69dbdf" stopOpacity=".46" />
          <stop offset=".55" stopColor="#a8fff0" />
          <stop offset="1" stopColor="#6ae6e4" stopOpacity=".85" />
        </linearGradient>
      </defs>
      <circle r="119" fill="url(#bloom)" />
      <circle
        r="114"
        stroke="#a9fff5"
        strokeOpacity=".32"
        strokeDasharray="2 6"
      />
      {[-12, 48, 108].map((angle, i) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <ellipse rx="146" ry="52" stroke="url(#loop)" strokeWidth="1.9" />
          {[
            i === 0 ? 30 : i === 1 ? 163 : 202,
            i === 0 ? 192 : i === 1 ? 13 : 62,
          ].map((a, j) => {
            const x = 146 * Math.cos((a * Math.PI) / 180),
              y = 52 * Math.sin((a * Math.PI) / 180);
            return (
              <g key={a} transform={`translate(${x} ${y}) rotate(${-angle})`}>
                <circle
                  r={j ? 14 : 22}
                  fill={i === 2 ? '#66fddf' : '#ffde91'}
                  opacity=".10"
                />
                <circle
                  r={j ? 6 : 10}
                  fill={j ? '#faffff' : i === 2 ? 'url(#jade)' : 'url(#sun)'}
                />
              </g>
            );
          })}
        </g>
      ))}
      <circle
        r="40"
        fill="#88ffe6"
        fillOpacity=".13"
        stroke="#c5fff3"
        strokeOpacity=".46"
      />
      <circle r="27" fill="url(#jade)" />
      {[
        [-163, -72, 1],
        [156, 84, 0.83],
        [128, -110, 0.53],
        [-108, 99, 0.52],
        [-193, 36, 0.4],
        [187, -18, 0.43],
      ].map(([x, y, k], i) => (
        <path
          key={i}
          transform={`translate(${x} ${y}) scale(${k})`}
          fill={i < 2 ? '#ffcf6e' : '#abfff3'}
          d="M0-15Q1-1 13 0Q1 1 0 15Q-1 1-13 0Q-1-1 0-15"
        />
      ))}
    </svg>
  );
}
export function lessonTitle(id: BuiltInModuleId, ta: boolean) {
  return {
    reflex_arc: ta ? 'அனிச்சை வில்' : 'Reflex arc',
    human_blood_circulation: ta ? 'மனித இரத்த ஓட்டம்' : 'Human blood circulation',
    position_time_graph: ta ? 'நிலை–நேர வரைபடம்' : 'Position–time graph',
  }[id];
}

export function Subject({ id, ta }: { id: BuiltInModuleId; ta: boolean }) {
  const math = id === 'position_time_graph';
  return (
    <div className={'subject ' + id} aria-hidden="true">
      <span>
        {math ? (ta ? 'கணிதம்' : 'Mathematics') : ta ? 'உயிரியல்' : 'Biology'}
      </span>
      <svg
        viewBox="0 0 160 92"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {math ? (
          <>
            <path
              d="M16 78L136 6V78Z"
              fill="#8680ed"
              opacity=".27"
              stroke="none"
            />
            <path
              d="M16 8v70h134M16 60h133M16 42h133M16 24h133M46 8v70M76 8v70M106 8v70M136 8v70"
              opacity=".25"
              strokeWidth="1.5"
            />
            <path d="M16 78L136 6" />
            {[0, 1, 2, 3, 4].map((i) => (
              <circle
                key={i}
                cx={16 + 30 * i}
                cy={78 - 18 * i}
                r="5"
                strokeWidth="2.5"
                fill="white"
              />
            ))}
          </>
        ) : id === 'reflex_arc' ? (
          <>
            <path d="M45 45Q28 30 30 11M34 30L14 25M18 26L9 13M42 44L8 50M20 48L12 63M43 47L29 74L10 78M33 68L40 82M45 44L57 19L72 12M56 22L52 9M46 45C84 24 90 65 123 43L145 16M121 45L150 45M124 44L145 70M138 61L132 78" />
            <circle
              cx="44"
              cy="44"
              r="21"
              stroke="none"
              fill="#27bf9c"
              opacity=".28"
            />
            <circle cx="44" cy="44" r="15" fill="#20b598" />
            {[
              [9, 13],
              [12, 63],
              [30, 11],
              [40, 82],
              [72, 12],
              [10, 78],
              [145, 16],
              [145, 70],
              [150, 45],
            ].map(([x, y]) => (
              <circle
                key={x * 100 + y}
                cx={x}
                cy={y}
                r="3.3"
                fill="#0e9182"
                stroke="none"
              />
            ))}
            <circle cx="44" cy="44" r="5" fill="white" />
            <path
              strokeWidth="9"
              stroke="#128478"
              d="M68 39l9 3M87 47l10 2M107 49l8-2"
            />
          </>
        ) : (
          <>
            <path
              d="M78 79C66 68 29 49 29 27C29 5 62 0 79 24C96 0 129 5 129 27C129 49 92 69 78 79Z"
              fill="#ff8179"
              stroke="none"
              opacity=".58"
            />
            <path
              stroke="white"
              strokeWidth="8"
              d="M25 45H51L62 30L73 61L83 40L91 45H132"
            />
            <path
              strokeWidth="3.7"
              d="M34 44C14 10 55-7 79 24C99-4 139 6 125 39M43 55L78 81L115 53M5 45H51L62 30L73 61L83 40L91 45H152"
            />
          </>
        )}
      </svg>
    </div>
  );
}
export function PendingLesson({
  id,
  ta,
  pending,
}: {
  id: BuiltInModuleId;
  ta: boolean;
  pending: boolean;
}) {
  const title = lessonTitle(id, ta);
  return (
    <article className="module-card pending">
      <Subject id={id} ta={ta} />
      <h3>{title}</h3>
      <p id={'btn-blocked-module-' + id}>
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <rect x="5" y="10" width="14" height="11" rx="3" />
          <path d="M8 10V7a4 4 0 118 0v3" />
        </svg>
        {pending
          ? ta
            ? 'மதிப்பாய்வில் உள்ளது'
            : 'Awaiting review'
          : ta
            ? 'தற்போது கிடைக்கவில்லை'
            : 'Currently unavailable'}
      </p>
    </article>
  );
}
