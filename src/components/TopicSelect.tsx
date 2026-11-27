import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TOPICS, type TopicKey } from '@/data/topics'
import { useLang } from '@/lib/i18n'

// Выбор темы демо (выпадающий список shadcn/ui)
export function TopicSelect({ value, onChange }: { value: TopicKey; onChange: (t: TopicKey) => void }) {
  const { t } = useLang()
  return (
    <label className="flex items-center gap-2 text-fg/50">
      {t.demo.topic}
      <Select value={value} onValueChange={(v) => onChange(v as TopicKey)}>
        <SelectTrigger className="w-[200px] text-fg" aria-label={t.demo.topic}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(TOPICS) as TopicKey[]).map((k) => (
            <SelectItem key={k} value={k}>{TOPICS[k].name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  )
}
