import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { api } from '../../lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Upload, X } from 'lucide-react'

/**
 * Reusable image upload with live preview.
 * Uploads through the backend (api.uploadImage) and reports the resulting
 * public URL via onChange. Falls back to a manual URL field so the couple
 * can paste a link if the Storage bucket is not yet configured.
 */
export default function ImageUpload({
  value,
  onChange,
  label = 'Image',
  previewClassName = 'max-h-56',
}: {
  value: string
  onChange: (url: string) => void
  label?: string
  previewClassName?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const { url } = await api.uploadImage(file)
      onChange(url)
      toast.success(`${label} uploaded.`)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-3">
      {value && (
        <div className="relative inline-block rounded-lg overflow-hidden border">
          <img
            src={value}
            alt={`${label} preview`}
            className={`${previewClassName} object-contain bg-muted`}
            onError={(e) => { e.currentTarget.style.display = 'none' }}
          />
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label={`Remove ${label}`}
            className="absolute top-1 right-1 rounded-full bg-black/60 text-white p-1 hover:bg-black/80"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleFile}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          <Upload className="h-4 w-4 mr-2" />
          {uploading ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
        </Button>
      </div>

      <div className="space-y-1">
        <Input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="…or paste an image URL"
        />
        <p className="text-xs text-muted-foreground">
          PNG, JPEG, or WebP up to 5 MB. Pasting a URL also works if upload storage isn’t set up yet.
        </p>
      </div>
    </div>
  )
}
