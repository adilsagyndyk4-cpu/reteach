// Всё состояние демо-приложения в одном хуке:
// тема, режим, сообщения чата, эмоция ТВ, счёт, карта пробелов.
// Компоненты только рисуют это состояние и вызывают действия хука.

import { useCallback, useRef, useState } from 'react'
import type { Emotion } from '@/components/tv/states'
import { TOPICS, type TopicKey } from '@/data/topics'
import { askAI, type GapStatus } from '@/lib/api'
import { useLang } from '@/lib/i18n'

export type Mode = 'teach' | 'catch'

export interface Msg {
  id: number
  who: 'ai' | 'me'
  text: string
  bonus?: string // зелёная приписка, например «+10»
  // Для сообщения-пересказа в режиме «Поймай ошибку»:
  lesson?: { done: boolean; marks: Record<number, 'ok' | 'found'> }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function useReTeach() {
  const { lang } = useLang()
  const nextId = useRef(0)
  const id = () => ++nextId.current

  const [topic, setTopicState] = useState<TopicKey>('fractions')
  const [mode, setModeState] = useState<Mode>('teach')
  const [score, setScore] = useState(0)
  const [emotion, setEmotion] = useState<Emotion>('neutral')
  const [busy, setBusy] = useState(false)
  const [turn, setTurn] = useState(0) // номер вопроса ИИ
  const [gaps, setGaps] = useState<GapStatus[]>(() => TOPICS.fractions.gaps.map(() => 0 as GapStatus))
  const [messages, setMessages] = useState<Msg[]>(() => greeting('fractions', 'teach', id))
  // Счётчик праздников: компонент запускает конфетти, когда он меняется
  const [celebrate, setCelebrate] = useState(0)

  const push = (m: Omit<Msg, 'id'>) => setMessages((list) => [...list, { ...m, id: id() }])

  /** Начать заново: новая тема или новый режим */
  const restart = useCallback((t: TopicKey, m: Mode) => {
    setTurn(0)
    setGaps(TOPICS[t].gaps.map(() => 0 as GapStatus))
    setEmotion(m === 'teach' ? 'neutral' : 'wink')
    setMessages(greeting(t, m, id))
  }, [])

  const setTopic = (t: TopicKey) => { setTopicState(t); restart(t, mode) }
  const setMode = (m: Mode) => { setModeState(m); restart(topic, m) }

  /** Ученик отправил сообщение */
  async function send(text: string) {
    if (busy) return
    push({ who: 'me', text })

    // В режиме «Поймай ошибку» писать не нужно — напоминаем, что делать
    if (mode === 'catch') {
      setEmotion('wink')
      push({ who: 'ai', text: 'В этом режиме нажми на предложение с ошибкой 👆' })
      return
    }

    setBusy(true)
    setEmotion('thinking')
    try {
      const r = await askAI({ mode: 'teach', topic, message: text, gaps, turn, lang })

      // Обновляем карту пробелов
      let nextGaps = gaps
      if (r.gapIndex !== undefined && r.gapStatus !== undefined) {
        nextGaps = gaps.map((g, i) => (i === r.gapIndex ? r.gapStatus! : g)) as GapStatus[]
        setGaps(nextGaps)
      }
      if (r.scoreDelta) setScore((s) => s + r.scoreDelta!)
      setEmotion(r.emotion)
      if (r.emotion !== 'confused') setTurn((n) => n + 1)
      await wait(250)
      push({ who: 'ai', text: r.text })

      // Вся тема объяснена — праздник
      if (nextGaps.every((g) => g === 2) && gaps.some((g) => g !== 2)) {
        setEmotion('love')
        setCelebrate((c) => c + 1)
        push({ who: 'ai', text: 'Ты объяснил всю тему! Теперь попробуй режим «Поймай ошибку» ⭐' })
      }
    } catch {
      setEmotion('sad')
      push({ who: 'ai', text: 'Ой, связь с сервером потерялась. Попробуй ещё раз.' })
    } finally {
      setBusy(false)
    }
  }

  /** Ученик кликнул на предложение пересказа */
  async function pickSentence(msgId: number, index: number) {
    const msg = messages.find((m) => m.id === msgId)
    if (!msg?.lesson || msg.lesson.done || busy) return

    const sentence = TOPICS[topic].lesson[index]
    const found = !sentence.ok
    // Подсвечиваем выбранное предложение
    setMessages((list) =>
      list.map((m) =>
        m.id === msgId && m.lesson
          ? { ...m, lesson: { done: found, marks: { ...m.lesson.marks, [index]: found ? 'found' : 'ok' } } }
          : m,
      ),
    )

    setBusy(true)
    try {
      const r = await askAI({ mode: 'catch', topic, sentenceIndex: index, sentence: sentence.t, lang })
      if (r.scoreDelta) {
        // Нашёл ошибку: сначала удивление, потом гордость, очки и конфетти
        setEmotion('surprised')
        await wait(700)
        setEmotion('proud')
        setScore((s) => s + r.scoreDelta!)
        setCelebrate((c) => c + 1)
        push({ who: 'ai', text: r.text, bonus: `+${r.scoreDelta}` })
      } else {
        setEmotion(r.emotion)
        push({ who: 'ai', text: r.text })
      }
    } finally {
      setBusy(false)
    }
  }

  return {
    topic, mode, score, emotion, busy, gaps, messages, celebrate,
    setTopic, setMode, send, pickSentence, setEmotion,
  }
}

/** Первые сообщения ИИ при старте режима */
function greeting(t: TopicKey, m: Mode, id: () => number): Msg[] {
  const T = TOPICS[t]
  if (m === 'teach') {
    return [{ id: id(), who: 'ai', text: `Привет! Я ученик ReTeach 📺 Я ничего не знаю про «${T.name}». Объяснишь?` }]
  }
  return [
    { id: id(), who: 'ai', text: 'Я пересказал тему, но где-то ошибся. Нажми на неверное предложение 👇' },
    { id: id(), who: 'ai', text: '', lesson: { done: false, marks: {} } },
  ]
}
