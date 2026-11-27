// Простая локализация интерфейса: RU / KZ / EN.
// Текст тем и реплики ИИ в демо пока на русском — их будет переводить бэкенд.
import { createContext, useContext, useState, type ReactNode } from 'react'

export type Lang = 'ru' | 'kz' | 'en'

// Код языка для распознавания речи (Web Speech API)
export const SPEECH_LANG: Record<Lang, string> = { ru: 'ru-RU', kz: 'kk-KZ', en: 'en-US' }

const dict = {
  ru: {
    nav: { how: 'Как работает', demo: 'Попробовать', why: 'Зачем', start: 'Начать' },
    hero: {
      badge: 'ITFest 2026 · Minds and Machines',
      title: 'Научи ИИ —',
      words: ['пойми сам', 'поймай ошибку', 'объясни'],
      desc: 'ReTeach — ИИ-ученик, который задаёт вопросы и специально ошибается. Объясни ему тему и поймай его ошибки — так ты действительно поймёшь материал.',
      cta: 'Попробовать демо',
      how: 'Как это работает',
      hint: 'Нажми на телевизор — он сменит эмоцию',
      scroll: 'Листай вниз',
      stats: ['эмоций у ИИ-ученика', 'языка интерфейса', 'готовых ответов'],
    },
    auth: {
      login: 'Вход', register: 'Регистрация', name: 'Имя', email: 'Email', password: 'Пароль',
      submitLogin: 'Войти', submitRegister: 'Создать аккаунт',
      noAccount: 'Нет аккаунта?', haveAccount: 'Уже есть аккаунт?',
      logout: 'Выйти', cabinet: 'Кабинет', signIn: 'Войти', hello: 'Привет',
      welcomeTitle: 'С возвращением!', welcomeSub: 'Войди, чтобы учить ИИ-ученика и копить очки.',
      joinTitle: 'Создай аккаунт', joinSub: 'Десять секунд — и ИИ-ученик ждёт твоих объяснений.',
      appSub: 'Выбери тему и режим — ИИ-ученик готов.',
      locked: 'Демо открывается после входа', lockedSub: 'Создай аккаунт за 10 секунд — и учи ИИ-ученика прямо в браузере.',
      demoNote: 'Демо-режим: аккаунт хранится только в этом браузере', back: 'На главную',
      peek: 'Не подглядываю!',
      errors: { invalid: 'Неверный email или пароль', exists: 'Такой email уже зарегистрирован', short: 'Пароль — минимум 6 символов', email: 'Проверь email', name: 'Введи имя', network: 'Сервер недоступен, попробуй позже' },
    },
    cta: {
      title: 'Научи ИИ — пойми сам',
      sub: 'Пять минут объяснения дают больше, чем час зубрёжки. Аккаунт создаётся за 10 секунд.',
      btn: 'Открыть демо',
    },
    steps: {
      title: 'Три шага к пониманию',
      sub: 'ИИ не подсказывает ответы. Он учится у тебя.',
      items: [
        ['Объясни', 'Расскажи тему голосом или текстом. ИИ-ученик задаёт наивные вопросы: «а почему так?»'],
        ['Поймай ошибку', 'ИИ пересказывает тему и прячет правдоподобные ошибки. Найди их — и получи очки.'],
        ['Увидь пробелы', 'Карта показывает, что ты понял, в чём сомневаешься и что стоит повторить.'],
      ],
    },
    demo: {
      title: 'Демо', topic: 'Тема:', teach: 'Научи меня', catch: 'Поймай ошибку',
      placeholder: 'Объясни тему своими словами…', mic: 'Говорить', send: 'Отправить',
      gaps: 'Карта пробелов', gapsSub: 'обновляется по ходу диалога',
      got: 'понял', doubt: 'сомневаюсь', none: 'ещё не разобрали',
      contentNote: 'Темы демо пока на русском',
    },
    land: {
      eyebrow: 'ИИ-ученик для школьников и студентов',
      title: ['Научи ИИ —', 'пойми сам'],
      facts: ['Объясняешь тему голосом или текстом', 'ИИ нарочно ошибается — ты ловишь', 'Карта пробелов покажет, что повторить'],
      try: 'Попробовать бесплатно',
      audTitle: 'Кому подойдёт ReTeach',
      aud: [
        ['Школьникам', 'Готовишься к СОР, СОЧ или ЕНТ и хочешь понять тему, а не зазубрить'],
        ['Студентам', 'Проверь перед экзаменом, сможешь ли объяснить материал сам'],
        ['Учителям', 'Тренажёр для класса: ученики учат ИИ, а не списывают у него'],
        ['Родителям', 'Видно, какие темы ребёнок понял, а какие стоит повторить'],
      ],
      stepsTitle: 'Как проходит занятие',
      featTitle: 'Почему ReTeach',
      statsTitle: 'ReTeach в цифрах',
      stats: [['12', 'эмоций у ИИ-ученика'], ['3', 'языка: қазақша, русский, English'], ['0', 'готовых ответов — только вопросы'], ['5', 'минут хватает на одну тему']],
      faqTitle: 'Частые вопросы',
      faq: [
        ['Это бесплатно?', 'Да. Создай аккаунт за 10 секунд и пользуйся демо.'],
        ['ИИ даёт готовые ответы?', 'Нет. Он задаёт вопросы и сам ошибается, а думать и объяснять приходится тебе.'],
        ['На каких языках работает?', 'Интерфейс — на казахском, русском и английском. Темы демо пока на русском.'],
        ['Сохраняется ли переписка?', 'Нет, диалог с ИИ-учеником не сохраняется.'],
        ['Нужно что-то устанавливать?', 'Нет, всё работает в браузере, в том числе на телефоне.'],
      ],
      footer: 'Проект для ITFest 2026 · Astana IT University',
    },
    why: {
      partner: ['ИИ — партнёр, а не шпаргалка', 'Большинство ИИ-сервисов отвечают за ученика. ReTeach делает наоборот: думать и объяснять приходится тебе, а ИИ помогает увидеть, где понимание проседает.'],
      langs: 'языка: казахский, русский, английский',
      zero: 'готовых ответов. ИИ только спрашивает и подсказывает',
      access: ['Доступно каждому', 'Голосовой ввод, крупный шрифт, работа в браузере на слабом интернете.'],
      ethics: ['Этично', 'Переписка не сохраняется, ИИ не делает задания за ученика.'],
    },
  },
  kz: {
    nav: { how: 'Қалай жұмыс істейді', demo: 'Байқап көру', why: 'Не үшін', start: 'Бастау' },
    hero: {
      badge: 'ITFest 2026 · Minds and Machines',
      title: 'ЖИ-ді үйрет —',
      words: ['өзің түсін', 'қатені тап', 'түсіндір'],
      desc: 'ReTeach — сұрақ қоятын және әдейі қателесетін ЖИ-оқушы. Оған тақырыпты түсіндір, қателерін тап — сонда материалды шынымен түсінесің.',
      cta: 'Демоны көру',
      how: 'Бұл қалай жұмыс істейді',
      hint: 'Теледидарды бас — ол эмоциясын ауыстырады',
      scroll: 'Төмен айналдыр',
      stats: ['ЖИ-оқушының эмоциясы', 'интерфейс тілі', 'дайын жауап'],
    },
    auth: {
      login: 'Кіру', register: 'Тіркелу', name: 'Аты', email: 'Email', password: 'Құпиясөз',
      submitLogin: 'Кіру', submitRegister: 'Аккаунт ашу',
      noAccount: 'Аккаунтың жоқ па?', haveAccount: 'Аккаунтың бар ма?',
      logout: 'Шығу', cabinet: 'Кабинет', signIn: 'Кіру', hello: 'Сәлем',
      welcomeTitle: 'Қайта оралуыңмен!', welcomeSub: 'ЖИ-оқушыны үйрету және ұпай жинау үшін кір.',
      joinTitle: 'Аккаунт аш', joinSub: 'Он секунд — және ЖИ-оқушы сенің түсіндірмеңді күтеді.',
      appSub: 'Тақырып пен режимді таңда — ЖИ-оқушы дайын.',
      locked: 'Демо кіргеннен кейін ашылады', lockedSub: '10 секундта аккаунт аш — және ЖИ-оқушыны браузерде үйрет.',
      demoNote: 'Демо-режим: аккаунт тек осы браузерде сақталады', back: 'Басты бетке',
      peek: 'Қарамаймын!',
      errors: { invalid: 'Email немесе құпиясөз қате', exists: 'Бұл email тіркелген', short: 'Құпиясөз — кемінде 6 таңба', email: 'Email-ді тексер', name: 'Атыңды жаз', network: 'Сервер қолжетімсіз, кейінірек көр' },
    },
    cta: {
      title: 'ЖИ-ді үйрет — өзің түсін',
      sub: 'Бес минут түсіндіру бір сағат жаттаудан артық. Аккаунт 10 секундта ашылады.',
      btn: 'Демоны ашу',
    },
    steps: {
      title: 'Түсінуге үш қадам',
      sub: 'ЖИ жауап айтпайды. Ол сенен үйренеді.',
      items: [
        ['Түсіндір', 'Тақырыпты дауыспен не мәтінмен айт. ЖИ-оқушы аңғал сұрақтар қояды: «неге олай?»'],
        ['Қатені тап', 'ЖИ тақырыпты қайта айтып, сенімді көрінетін қателер жасырады. Оларды тап — ұпай ал.'],
        ['Олқылықты көр', 'Карта нені түсінгеніңді, неге күмәнданатыныңды және нені қайталау керегін көрсетеді.'],
      ],
    },
    demo: {
      title: 'Демо', topic: 'Тақырып:', teach: 'Мені үйрет', catch: 'Қатені тап',
      placeholder: 'Тақырыпты өз сөзіңмен түсіндір…', mic: 'Сөйлеу', send: 'Жіберу',
      gaps: 'Олқылықтар картасы', gapsSub: 'диалог барысында жаңарады',
      got: 'түсіндім', doubt: 'күмәндімін', none: 'әлі талданбады',
      contentNote: 'Демо тақырыптары әзірге орыс тілінде',
    },
    land: {
      eyebrow: 'Оқушылар мен студенттерге арналған ЖИ-оқушы',
      title: ['ЖИ-ді үйрет —', 'өзің түсін'],
      facts: ['Тақырыпты дауыспен не мәтінмен түсіндіресің', 'ЖИ әдейі қателеседі — сен табасың', 'Олқылықтар картасы нені қайталауды көрсетеді'],
      try: 'Тегін байқап көру',
      audTitle: 'ReTeach кімге лайық',
      aud: [
        ['Оқушыларға', 'БЖБ, ТЖБ не ҰБТ-ға дайындалып, тақырыпты жаттамай түсінгің келсе'],
        ['Студенттерге', 'Емтихан алдында материалды өзің түсіндіре алатыныңды тексер'],
        ['Мұғалімдерге', 'Сыныпқа арналған тренажёр: оқушылар ЖИ-ден көшірмейді, оны үйретеді'],
        ['Ата-аналарға', 'Бала қай тақырыпты түсінгені, нені қайталау керегі көрінеді'],
      ],
      stepsTitle: 'Сабақ қалай өтеді',
      featTitle: 'Неге ReTeach',
      statsTitle: 'ReTeach сандармен',
      stats: [['12', 'ЖИ-оқушының эмоциясы'], ['3', 'тіл: қазақша, русский, English'], ['0', 'дайын жауап — тек сұрақтар'], ['5', 'минут бір тақырыпқа жетеді']],
      faqTitle: 'Жиі қойылатын сұрақтар',
      faq: [
        ['Бұл тегін бе?', 'Иә. 10 секундта аккаунт ашып, демоны қолдана бер.'],
        ['ЖИ дайын жауап бере ме?', 'Жоқ. Ол сұрақ қояды және өзі қателеседі, ал ойлау мен түсіндіру — сенің ісің.'],
        ['Қай тілдерде жұмыс істейді?', 'Интерфейс қазақ, орыс және ағылшын тілдерінде. Демо тақырыптары әзірге орысша.'],
        ['Хат алмасу сақтала ма?', 'Жоқ, ЖИ-оқушымен диалог сақталмайды.'],
        ['Бірдеңе орнату керек пе?', 'Жоқ, бәрі браузерде, телефонда да жұмыс істейді.'],
      ],
      footer: 'ITFest 2026 жобасы · Astana IT University',
    },
    why: {
      partner: ['ЖИ — серіктес, шпаргалка емес', 'Көп ЖИ-қызметтер оқушының орнына жауап береді. ReTeach керісінше: ойлау мен түсіндіру — сенің ісің, ал ЖИ түсінігің қай жерде әлсіз екенін көрсетеді.'],
      langs: 'тіл: қазақ, орыс, ағылшын',
      zero: 'дайын жауап. ЖИ тек сұрайды және бағыт береді',
      access: ['Барлығына қолжетімді', 'Дауыспен енгізу, ірі қаріп, әлсіз интернетте браузерде жұмыс.'],
      ethics: ['Әдепті', 'Хат алмасу сақталмайды, ЖИ тапсырманы оқушының орнына орындамайды.'],
    },
  },
  en: {
    nav: { how: 'How it works', demo: 'Try it', why: 'Why', start: 'Start' },
    hero: {
      badge: 'ITFest 2026 · Minds and Machines',
      title: 'Teach the AI —',
      words: ['understand it', 'catch the mistake', 'explain'],
      desc: 'ReTeach is an AI student that asks questions and makes mistakes on purpose. Explain a topic to it and catch its errors — that is how you truly understand the material.',
      cta: 'Try the demo',
      how: 'How it works',
      hint: 'Click the TV to change its mood',
      scroll: 'Scroll down',
      stats: ['AI student emotions', 'interface languages', 'ready-made answers'],
    },
    auth: {
      login: 'Sign in', register: 'Sign up', name: 'Name', email: 'Email', password: 'Password',
      submitLogin: 'Sign in', submitRegister: 'Create account',
      noAccount: 'No account yet?', haveAccount: 'Already have an account?',
      logout: 'Log out', cabinet: 'Dashboard', signIn: 'Sign in', hello: 'Hi',
      welcomeTitle: 'Welcome back!', welcomeSub: 'Sign in to teach the AI student and earn points.',
      joinTitle: 'Create an account', joinSub: 'Ten seconds — and the AI student is waiting for your explanations.',
      appSub: 'Pick a topic and a mode — the AI student is ready.',
      locked: 'The demo opens after sign-in', lockedSub: 'Create an account in 10 seconds and teach the AI student right in your browser.',
      demoNote: 'Demo mode: the account is stored only in this browser', back: 'Home',
      peek: 'Not peeking!',
      errors: { invalid: 'Wrong email or password', exists: 'This email is already registered', short: 'Password must be at least 6 characters', email: 'Check your email', name: 'Enter your name', network: 'Server unavailable, try later' },
    },
    cta: {
      title: 'Teach the AI — understand it yourself',
      sub: 'Five minutes of explaining beats an hour of cramming. An account takes 10 seconds.',
      btn: 'Open the demo',
    },
    steps: {
      title: 'Three steps to understanding',
      sub: 'The AI never gives answers. It learns from you.',
      items: [
        ['Explain', 'Tell the topic by voice or text. The AI student asks naive questions: “but why?”'],
        ['Catch the mistake', 'The AI retells the topic and hides plausible mistakes. Find them to earn points.'],
        ['See the gaps', 'The map shows what you understand, what you doubt and what to review.'],
      ],
    },
    demo: {
      title: 'Demo', topic: 'Topic:', teach: 'Teach me', catch: 'Catch the mistake',
      placeholder: 'Explain the topic in your own words…', mic: 'Speak', send: 'Send',
      gaps: 'Gap map', gapsSub: 'updates as you talk',
      got: 'got it', doubt: 'not sure', none: 'not covered yet',
      contentNote: 'Demo topics are in Russian for now',
    },
    land: {
      eyebrow: 'An AI student for school and university learners',
      title: ['Teach the AI —', 'understand it'],
      facts: ['Explain a topic by voice or text', 'The AI makes mistakes on purpose — you catch them', 'The gap map shows what to review'],
      try: 'Try it free',
      audTitle: 'Who ReTeach is for',
      aud: [
        ['School students', 'Preparing for tests or the UNT and want to understand, not cram'],
        ['University students', 'Check before an exam whether you can explain the material yourself'],
        ['Teachers', 'A class trainer where students teach the AI instead of copying from it'],
        ['Parents', 'See which topics your child understands and which need review'],
      ],
      stepsTitle: 'How a session works',
      featTitle: 'Why ReTeach',
      statsTitle: 'ReTeach in numbers',
      stats: [['12', 'AI student emotions'], ['3', 'languages: қазақша, русский, English'], ['0', 'ready-made answers — only questions'], ['5', 'minutes are enough for one topic']],
      faqTitle: 'FAQ',
      faq: [
        ['Is it free?', 'Yes. Create an account in 10 seconds and use the demo.'],
        ['Does the AI give ready answers?', 'No. It asks questions and makes mistakes, so the thinking and explaining is up to you.'],
        ['Which languages are supported?', 'The interface is in Kazakh, Russian and English. Demo topics are in Russian for now.'],
        ['Are chats stored?', 'No, the conversation with the AI student is not saved.'],
        ['Do I need to install anything?', 'No, everything runs in the browser, including on phones.'],
      ],
      footer: 'Project for ITFest 2026 · Astana IT University',
    },
    why: {
      partner: ['AI as a partner, not a cheat sheet', 'Most AI services answer for the student. ReTeach does the opposite: you do the thinking and explaining, and the AI shows where your understanding is weak.'],
      langs: 'languages: Kazakh, Russian, English',
      zero: 'ready-made answers. The AI only asks and nudges',
      access: ['Accessible to everyone', 'Voice input, large type, works in the browser on slow internet.'],
      ethics: ['Ethical', 'Chats are not stored, and the AI never does the homework for the student.'],
    },
  },
}

export type Dict = (typeof dict)['ru']

const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: Dict }>({
  lang: 'ru',
  setLang: () => {},
  t: dict.ru,
})

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('ru')
  return <LangCtx.Provider value={{ lang, setLang, t: dict[lang] }}>{children}</LangCtx.Provider>
}

export const useLang = () => useContext(LangCtx)
