export const YEAR = 2027;
export const NEVER_DATE = `${YEAR}-12-31`;
export const QUITTERS_DAY = `${YEAR}-01-08`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Today's date in the device's own time zone, as YYYY-MM-DD. */
export function today(): string {
  return toISO(new Date());
}

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86_400_000);
}

export function fmt(s: string): string {
  if (s === NEVER_DATE) return 'Never';
  const d = parseISO(s);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** Consecutive check-in days ending today or yesterday. */
export function streak(checkins: string[], now = today()): number {
  const set = new Set(checkins);
  let day = set.has(now) ? now : addDays(now, -1);
  let n = 0;
  while (set.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Still going = checked in today or yesterday, or the pool is brand new. */
export function stillGoing(checkins: string[], createdAt: string, now = today()): boolean {
  if (checkins.includes(now) || checkins.includes(addDays(now, -1))) return true;
  return daysBetween(toISO(new Date(createdAt)), now) <= 1;
}

/** Quick date choices for friends picking a quit date. */
export function quickPicks(now = today()): { label: string; date: string }[] {
  const options = [
    { label: 'Tomorrow', date: addDays(now, 1) },
    { label: "Quitter's Day", date: QUITTERS_DAY },
    { label: 'Jan 15', date: `${YEAR}-01-15` },
    { label: 'Feb 1', date: `${YEAR}-02-01` },
    { label: 'Valentine’s', date: `${YEAR}-02-14` },
    { label: 'March', date: `${YEAR}-03-01` },
    { label: 'Summer', date: `${YEAR}-06-21` },
    { label: 'They’ll make it', date: NEVER_DATE },
  ];
  return options.filter((o) => o.date > now);
}
