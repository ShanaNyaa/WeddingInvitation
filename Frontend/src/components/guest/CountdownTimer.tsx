import { useEffect, useState } from 'react'
import { getEventStart } from '../../lib/eventDateTime'

type Remaining = { days: number; hours: number; minutes: number; seconds: number }

function computeRemaining(target: Date): Remaining | null {
  const diff = target.getTime() - Date.now()
  if (diff <= 0) return null
  const totalSeconds = Math.floor(diff / 1000)
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  }
}

function Unit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center min-w-14 sm:min-w-16">
      <span className="text-3xl sm:text-4xl font-light tabular-nums tracking-tight">
        {String(value).padStart(2, '0')}
      </span>
      <span className="text-xs uppercase tracking-widest text-muted-foreground mt-1">{label}</span>
    </div>
  )
}

export default function CountdownTimer({
  eventDate,
  startTime,
}: {
  eventDate: string | null
  startTime: string | null
}) {
  const target = getEventStart(eventDate, startTime)
  const [remaining, setRemaining] = useState<Remaining | null>(() =>
    target ? computeRemaining(target) : null,
  )
  const [passed, setPassed] = useState<boolean>(() =>
    target ? target.getTime() - Date.now() <= 0 : false,
  )

  useEffect(() => {
    if (!target) return
    const tick = () => {
      const next = computeRemaining(target)
      if (next === null) {
        setPassed(true)
        setRemaining(null)
      } else {
        setRemaining(next)
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [target?.getTime()])

  if (!target) return null

  if (passed) {
    return (
      <p className="text-center text-lg text-muted-foreground">
        The big day is here! 💍
      </p>
    )
  }

  if (!remaining) return null

  return (
    <div className="flex items-center justify-center gap-4 sm:gap-6" aria-label="Countdown to the wedding">
      <Unit value={remaining.days} label="Days" />
      <Unit value={remaining.hours} label="Hours" />
      <Unit value={remaining.minutes} label="Minutes" />
      <Unit value={remaining.seconds} label="Seconds" />
    </div>
  )
}
