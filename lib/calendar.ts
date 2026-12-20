export const labels = ["Very low", "Low", "Okay", "Good", "Great"];
export type Entry = {
  _id: string;
  date: string;
  reported?: number;
  note?: string;
  score?: number;
  moodInput?: Record<string, string | number>;
  reccommendations?: { recommendation: string }[];
};
export function localDate(date: Date | string, zone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(date));
  return ["year", "month", "day"]
    .map((k) => parts.find((p) => p.type === k)?.value)
    .join("-");
}
export function calendar(
  entries: Entry[],
  zone: string,
  now = new Date(),
  length = 7,
) {
  const end = Date.parse(localDate(now, zone));
  const days = Array.from({ length }, (_, i) => ({
    date: new Date(end - (length - i - 1) * 86400000)
      .toISOString()
      .slice(0, 10),
    entries: [] as Entry[],
  }));
  const map = new Map(days.map((d) => [d.date, d]));
  for (const e of [...entries].sort(
    (a, b) => +new Date(a.date) - +new Date(b.date),
  )) {
    if (Number.isFinite(+new Date(e.date)))
      map.get(localDate(e.date, zone))?.entries.push(e);
  }
  const recorded = days.flatMap((d) => d.entries.slice(-1));
  function average(key: "reported" | "score") {
    const values = recorded
      .map((e) => e[key])
      .filter((n): n is number => Number.isFinite(n));
    return values.length
      ? values.reduce((a, b) => a + b, 0) / values.length
      : null;
  }
  return {
    days,
    latest: recorded.at(-1) ?? null,
    count: recorded.length,
    reported: average("reported"),
    score: average("score"),
    zone,
  };
}
export type Summary = ReturnType<typeof calendar>;
export const details = {
  day_rating: "Describe your day",
  water_intake: "Water (litres)",
  people_met: "People met",
  exercise: "Exercise (minutes)",
  sleep: "Sleep (hours)",
  screen_time: "Screen time (hours)",
  outdoor_time: "Time outdoors (hours)",
  stress_level: "Stress",
  food_quality: "Food quality",
};
export const choices: Record<string, string[]> = {
  stress_level: ["Low", "Medium", "High"],
  food_quality: ["Healthy", "Moderate", "Unhealthy"],
};
export const limits: Record<string, number> = {
  water_intake: 50,
  people_met: 100000,
  exercise: 1440,
  sleep: 24,
  screen_time: 24,
  outdoor_time: 24,
};
