/** Part of the day for the wallpaper's sky, in the patient's time zone. */
export type TimeOfDay = 'dawn' | 'day' | 'evening' | 'night';

export function hourIn(date: Date, timeZone: string): number {
  const h = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(date);
  return Number(h) % 24;
}

/** 05–07 dawn, 08–16 day, 17–18 evening, 19–04 night. */
export function timeOfDay(date: Date, timeZone: string): TimeOfDay {
  const h = hourIn(date, timeZone);
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 19) return 'evening';
  return 'night';
}
