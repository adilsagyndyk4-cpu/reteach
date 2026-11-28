// Фразы «мозга» робота для живого разговора без ИИ (демо-режим) на трёх языках.
// {q} — вопрос по подтеме, {x} — объяснение/факт, {g} — название подтемы, {h} — подсказка.

import type { Lang } from '@/lib/i18n'

const ru = {
  hello: ['Привет-привет! Рад тебя слышать. Давай про тему: {q}', 'Привет! Я готов учиться. С чего начнём? {q}'],
  thanks: ['Пожалуйста! Ты отличный учитель.', 'Тебе спасибо! Мне с тобой интересно.'],
  bye: 'Пока! Было здорово учиться у тебя. Возвращайся!',
  repeat: 'Повторяю.',
  repeatNothing: 'Я ещё ничего не говорил. Давай начнём: {q}',
  explainIntro: ['Ладно, давай я объясню.', 'Окей, сейчас расскажу просто.', 'Хорошо, давай разберёмся вместе.'],
  explainMore: ['Давай по-другому, на примере.', 'Попробую объяснить иначе.'],
  afterExplain: ['Теперь проверим: {q}', 'А теперь ты: {q}', 'Попробуй объяснить мне своими словами: {q}'],
  wholeTopic: 'Тема «{t}» состоит из нескольких частей: {g}. Начнём с первой.',
  example: 'Вот пример: {x}',
  remember: 'Главное запомнить: {x}',
  answerIntro: ['Хороший вопрос!', 'О, интересный вопрос.', 'Сейчас скажу.'],
  answerOutro: ['Понятно? А теперь ты объясни мне: {q}', 'Логично? Тогда вопрос тебе: {q}'],
  noAnswer: 'Хм, в моих схемах про это пока ничего нет. Давай лучше разберём вот что: {x} Как думаешь, {q}',
  yesGo: ['Отлично! Тогда объясни мне: {q}', 'Супер! Тогда вопрос: {q}'],
  noGo: 'Ничего, давай ещё раз и проще.',
  dunno: ['Ничего страшного, не знать — нормально. Давай объясню.', 'Это нормально! Сейчас разберёмся.'],
  praise: ['Ого, теперь понятно!', 'Класс, я понял!', 'Вот это объяснение!', 'Ага, у меня в схемах всё сошлось!'],
  partial: ['Интересно, но я пока не уловил главное.', 'Хм, близко, но я немного запутался.'],
  hintAsk: 'Подсказка: {h} Попробуешь ещё раз?',
  short: ['Расскажи чуть подробнее? {q}', 'А можно подробнее, на примере? {q}'],
  laugh: ['Ха-ха, мне тоже весело! Но давай вернёмся к теме: {q}'],
  done: 'Ура, ты объяснил мне всю тему! Спасибо, учитель! Можешь спросить меня что-нибудь, проверить.',
  next: 'Следующая часть: {g}.',
}

export type BrainText = typeof ru

