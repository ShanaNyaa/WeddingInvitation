import { getEventStart, getEventEnd } from './eventDateTime'

/** Format a Date as UTC compact form: YYYYMMDDTHHMMSSZ */
function toUtcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

export interface CalendarEvent {
  title: string
  eventDate: string | null
  startTime: string | null
  endTime: string | null
  location: string
  description?: string
}

function resolveInstants(ev: CalendarEvent): { start: Date; end: Date } | null {
  const start = getEventStart(ev.eventDate, ev.startTime)
  const end = getEventEnd(ev.eventDate, ev.startTime, ev.endTime)
  if (!start || !end) return null
  return { start, end }
}

/** Google Calendar template URL with the event prefilled. */
export function buildGoogleCalendarUrl(ev: CalendarEvent): string | null {
  const instants = resolveInstants(ev)
  if (!instants) return null
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${toUtcStamp(instants.start)}/${toUtcStamp(instants.end)}`,
    location: ev.location,
  })
  if (ev.description) params.set('details', ev.description)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

function escapeIcs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

/** Build a minimal, valid .ics document string. */
export function buildIcs(ev: CalendarEvent): string | null {
  const instants = resolveInstants(ev)
  if (!instants) return null
  const uid = `${Date.now()}@wedding-invitation`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WeddingInvitation//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toUtcStamp(new Date())}`,
    `DTSTART:${toUtcStamp(instants.start)}`,
    `DTEND:${toUtcStamp(instants.end)}`,
    `SUMMARY:${escapeIcs(ev.title)}`,
    `LOCATION:${escapeIcs(ev.location)}`,
  ]
  if (ev.description) lines.push(`DESCRIPTION:${escapeIcs(ev.description)}`)
  lines.push('END:VEVENT', 'END:VCALENDAR')
  return lines.join('\r\n')
}

/** Trigger a client-side download of the .ics file. */
export function downloadIcs(ev: CalendarEvent, filename = 'wedding.ics'): void {
  const ics = buildIcs(ev)
  if (!ics) return
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
