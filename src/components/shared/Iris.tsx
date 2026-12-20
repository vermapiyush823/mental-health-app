export function Logo() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <g fill="currentColor">
        <path d="M19 36C6 35 1 27 3 15q15 0 16 21" />
        <path d="M21 36q1-20 16-21 3 19-16 21" opacity=".68" />
        <path d="M20 24Q8 11 20 2q12 10 0 22" />
      </g>
    </svg>
  );
}
const colors = ["#b4b9f1", "#a5d6ef", "#ffd697", "#a5dcc0", "#ffaea0"];
const faces = [
  "M25 43Q32 34 39 43",
  "M26 42Q32 37 38 42",
  "M26 40H38",
  "M24 38Q32 48 40 38",
  "M23 37Q32 52 41 37",
];
export function Face({ value }: { value: number }) {
  const i = value - 1;
  const shapes = [
    <rect key="0" x="4" y="6" width="56" height="52" rx="19" />,
    <path key="1" d="M32 3Q50 3 58 28T32 60Q2 61 4 36T32 3" />,
    <circle key="2" cx="32" cy="32" r="29" />,
    <path
      key="3"
      d="M32 8C50-5 66 17 56 32C67 52 47 66 32 56C15 68-3 47 8 32C-3 15 17-4 32 8"
    />,
    <path
      key="4"
      d="M22 10Q32-8 42 10Q62 5 55 24Q72 35 54 43Q57 63 39 55Q26 70 19 52Q-2 54 9 37Q-5 22 14 20Q10 8 22 10"
    />,
  ];
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" fill={colors[i]}>
      {shapes[i]}
      <g stroke="#383043" strokeLinecap="round" strokeWidth="3" fill="none">
        <path
          d={i === 4 ? "M17 30q4-8 9 0M38 30q4-8 9 0" : "M22 27v3M42 27v3"}
        />
        <path d={faces[i]} />
      </g>
      <g fill="#dd6b65" opacity=".35">
        <ellipse cx="15" cy="36" rx="5" ry="2.6" />
        <ellipse cx="49" cy="36" rx="5" ry="2.6" />
      </g>
    </svg>
  );
}
export function Flower() {
  return (
    <svg viewBox="-110 -110 220 220" className="flower" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <ellipse
          key={i}
          cx="0"
          cy="-43"
          rx="31"
          ry="58"
          transform={`rotate(${i * 30})`}
          fill="currentColor"
          fillOpacity=".085"
          stroke="currentColor"
          strokeOpacity=".35"
        />
      ))}
      <circle r="22" fill="#ffce91" />
    </svg>
  );
}
