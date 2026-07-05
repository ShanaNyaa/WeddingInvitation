import { useEffect, useRef, useState } from 'react'
import { Label } from '@/components/ui/label'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    google?: any
  }
}

const RAW_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
// Treat an empty value or the .env.local.example placeholder as "no key".
const API_KEY =
  RAW_KEY && RAW_KEY !== 'your_google_maps_browser_key' ? RAW_KEY : undefined

// Loads the Maps JS bootstrap loader once, using Google's official dynamic
// library import snippet. This defines `google.maps.importLibrary` as a
// synchronous queueing shim immediately — avoiding a race where a plain
// `<script src="...">` tag's `onload` can fire before Google's internal
// async init finishes attaching `importLibrary` for real.
function loadMapsScript(): Promise<any> {
  if (window.google?.maps?.importLibrary) return window.google.maps.importLibrary('places')

  ;(g => {
    let h: Promise<void> | undefined
    let a: HTMLScriptElement
    let k: string
    const p = 'The Google Maps JavaScript API'
    const c = 'google'
    const l = 'importLibrary'
    const q = '__ib__'
    const m = document
    let b: any = window
    b = b[c] || (b[c] = {})
    const d = b.maps || (b.maps = {})
    const r = new Set<string>()
    const e = new URLSearchParams()
    const u = () =>
      h ||
      (h = new Promise<void>((f, n) => {
        a = m.createElement('script')
        e.set('libraries', [...r].join(','))
        for (k in g) e.set(k.replace(/[A-Z]/g, (t) => '_' + t[0].toLowerCase()), (g as any)[k])
        e.set('callback', c + '.maps.' + q)
        a.src = `https://maps.${c}apis.com/maps/api/js?` + e
        ;(d as any)[q] = f
        a.onerror = () => (h = undefined) || n(Error(p + ' could not load.'))
        a.nonce = (m.querySelector('script[nonce]') as HTMLScriptElement | null)?.nonce || ''
        m.head.append(a)
      }))
    ;(d as any)[l]
      ? console.warn(p + ' only loads once. Ignoring:', g)
      : ((d as any)[l] = (f: string, ...n: unknown[]) => r.add(f) && u().then(() => (d as any)[l](f, ...n)))
  })({ key: API_KEY, v: 'weekly' })

  return window.google.maps.importLibrary('places')
}

export interface VenueSelection {
  venue_name: string
  venue_address: string
  venue_lat: number
  venue_lng: number
  venue_place_id: string
}

export default function VenuePicker({
  onSelect,
  hasCoords,
}: {
  onSelect: (sel: VenueSelection) => void
  hasCoords: boolean
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!API_KEY) {
      setFailed(true)
      return
    }
    let cancelled = false

    loadMapsScript()
      .then((placesLib) => {
        if (cancelled || !containerRef.current) return

        // Modern Places widget — replaces the deprecated `Autocomplete` class.
        // Renders its own custom element (<gmp-place-autocomplete>) with a
        // built-in input; we no longer attach to our own <input>.
        const { PlaceAutocompleteElement } = placesLib
        const el = new PlaceAutocompleteElement()
        el.placeholder = 'Type a venue or place name…'

        el.addEventListener('gmp-select', async (event: any) => {
          const place = event.placePrediction.toPlace()
          // Field mask keeps requests to only what we need (cost optimization).
          await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location', 'id'] })
          if (!place.location) return
          onSelect({
            venue_name: place.displayName || '',
            venue_address: place.formattedAddress || '',
            venue_lat: place.location.lat(),
            venue_lng: place.location.lng(),
            venue_place_id: place.id || '',
          })
        })

        containerRef.current.innerHTML = ''
        containerRef.current.appendChild(el)
        setReady(true)
      })
      .catch(() => setFailed(true))

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (failed || !API_KEY) {
    // Graceful fallback — the plain venue name/address/coords fields below
    // remain fully editable. No crash when the key is missing.
    return (
      <p className="text-xs text-muted-foreground">
        Venue search is unavailable ({!API_KEY ? 'no Google Maps key configured' : 'Maps failed to load'}).
        You can still enter the venue details and coordinates manually below.
      </p>
    )
  }

  return (
    <div className="space-y-1">
      <Label htmlFor="venue-search">Search for your venue</Label>
      <div ref={containerRef} id="venue-search" className="gmp-place-autocomplete-wrapper" />
      {!ready && <p className="text-xs text-muted-foreground">Loading venue search…</p>}
      <p className="text-xs text-muted-foreground">
        {hasCoords
          ? 'Selecting a new result will update the venue name, address, and coordinates.'
          : 'Select a result to auto-fill the venue name, address, and map location.'}
      </p>
    </div>
  )
}
