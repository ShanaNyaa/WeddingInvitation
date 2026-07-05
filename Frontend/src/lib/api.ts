const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

export interface Faq {
  id: string
  question: string
  answer: string
  sort_order: number
  is_visible?: boolean
  created_at?: string
}

export interface InvitationContent {
  couple_names: string
  event_date: string
  event_time: string
  venue_name: string
  venue_address: string
  story_blurb: string | null
  hero_image_url: string | null
  venue_lat: number | null
  venue_lng: number | null
  venue_place_id: string | null
  event_start_time: string | null
  event_end_time: string | null
  duitnow_qr_url: string | null
  angpao_note: string | null
  show_going_count: boolean
  faqs?: Faq[]
  going_count?: number | null
}

export interface InviteKey {
  id: string
  family_name: string
  secret_key: string
  seat_limit: number
  seats_used: number
  is_active: boolean
  created_at: string
  seats_remaining: number
}

export interface RsvpGuest {
  id: string
  full_name: string
  phone_number: string
  registered_at: string
}

export interface RsvpGroup {
  key: InviteKey
  guests: RsvpGuest[]
}

export interface RsvpTotals {
  registered: number
  capacity: number
}

function getToken(): string | null {
  return localStorage.getItem('wedding_admin_token')
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }
  const token = getToken()
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${API_URL}${path}`, { ...options, headers })

  if (res.status === 401) {
    localStorage.removeItem('wedding_admin_token')
    localStorage.removeItem('wedding_admin_email')
  }

  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data as T
}

export const api = {
  // Public
  getInvitation: () => request<InvitationContent>('/api/invitation'),
  validateKey: (secret_key: string) =>
    request<InviteKey>('/api/rsvp/validate', { method: 'POST', body: JSON.stringify({ secret_key }) }),
  registerGuests: (invite_key_id: string, guests: { full_name: string; phone: string }[]) =>
    request<void>('/api/rsvp/register', { method: 'POST', body: JSON.stringify({ invite_key_id, guests }) }),

  // Auth
  login: (email: string, password: string) =>
    request<{ token: string; email: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  me: () => request<{ email: string }>('/api/auth/me'),

  // Admin — invite keys
  getKeys: () => request<InviteKey[]>('/api/admin/keys'),
  createKey: (family_name: string, seat_limit: number) =>
    request<InviteKey>('/api/admin/keys', { method: 'POST', body: JSON.stringify({ family_name, seat_limit }) }),
  regenerateKey: (id: string) =>
    request<InviteKey>(`/api/admin/keys/${id}/regenerate`, { method: 'PUT' }),
  deleteKey: (id: string) =>
    request<void>(`/api/admin/keys/${id}`, { method: 'DELETE' }),

  // Admin — RSVPs
  getRsvps: () => request<{ groups: RsvpGroup[]; totals: RsvpTotals }>('/api/admin/rsvps'),

  // Admin — invitation content
  getAdminInvitation: () => request<InvitationContent>('/api/admin/invitation'),
  updateInvitation: (fields: Partial<InvitationContent>) =>
    request<void>('/api/admin/invitation', { method: 'PUT', body: JSON.stringify(fields) }),

  // Admin — FAQs
  getFaqs: () => request<Faq[]>('/api/admin/faqs'),
  createFaq: (question: string, answer: string) =>
    request<Faq>('/api/admin/faqs', { method: 'POST', body: JSON.stringify({ question, answer }) }),
  updateFaq: (id: string, fields: Partial<Pick<Faq, 'question' | 'answer' | 'is_visible' | 'sort_order'>>) =>
    request<void>(`/api/admin/faqs/${id}`, { method: 'PUT', body: JSON.stringify(fields) }),
  deleteFaq: (id: string) =>
    request<void>(`/api/admin/faqs/${id}`, { method: 'DELETE' }),

  // Admin — image upload (multipart; do not set Content-Type manually)
  uploadImage: async (file: File): Promise<{ url: string }> => {
    const formData = new FormData()
    formData.append('file', file)
    const token = localStorage.getItem('wedding_admin_token')
    const res = await fetch(`${API_URL}/api/admin/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    })
    if (res.status === 401) {
      localStorage.removeItem('wedding_admin_token')
      localStorage.removeItem('wedding_admin_email')
    }
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Upload failed')
    return data as { url: string }
  },

  // Session helpers
  saveSession: (token: string, email: string): void => {
    localStorage.setItem('wedding_admin_token', token)
    localStorage.setItem('wedding_admin_email', email)
  },
  clearSession: (): void => {
    localStorage.removeItem('wedding_admin_token')
    localStorage.removeItem('wedding_admin_email')
  },
  getEmail: (): string | null => localStorage.getItem('wedding_admin_email'),
  isLoggedIn: (): boolean => !!localStorage.getItem('wedding_admin_token'),
}