const kz: BrainText = {
  hello: ['Сәлем! Сені естігеніме қуаныштымын. Тақырып туралы: {q}', 'Сәлем! Мен оқуға дайынмын. Неден бастаймыз? {q}'],
  thanks: ['Оқасы жоқ! Сен керемет мұғалімсің.', 'Саған рахмет! Сенімен қызық.'],
  bye: 'Сау бол! Сенен оқу керемет болды. Қайта кел!',
  repeat: 'Қайталаймын.',
  repeatNothing: 'Мен әлі ештеңе айтқан жоқпын. Бастайық: {q}',
  explainIntro: ['Жарайды, түсіндірейін.', 'Жақсы, қарапайым етіп айтайын.', 'Келші, бірге түсінейік.'],
  explainMore: ['Басқаша, мысалмен түсіндірейін.', 'Басқаша айтып көрейін.'],
  afterExplain: ['Енді тексерейік: {q}', 'Ал енді сен: {q}', 'Маған өз сөзіңмен түсіндіріп көр: {q}'],
  wholeTopic: '«{t}» тақырыбы бірнеше бөліктен тұрады: {g}. Біріншісінен бастайық.',
  example: 'Мысалы: {x}',
  remember: 'Ең бастысы: {x}',
  answerIntro: ['Жақсы сұрақ!', 'О, қызық сұрақ.', 'Қазір айтамын.'],
  answerOutro: ['Түсінікті ме? Ал енді сен маған түсіндір: {q}', 'Қисынды ма? Онда саған сұрақ: {q}'],
  noAnswer: 'Хм, бұл туралы менде әзірге ештеңе жоқ. Мынаны талдайық: {x} Қалай ойлайсың, {q}',
  yesGo: ['Керемет! Онда маған түсіндір: {q}', 'Тамаша! Онда сұрақ: {q}'],
  noGo: 'Ештеңе етпейді, қайтадан әрі қарапайым түсіндірейін.',
  dunno: ['Ештеңе етпейді, білмеу — қалыпты. Түсіндірейін.', 'Бұл қалыпты! Қазір түсінеміз.'],
  praise: ['Ого, енді түсінікті!', 'Класс, түсіндім!', 'Міне, түсіндіру деп осыны айт!', 'Иә, сызбаларымда бәрі сәйкес келді!'],
  partial: ['Қызық, бірақ мен әзірге негізгісін ұқпадым.', 'Хм, жақын, бірақ сәл шатасып қалдым.'],
  hintAsk: 'Кеңес: {h} Тағы бір рет көресің бе?',
  short: ['Сәл толығырақ айтасың ба? {q}', 'Мысалмен толығырақ айтуға бола ма? {q}'],
  laugh: ['Ха-ха, маған да көңілді! Бірақ тақырыпқа оралайық: {q}'],
  done: 'Ура, сен маған бүкіл тақырыпты түсіндірдің! Рахмет, ұстаз! Енді мені тексеріп көр.',
  next: 'Келесі бөлік: {g}.',
}

const en: BrainText = {
  hello: ['Hi there! Great to hear you. About our topic: {q}', 'Hi! I am ready to learn. Where do we start? {q}'],
  thanks: ['You are welcome! You are a great teacher.', 'Thank you! Learning with you is fun.'],
  bye: 'Bye! It was great learning from you. Come back soon!',
  repeat: 'Sure, again.',
  repeatNothing: 'I have not said anything yet. Let us start: {q}',
  explainIntro: ['Okay, let me explain.', 'Sure, here it is in simple words.', 'Alright, let us figure it out together.'],
  explainMore: ['Let me try another way, with an example.', 'I will explain it differently.'],
  afterExplain: ['Now let us check: {q}', 'Your turn: {q}', 'Try explaining it to me in your own words: {q}'],
  wholeTopic: 'The topic “{t}” has several parts: {g}. Let us start with the first one.',
  example: 'Here is an example: {x}',
  remember: 'The main thing to remember: {x}',
  answerIntro: ['Good question!', 'Oh, interesting question.', 'Let me tell you.'],
  answerOutro: ['Got it? Now you explain to me: {q}', 'Makes sense? Then a question for you: {q}'],
  noAnswer: 'Hmm, my circuits know nothing about that yet. Let us look at this instead: {x} What do you think, {q}',
  yesGo: ['Great! Then explain to me: {q}', 'Super! Then here is a question: {q}'],
  noGo: 'No problem, once more and simpler.',
  dunno: ['That is okay, not knowing is normal. Let me explain.', 'That is fine! Let us figure it out.'],
  praise: ['Wow, now I get it!', 'Cool, I understand!', 'What an explanation!', 'Aha, everything clicks in my circuits!'],
  partial: ['Interesting, but I did not catch the main idea yet.', 'Hmm, close, but I am a bit confused.'],
  hintAsk: 'Hint: {h} Want to try again?',
  short: ['Can you tell me a bit more? {q}', 'Could you explain with an example? {q}'],
  laugh: ['Ha-ha, I am having fun too! But back to the topic: {q}'],
  done: 'Hooray, you explained the whole topic! Thank you, teacher! Now you can quiz me.',
  next: 'Next part: {g}.',
}

export const BRAIN: Record<Lang, BrainText> = { ru, kz, en }
