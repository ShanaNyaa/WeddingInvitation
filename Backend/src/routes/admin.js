import { Router } from 'express'
import multer from 'multer'
import supabase, { uploadAsset } from '../lib/supabase.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
})

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

function generateSecretKey(familyName) {
  const prefix = familyName
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3)
    .padEnd(3, 'X')

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let suffix = ''
  const array = new Uint8Array(4)
  crypto.getRandomValues(array)
  for (const byte of array) {
    suffix += chars[byte % chars.length]
  }

  return `${prefix}-${suffix}`
}

// GET /api/admin/keys
router.get('/keys', async (req, res) => {
  const { data, error } = await supabase
    .from('invite_keys')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) return res.status(500).json({ error: 'Failed to load keys' })
  res.json(data)
})

// POST /api/admin/keys
router.post('/keys', async (req, res) => {
  const { family_name, seat_limit } = req.body
  if (!family_name || !seat_limit) {
    return res.status(400).json({ error: 'family_name and seat_limit are required' })
  }

  const limit = parseInt(seat_limit, 10)
  if (isNaN(limit) || limit < 1) {
    return res.status(400).json({ error: 'seat_limit must be a positive integer' })
  }

  const secret = generateSecretKey(family_name.trim())

  const { error } = await supabase.from('invite_keys').insert({
    family_name: family_name.trim(),
    secret_key: secret,
    seat_limit: limit,
  })

  if (error) return res.status(500).json({ error: error.message })
  res.status(201).json({ secret_key: secret })
})

// PUT /api/admin/keys/:id/regenerate
router.put('/keys/:id/regenerate', async (req, res) => {
  const { data: key, error: fetchError } = await supabase
    .from('invite_keys')
    .select('family_name')
    .eq('id', req.params.id)
    .single()

  if (fetchError || !key) return res.status(404).json({ error: 'Key not found' })

  const newSecret = generateSecretKey(key.family_name)

  const { error } = await supabase
    .from('invite_keys')
    .update({ secret_key: newSecret, seats_used: 0, is_active: true })
    .eq('id', req.params.id)

  if (error) return res.status(500).json({ error: error.message })
  res.json({ secret_key: newSecret })
})

// DELETE /api/admin/keys/:id
router.delete('/keys/:id', async (req, res) => {
  const { error } = await supabase.from('invite_keys').delete().eq('id', req.params.id)
  if (error) return res.status(500).json({ error: error.message })
  res.json({ success: true })
})

// GET /api/admin/rsvps
router.get('/rsvps', async (req, res) => {
  const { data: keys, error: keysError } = await supabase
    .from('invite_keys')
    .select('id, family_name, seat_limit, seats_used')
    .order('created_at', { ascending: false })

  const { data: guests, error: guestsError } = await supabase
    .from('rsvp_guests')
    .select('id, invite_key_id, full_name, phone_number, registered_at')
    .order('registered_at', { ascending: true })

  if (keysError || guestsError) return res.status(500).json({ error: 'Failed to load RSVPs' })

  const groups = keys.map((k) => ({
    key: k,
    guests: guests.filter((g) => g.invite_key_id === k.id),
  }))

  res.json({
    groups,
    totals: {
      registered: guests.length,
      capacity: keys.reduce((sum, k) => sum + k.seat_limit, 0),
    },
  })
})

// GET /api/admin/invitation
router.get('/invitation', async (req, res) => {
  const { data, error } = await supabase
    .from('invitation_content')
    .select('*')
    .eq('id', 1)
    .single()

  if (error) return res.status(500).json({ error: 'Failed to load invitation content' })
  res.json(data)
})

