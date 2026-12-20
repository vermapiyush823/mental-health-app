export default function Landscape() {
  return (
    <svg className="land" aria-hidden="true" viewBox="0 0 570 365" fill="none">
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stop-color="#ffebbd" />
          <stop offset="1" stop-color="#ffafa2" />
        </linearGradient>
        <linearGradient id="ridge" x2="0" y2="1">
          <stop stop-color="#a195db" />
          <stop offset="1" stop-color="#65549f" />
        </linearGradient>
        <filter id="texture">
          <feTurbulence
            baseFrequency=".51"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <clipPath id="cut">
          <path d="M0 365Q120 361 192 277Q273 177 348 190L570 120V365Z" />
        </clipPath>
      </defs>
      <g stroke="#fff" strokeOpacity=".55">
        <circle cx="379" cy="170" r="139" />
        <circle cx="379" cy="170" r="119" />
      </g>
      <circle cx="379" cy="170" r="91" fill="url(#sun)" />
      <path d="M102 337Q173 199 297 199T570 108V365H102" fill="#c4b9ee" />
      <path
        d="M0 365Q116 364 196 278T356 210Q414 228 483 172T570 128V365Z"
        fill="url(#ridge)"
      />
      <path d="M0 365Q81 362 171 309T331 252T570 213V365" fill="#7866b5" />
      <path
        d="M312 255Q493 266 319 288T383 365H525Q283 322 413 296T312 255"
        fill="#e0d4ff"
      />
      <path d="M570 204Q472 221 452 289T346 365H570Z" fill="#4d4489" />
      <path
        d="M25 365Q181 349 218 303T325 267Q195 310 306 365"
        fill="#554887"
      />
      <g clipPath="url(#cut)" opacity=".13">
        <path filter="url(#texture)" fill="white" d="M0 100H570V365H0Z" />
      </g>
      <g stroke="#554887" strokeWidth="2" strokeLinecap="round">
        <path d="M199 121q12-1 17 8 2-11 15-14M248 89q9 0 12 6 2-9 13-10M169 98q8 0 10 5 1-7 9-9" />
      </g>
      <g fill="#403771">
        {[
          [534, 234, 1.4],
          [506, 266, 1.05],
          [557, 288, 1.8],
          [475, 314, 1.1],
          [220, 347, 0.82],
          [193, 360, 0.7],
          [246, 323, 0.63],
        ].map(([x, y, k]) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${k})`}
            d="M0-61L-11-36H-6L-16-20H-9L-20 0H20L9-20H16L6-36H11Z"
          />
        ))}
      </g>
      <path
        fill="#fff"
        d="M479 48q1 12 11 12-10 0-11 13-1-13-12-13 11 0 12-12M144 178q0 10 9 10-9 0-9 10-1-10-10-10 9 0 10-10"
      />
    </svg>
  );
}
