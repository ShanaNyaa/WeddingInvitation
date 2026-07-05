import { Button } from '@/components/ui/button'
import { CalendarPlus, Apple } from 'lucide-react'
import { buildGoogleCalendarUrl, downloadIcs, type CalendarEvent } from '../../lib/calendar'

export default function AddToCalendar({ event }: { event: CalendarEvent }) {
  const googleUrl = buildGoogleCalendarUrl(event)
  if (!googleUrl) return null

  return (
    <div className="flex flex-col sm:flex-row gap-2">
      <Button variant="outline" asChild className="flex-1">
        <a href={googleUrl} target="_blank" rel="noopener noreferrer">
          <CalendarPlus className="h-4 w-4 mr-2" />
          Google Calendar
        </a>
      </Button>
      <Button
        variant="outline"
        className="flex-1"
        onClick={() => downloadIcs(event, 'wedding.ics')}
      >
        <Apple className="h-4 w-4 mr-2" />
        Apple / Other (.ics)
      </Button>
    </div>
  )
}