// PUT /api/admin/invitation
router.put('/invitation', async (req, res) => {
  const {
    couple_names, event_date, event_time, venue_name, venue_address, story_blurb, hero_image_url,
    venue_lat, venue_lng, venue_place_id, event_start_time, event_end_time,
    duitnow_qr_url, angpao_note, show_going_count,
  } = req.body

  // Coerce empty strings to null; validate coordinate ranges.
  const lat = venue_lat === '' || venue_lat === undefined || venue_lat === null ? null : Number(venue_lat)
  const lng = venue_lng === '' || venue_lng === undefined || venue_lng === null ? null : Number(venue_lng)

  if (lat !== null && (Number.isNaN(lat) || lat < -90 || lat > 90)) {
    return res.status(400).json({ error: 'venue_lat must be between -90 and 90' })
  }
  if (lng !== null && (Number.isNaN(lng) || lng < -180 || lng > 180)) {
    return res.status(400).json({ error: 'venue_lng must be between -180 and 180' })
  }

  const nullIfEmpty = (v) => (v === '' || v === undefined ? null : v)

  const { error } = await supabase
    .from('invitation_content')
    .update({
      couple_names: couple_names?.trim(),
      event_date: event_date || null,
      event_time: event_time?.trim(),
      venue_name: venue_name?.trim(),
      venue_address: venue_address?.trim(),
      story_blurb: story_blurb?.trim(),
      hero_image_url: hero_image_url?.trim(),
      venue_lat: lat,
      venue_lng: lng,
      venue_place_id: nullIfEmpty(venue_place_id?.trim?.() ?? venue_place_id),
      event_start_time: nullIfEmpty(event_start_time),
      event_end_time: nullIfEmpty(event_end_time),
      duitnow_qr_url: nullIfEmpty(duitnow_qr_url?.trim?.() ?? duitnow_qr_url),
      angpao_note: nullIfEmpty(angpao_note?.trim?.() ?? angpao_note),
      show_going_count: show_going_count === true || show_going_count === 'true',
    })
    .eq('id', 1)

  if (error) return res.status(500).json({ error: error.message })
  res.json({ success: true })
})

// ============================================================
// FAQ CRUD
// ============================================================

// GET /api/admin/faqs — all FAQs incl. hidden, ordered
router.get('/faqs', async (req, res) => {
  const { data, error } = await supabase
    .from('faqs')
    .select('*')
    .order('sort_order', { ascending: true })

  if (error) return res.status(500).json({ error: 'Failed to load FAQs' })
  res.json(data)
})

// POST /api/admin/faqs — append at end
router.post('/faqs', async (req, res) => {
  const { question, answer } = req.body
  if (!question?.trim() || !answer?.trim()) {
    return res.status(400).json({ error: 'question and answer are required' })
  }

  const { data: maxRow } = await supabase
    .from('faqs')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle()

  const nextOrder = (maxRow?.sort_order ?? 0) + 1

  const { data, error } = await supabase
    .from('faqs')
    .insert({ question: question.trim(), answer: answer.trim(), sort_order: nextOrder })
    .select()
    .single()

  if (error) return res.status(500).json({ error: error.message })
  res.status(201).json(data)
})

// PUT /api/admin/faqs/:id
router.put('/faqs/:id', async (req, res) => {
  const { question, answer, is_visible, sort_order } = req.body
  const patch = {}
  if (question !== undefined) patch.question = String(question).trim()
  if (answer !== undefined) patch.answer = String(answer).trim()
  if (is_visible !== undefined) patch.is_visible = is_visible === true || is_visible === 'true'
  if (sort_order !== undefined) patch.sort_order = parseInt(sort_order, 10)

  if (Object.keys(patch).length === 0) {
    return res.status(400).json({ error: 'No fields to update' })
  }

  const { error } = await supabase.from('faqs').update(patch).eq('id', req.params.id)
  if (error) return res.status(500).json({ error: error.message })
  res.json({ success: true })
})

// DELETE /api/admin/faqs/:id
router.delete('/faqs/:id', async (req, res) => {
  const { error } = await supabase.from('faqs').delete().eq('id', req.params.id)
  if (error) return res.status(500).json({ error: error.message })
  res.json({ success: true })
})

// ============================================================
// Image upload
// ============================================================

// POST /api/admin/upload — single image → invitation-assets bucket
router.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided' })

  if (!ALLOWED_IMAGE_TYPES.includes(req.file.mimetype)) {
    return res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are allowed' })
  }

  const safeName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')
  const path = `duitnow/${Date.now()}-${safeName}`

  try {
    const url = await uploadAsset(path, req.file.buffer, req.file.mimetype)
    res.status(201).json({ url })
  } catch (err) {
    res.status(500).json({ error: err.message || 'Upload failed' })
  }
})

// Multer error handler (e.g. file too large) → clean JSON response
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Image must be 5 MB or smaller' })
    }
    return res.status(400).json({ error: err.message })
  }
  next(err)
})

export default router
