// Shared event date/time helpers.
// Event date/time are stored in Asia/Kuala_Lumpur (UTC+8, no DST).
// We build absolute instants using an explicit +08:00 offset so the result
// is correct regardless of the viewer's local timezone.

const KL_OFFSET = '+08:00'

function normalizeTime(time: string | null | undefined): string {
  if (!time) return '00:00:00'
  // Accept "HH:MM" or "HH:MM:SS"
  const parts = time.split(':')
  const hh = (parts[0] ?? '00').padStart(2, '0')
  const mm = (parts[1] ?? '00').padStart(2, '0')
  const ss = (parts[2] ?? '00').padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

/** Absolute start instant of the event, or null if no date. */
export function getEventStart(eventDate: string | null | undefined, startTime: string | null | undefined): Date | null {
  if (!eventDate) return null
  return new Date(`${eventDate}T${normalizeTime(startTime)}${KL_OFFSET}`)
}

/** Absolute end instant — uses end time if set, otherwise start + 3h. */
export function getEventEnd(
  eventDate: string | null | undefined,
  startTime: string | null | undefined,
  endTime: string | null | undefined,
): Date | null {
  const start = getEventStart(eventDate, startTime)
  if (!start) return null
  if (endTime) {
    return new Date(`${eventDate}T${normalizeTime(endTime)}${KL_OFFSET}`)
  }
  return new Date(start.getTime() + 3 * 60 * 60 * 1000)
}
