import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.')
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

// Public-read bucket for invitation assets (DuitNow QR now; hero image later).
// Must be created once in the Supabase dashboard → Storage.
export const ASSETS_BUCKET = 'invitation-assets'

/**
 * Upload a buffer to the invitation-assets bucket and return its public URL.
 * @param {string} path - object path within the bucket, e.g. `duitnow/123-qr.png`
 * @param {Buffer} buffer - file contents
 * @param {string} contentType - MIME type
 * @returns {Promise<string>} public URL
 */
export async function uploadAsset(path, buffer, contentType) {
  const { error } = await supabase.storage
    .from(ASSETS_BUCKET)
    .upload(path, buffer, { contentType, upsert: false })

  if (error) throw error

  const { data } = supabase.storage.from(ASSETS_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export default supabase
