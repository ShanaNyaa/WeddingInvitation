import { Card, CardContent } from '@/components/ui/card'

export default function EAngpaoSection({
  qrUrl,
  note,
}: {
  qrUrl: string | null
  note: string | null
}) {
  if (!qrUrl) return null

  return (
    <Card>
      <CardContent className="p-6 flex flex-col items-center text-center gap-4">
        <img
          src={qrUrl}
          alt="DuitNow QR code"
          className="w-full max-w-64 aspect-square object-contain rounded-lg bg-white p-2"
        />
        {note && <p className="text-sm text-muted-foreground max-w-sm">{note}</p>}
        <p className="text-xs text-muted-foreground">
          Scan with any Malaysian banking app via DuitNow.
        </p>
      </CardContent>
    </Card>
  )
}
