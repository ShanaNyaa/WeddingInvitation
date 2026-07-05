export default function GoingCounter({ count }: { count: number | null | undefined }) {
  if (count == null) return null

  return (
    <p className="text-center text-sm text-muted-foreground">
      {count === 0
        ? 'Be the first to RSVP!'
        : `🎉 ${count} ${count === 1 ? 'guest is' : 'guests are'} coming so far`}
    </p>
  )
}
