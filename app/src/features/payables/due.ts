/** Due dates are calendar days ("2026-02-10"), never instants: no time zone moves them. */

/** The local calendar day of a date. */
export function toIsoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** A calendar day as local midnight, for Intl.DateTimeFormat. */
export function fromIsoDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && toIsoDate(fromIsoDate(value)) === value
}

/** Days past the due date in the user's calendar; 0 when due today or later. */
export function daysOverdue(dueDate: string, now = new Date()): number {
  // Date.parse reads both days as UTC midnights, so daylight saving never shortens a day.
  return Math.max(0, (Date.parse(toIsoDate(now)) - Date.parse(dueDate)) / 86_400_000)
}
