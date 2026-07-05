import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MapPin, Navigation } from 'lucide-react'

export default function VenueMap({
  lat,
  lng,
  venueName,
}: {
  lat: number | null
  lng: number | null
  venueName?: string | null
}) {
  if (lat == null || lng == null) return null

  const embedSrc = `https://www.google.com/maps?q=${lat},${lng}&z=16&output=embed`
  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
  const wazeUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`
  const appleUrl = `https://maps.apple.com/?daddr=${lat},${lng}`

  const links = [
    { label: 'Google Maps', url: googleUrl },
    { label: 'Waze', url: wazeUrl },
    { label: 'Apple Maps', url: appleUrl },
  ]

  return (
    <Card className="overflow-hidden">
      <div className="aspect-[16/10] w-full">
        <iframe
          title={venueName ? `Map to ${venueName}` : 'Venue map'}
          src={embedSrc}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="w-full h-full border-0"
        />
      </div>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
          <MapPin className="h-4 w-4 shrink-0" />
          <span>Get directions</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          {links.map((l) => (
            <Button
              key={l.label}
              variant="outline"
              asChild
              className="flex-1"
            >
              <a href={l.url} target="_blank" rel="noopener noreferrer">
                <Navigation className="h-4 w-4 mr-2" />
                {l.label}
              </a>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
