import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { api } from '../../lib/api'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import ImageUpload from './ImageUpload'
import VenuePicker, { type VenueSelection } from './VenuePicker'

type FormState = {
  couple_names: string
  event_date: string
  event_time: string
  event_start_time: string
  event_end_time: string
  venue_name: string
  venue_address: string
  venue_lat: string
  venue_lng: string
  venue_place_id: string
  story_blurb: string
  hero_image_url: string
  duitnow_qr_url: string
  angpao_note: string
  show_going_count: boolean
}

const EMPTY: FormState = {
  couple_names: '',
  event_date: '',
  event_time: '',
  event_start_time: '',
  event_end_time: '',
  venue_name: '',
  venue_address: '',
  venue_lat: '',
  venue_lng: '',
  venue_place_id: '',
  story_blurb: '',
  hero_image_url: '',
  duitnow_qr_url: '',
  angpao_note: '',
  show_going_count: false,
}

// time (HH:MM:SS) → HH:MM for native time input
function toTimeInput(v: string | null): string {
  if (!v) return ''
  return v.slice(0, 5)
}

export default function EditInvitationPanel() {
  const [form, setForm] = useState<FormState>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    async function fetchContent() {
      try {
        const data = await api.getAdminInvitation()
        setForm({
          couple_names: data.couple_names ?? '',
          event_date: data.event_date ?? '',
          event_time: data.event_time ?? '',
          event_start_time: toTimeInput(data.event_start_time),
          event_end_time: toTimeInput(data.event_end_time),
          venue_name: data.venue_name ?? '',
          venue_address: data.venue_address ?? '',
          venue_lat: data.venue_lat != null ? String(data.venue_lat) : '',
          venue_lng: data.venue_lng != null ? String(data.venue_lng) : '',
          venue_place_id: data.venue_place_id ?? '',
          story_blurb: data.story_blurb ?? '',
          hero_image_url: data.hero_image_url ?? '',
          duitnow_qr_url: data.duitnow_qr_url ?? '',
          angpao_note: data.angpao_note ?? '',
          show_going_count: data.show_going_count ?? false,
        })
      } catch (_) {}
      setLoading(false)
    }
    fetchContent()
  }, [])

  function set<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function handleVenueSelect(sel: VenueSelection) {
    setForm((prev) => ({
      ...prev,
      venue_name: sel.venue_name || prev.venue_name,
      venue_address: sel.venue_address || prev.venue_address,
      venue_lat: String(sel.venue_lat),
      venue_lng: String(sel.venue_lng),
      venue_place_id: sel.venue_place_id,
    }))
    toast.success('Venue location selected.')
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.updateInvitation({
        couple_names: form.couple_names.trim(),
        event_date: form.event_date || undefined,
        event_time: form.event_time.trim(),
        event_start_time: form.event_start_time || null,
        event_end_time: form.event_end_time || null,
        venue_name: form.venue_name.trim(),
        venue_address: form.venue_address.trim(),
        venue_lat: form.venue_lat === '' ? null : Number(form.venue_lat),
        venue_lng: form.venue_lng === '' ? null : Number(form.venue_lng),
        venue_place_id: form.venue_place_id || null,
        story_blurb: form.story_blurb.trim(),
        hero_image_url: form.hero_image_url.trim(),
        duitnow_qr_url: form.duitnow_qr_url.trim() || null,
        angpao_note: form.angpao_note.trim() || null,
        show_going_count: form.show_going_count,
      })
      toast.success('Invitation updated successfully.')
    } catch (err) {
      toast.error((err as Error).message)
    }
    setSaving(false)
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading content…</p>
  }

  const hasCoords = form.venue_lat !== '' && form.venue_lng !== ''

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {/* Hero image */}
      <div className="space-y-3">
        <Label>Hero Image</Label>
        <ImageUpload
          value={form.hero_image_url}
          onChange={(url) => set('hero_image_url', url)}
          label="Hero image"
          previewClassName="max-h-96 w-full"
        />
      </div>

      <Separator />

      {/* Basics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <div className="space-y-1">
            <Label htmlFor="couple-names">Couple Names</Label>
            <Input
              id="couple-names"
              type="text"
              required
              value={form.couple_names}
              onChange={(e) => set('couple_names', e.target.value)}
              placeholder="e.g. Ali & Siti"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="event-date">Event Date</Label>
            <Input
              id="event-date"
              type="date"
              value={form.event_date}
              onChange={(e) => set('event_date', e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="event-time">Event Time (display text)</Label>
            <Input
              id="event-time"
              type="text"
              value={form.event_time}
              onChange={(e) => set('event_time', e.target.value)}
              placeholder="e.g. 11:00 AM"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 space-y-1">
              <Label htmlFor="event-start-time">Start Time</Label>
              <Input
                id="event-start-time"
                type="time"
                value={form.event_start_time}
                onChange={(e) => set('event_start_time', e.target.value)}
              />
            </div>
            <div className="flex-1 space-y-1">
              <Label htmlFor="event-end-time">End Time</Label>
              <Input
                id="event-end-time"
                type="time"
                value={form.event_end_time}
                onChange={(e) => set('event_end_time', e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Start / End times power the countdown and add-to-calendar. If End is empty, calendar uses Start + 3 hours.
          </p>
        </div>

        <div className="space-y-6">
          <div className="space-y-1">
            <Label htmlFor="story-blurb">Our Story</Label>
            <Textarea
              id="story-blurb"
              rows={4}
              value={form.story_blurb}
              onChange={(e) => set('story_blurb', e.target.value)}
              placeholder="A short paragraph about the couple…"
            />
          </div>
        </div>
      </div>

      <Separator />

      {/* Location group */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold">Location</h3>
        <VenuePicker onSelect={handleVenueSelect} hasCoords={hasCoords} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-1">
            <Label htmlFor="venue-name">Venue Name</Label>
            <Input
              id="venue-name"
              type="text"
              value={form.venue_name}
              onChange={(e) => set('venue_name', e.target.value)}
              placeholder="e.g. Dewan Serbaguna"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="venue-address">Venue Address</Label>
            <Textarea
              id="venue-address"
              rows={2}
              value={form.venue_address}
              onChange={(e) => set('venue_address', e.target.value)}
              placeholder="Full address"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 space-y-1">
            <Label htmlFor="venue-lat">Latitude</Label>
            <Input
              id="venue-lat"
              type="text"
              inputMode="decimal"
              value={form.venue_lat}
              onChange={(e) => set('venue_lat', e.target.value)}
              placeholder="e.g. 3.1390"
            />
          </div>
          <div className="flex-1 space-y-1">
            <Label htmlFor="venue-lng">Longitude</Label>
            <Input
              id="venue-lng"
              type="text"
              inputMode="decimal"
              value={form.venue_lng}
              onChange={(e) => set('venue_lng', e.target.value)}
              placeholder="e.g. 101.6869"
            />
          </div>
        </div>

        {hasCoords && (
          <div className="rounded-lg overflow-hidden border aspect-[16/9] max-w-lg">
            <iframe
              title="Selected venue preview"
              src={`https://www.google.com/maps?q=${form.venue_lat},${form.venue_lng}&z=16&output=embed`}
              loading="lazy"
              className="w-full h-full border-0"
            />
          </div>
        )}
      </div>

      <Separator />

      {/* e-Angpao group */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold">DuitNow e-Angpao</h3>
        <div className="space-y-2">
          <Label>DuitNow QR Image</Label>
          <ImageUpload
            value={form.duitnow_qr_url}
            onChange={(url) => set('duitnow_qr_url', url)}
            label="DuitNow QR"
            previewClassName="max-h-64"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="angpao-note">Angpao Note (optional)</Label>
          <Textarea
            id="angpao-note"
            rows={2}
            value={form.angpao_note}
            onChange={(e) => set('angpao_note', e.target.value)}
            placeholder="e.g. Account name / a short blessing"
          />
        </div>
      </div>

      <Separator />

      {/* Options group */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold">Options</h3>
        <div className="flex items-center gap-3">
          <Switch
            id="show-going-count"
            checked={form.show_going_count}
            onCheckedChange={(v) => set('show_going_count', v)}
          />
          <Label htmlFor="show-going-count">Show “X guests are coming so far” on the guest page</Label>
        </div>
      </div>

      <Button type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Save Changes'}
      </Button>
    </form>
  )
}
