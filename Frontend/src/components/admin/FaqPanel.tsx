import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { api, type Faq } from '../../lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowUp, ArrowDown, Trash2, Plus } from 'lucide-react'

export default function FaqPanel() {
  const [faqs, setFaqs] = useState<Faq[]>([])
  const [loading, setLoading] = useState(true)
  const [newQuestion, setNewQuestion] = useState('')
  const [newAnswer, setNewAnswer] = useState('')
  const [adding, setAdding] = useState(false)

  async function load() {
    try {
      const data = await api.getFaqs()
      setFaqs(data)
    } catch (err) {
      toast.error((err as Error).message)
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!newQuestion.trim() || !newAnswer.trim()) return
    setAdding(true)
    try {
      await api.createFaq(newQuestion.trim(), newAnswer.trim())
      setNewQuestion('')
      setNewAnswer('')
      toast.success('FAQ added.')
      await load()
    } catch (err) {
      toast.error((err as Error).message)
    }
    setAdding(false)
  }

  async function handleFieldSave(id: string, fields: Partial<Faq>) {
    try {
      await api.updateFaq(id, fields)
    } catch (err) {
      toast.error((err as Error).message)
      await load()
    }
  }

  async function handleToggleVisible(faq: Faq) {
    const next = !faq.is_visible
    setFaqs((prev) => prev.map((f) => (f.id === faq.id ? { ...f, is_visible: next } : f)))
    await handleFieldSave(faq.id, { is_visible: next })
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteFaq(id)
      toast.success('FAQ deleted.')
      await load()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  async function handleReorder(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= faqs.length) return
    const a = faqs[index]
    const b = faqs[target]
    // Swap sort_order values.
    const reordered = [...faqs]
    reordered[index] = b
    reordered[target] = a
    setFaqs(reordered)
    try {
      await Promise.all([
        api.updateFaq(a.id, { sort_order: b.sort_order }),
        api.updateFaq(b.id, { sort_order: a.sort_order }),
      ])
      await load()
    } catch (err) {
      toast.error((err as Error).message)
      await load()
    }
  }

  function updateLocal(id: string, patch: Partial<Faq>) {
    setFaqs((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading FAQs…</p>
  }

  return (
    <div className="space-y-6">
      {/* Add new FAQ */}
      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="new-faq-question">New question</Label>
              <Input
                id="new-faq-question"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="e.g. Is there parking at the venue?"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-faq-answer">Answer</Label>
              <Textarea
                id="new-faq-answer"
                rows={2}
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                placeholder="Type the answer guests will see…"
              />
            </div>
            <Button type="submit" disabled={adding || !newQuestion.trim() || !newAnswer.trim()}>
              <Plus className="h-4 w-4 mr-2" />
              {adding ? 'Adding…' : 'Add FAQ'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {faqs.length === 0 && (
        <p className="text-sm text-muted-foreground">No FAQs yet. Add your first question above.</p>
      )}

      {/* Existing FAQs */}
      {faqs.map((faq, index) => (
        <Card key={faq.id}>
          <CardContent className="p-6 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <Switch
                    id={`faq-visible-${faq.id}`}
                    checked={faq.is_visible}
                    onCheckedChange={() => handleToggleVisible(faq)}
                  />
                  <Label htmlFor={`faq-visible-${faq.id}`} className="text-xs text-muted-foreground">
                    {faq.is_visible ? 'Visible to guests' : 'Hidden'}
                  </Label>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Move up"
                  disabled={index === 0}
                  onClick={() => handleReorder(index, -1)}
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Move down"
                  disabled={index === faqs.length - 1}
                  onClick={() => handleReorder(index, 1)}
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Delete FAQ"
                  onClick={() => handleDelete(faq.id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor={`faq-q-${faq.id}`}>Question</Label>
              <Input
                id={`faq-q-${faq.id}`}
                value={faq.question}
                onChange={(e) => updateLocal(faq.id, { question: e.target.value })}
                onBlur={(e) => handleFieldSave(faq.id, { question: e.target.value.trim() })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`faq-a-${faq.id}`}>Answer</Label>
              <Textarea
                id={`faq-a-${faq.id}`}
                rows={3}
                value={faq.answer}
                onChange={(e) => updateLocal(faq.id, { answer: e.target.value })}
                onBlur={(e) => handleFieldSave(faq.id, { answer: e.target.value.trim() })}
              />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
