// 12 эмоций ТВ-аватара. Перенесены из прототипа index.html без изменений.
// bg — цвет экрана, fg — цвет «люминофора» (лицо и надпись), osd — надпись в углу экрана,
// face — SVG-разметка лица (рисуется внутри группы со stroke/fill = fg).

export type Emotion =
  | 'idle' | 'neutral' | 'thinking' | 'confused' | 'understood' | 'surprised'
  | 'sad' | 'listening' | 'wink' | 'proud' | 'sleeping' | 'love'

export interface TvState {
  label: string
  bg: string
  fg: string
  osd: string
  face: string
}

export const STATES: Record<Emotion, TvState> = {
  idle: {
    label: 'Ожидание',
    bg: '#1E3FBF', fg: '#FFFFFF', osd: 'NO SIGNAL',
    face: `<text x="210" y="180" text-anchor="middle" font-family="VT323, monospace" font-size="40" stroke="none">ПРИВЕТ!</text>`,
  },
  neutral: {
    label: 'Обычный (слушает)',
    bg: '#0B1A14', fg: '#7CFFB2', osd: '▶ PLAY',
    face: `<line class="eye" x1="160" y1="140" x2="160" y2="170"/><line class="eye" x1="260" y1="140" x2="260" y2="170"/>
           <path class="mouth" d="M178 205 Q210 230 242 205" fill="none"/>`,
  },
  thinking: {
    label: 'Думает',
    bg: '#0A1430', fg: '#6FB8FF', osd: '❚❚ PAUSE',
    face: `<line class="eye" x1="170" y1="130" x2="170" y2="155"/><line class="eye" x1="270" y1="130" x2="270" y2="155"/>
           <circle class="mouth" cx="185" cy="215" r="6" stroke="none" style="animation:dots 1s infinite"/>
           <circle class="mouth" cx="210" cy="215" r="6" stroke="none" style="animation:dots 1s .2s infinite"/>
           <circle class="mouth" cx="235" cy="215" r="6" stroke="none" style="animation:dots 1s .4s infinite"/>`,
  },
  confused: {
    label: 'Запутался',
    bg: '#1F1806', fg: '#FFD447', osd: '◀◀ REW',
    face: `<path d="M145 140 L175 168 M175 140 L145 168" fill="none"/>
           <line class="eye" x1="260" y1="140" x2="260" y2="170"/>
           <path class="mouth" d="M175 215 Q192 200 210 215 Q228 230 245 215" fill="none"/>
           <text x="300" y="140" font-family="VT323, monospace" font-size="44" stroke="none">?</text>`,
  },
  understood: {
    label: 'Понял!',
    bg: '#062012', fg: '#5CFF8F', osd: '✔ OK',
    face: `<path d="M140 165 Q160 135 180 165" fill="none"/><path d="M240 165 Q260 135 280 165" fill="none"/>
           <path class="mouth" d="M175 195 Q210 245 245 195 Z" stroke-linejoin="round"/>`,
  },
  surprised: {
    label: 'Удивлён (ошибка найдена)',
    bg: '#24100A', fg: '#FF9A5C', osd: '■ STOP',
    face: `<circle cx="160" cy="152" r="18" fill="none"/><circle cx="260" cy="152" r="18" fill="none"/>
           <circle cx="160" cy="152" r="5" stroke="none"/><circle cx="260" cy="152" r="5" stroke="none"/>
           <ellipse class="mouth" cx="210" cy="218" rx="12" ry="15" fill="none"/>
           <text x="300" y="140" font-family="VT323, monospace" font-size="44" stroke="none">!</text>`,
  },
  sad: {
    label: 'Грустит (неверно)',
    bg: '#1A0A14', fg: '#FF7AB6', osd: '✖ ERR',
    face: `<path d="M140 150 L178 160" fill="none"/><path d="M242 160 L280 150" fill="none"/>
           <line class="eye" x1="160" y1="168" x2="160" y2="182"/><line class="eye" x1="260" y1="168" x2="260" y2="182"/>
           <path class="mouth" d="M180 230 Q210 205 240 230" fill="none"/>
           <path d="M268 190 q-6 12 0 16 q6 -4 0 -16 z" stroke-width="3"/>`,
  },
  listening: {
    label: 'Слушает (голос)',
    bg: '#0B1A14', fg: '#7CFFB2', osd: '● REC',
    face: `<circle class="eye" cx="160" cy="150" r="9" stroke="none"/><circle class="eye" cx="260" cy="150" r="9" stroke="none"/>
           <g class="mouth" stroke-width="6">
             <line x1="170" y1="215" x2="170" y2="225" style="animation:dots .6s infinite"/>
             <line x1="190" y1="203" x2="190" y2="237" style="animation:dots .6s .1s infinite"/>
             <line x1="210" y1="195" x2="210" y2="245" style="animation:dots .6s .2s infinite"/>
             <line x1="230" y1="203" x2="230" y2="237" style="animation:dots .6s .3s infinite"/>
             <line x1="250" y1="215" x2="250" y2="225" style="animation:dots .6s .4s infinite"/>
           </g>`,
  },
  wink: {
    label: 'Подмигивает (подсказка)',
    bg: '#14102A', fg: '#B9A8FF', osd: '★ HINT',
    face: `<line class="eye" x1="160" y1="140" x2="160" y2="170"/>
           <path d="M245 158 Q260 145 275 158" fill="none"/>
           <path class="mouth" d="M178 205 Q215 232 245 200" fill="none"/>
           <text x="292" y="132" font-family="VT323, monospace" font-size="34" stroke="none">✦</text>`,
  },
  proud: {
    label: 'Гордится тобой',
    bg: '#201A04', fg: '#FFE066', osd: '★ +10',
    face: `<path d="M160 132 l7 15 16 2 -12 11 3 16 -14 -8 -14 8 3 -16 -12 -11 16 -2 z" stroke-width="3" stroke-linejoin="round"/>
           <path d="M260 132 l7 15 16 2 -12 11 3 16 -14 -8 -14 8 3 -16 -12 -11 16 -2 z" stroke-width="3" stroke-linejoin="round"/>
           <path class="mouth" d="M172 200 Q210 250 248 200 Z" stroke-linejoin="round"/>`,
  },
  sleeping: {
    label: 'Спит',
    bg: '#05070F', fg: '#5A6FA8', osd: '⏻ OFF',
    face: `<path d="M142 158 Q160 170 178 158" fill="none"/><path d="M242 158 Q260 170 278 158" fill="none"/>
           <line class="mouth" x1="196" y1="215" x2="224" y2="215"/>
           <text x="282" y="130" font-family="VT323, monospace" font-size="30" stroke="none" style="animation:dots 2s infinite">z</text>
           <text x="300" y="108" font-family="VT323, monospace" font-size="38" stroke="none" style="animation:dots 2s .5s infinite">Z</text>`,
  },
  love: {
    label: 'В восторге',
    bg: '#240818', fg: '#FF6FA0', osd: '♥ LIKE',
    face: `<path d="M160 172 l-20 -20 a11 11 0 0 1 20 -12 a11 11 0 0 1 20 12 z" stroke-width="3" stroke-linejoin="round"/>
           <path d="M260 172 l-20 -20 a11 11 0 0 1 20 -12 a11 11 0 0 1 20 12 z" stroke-width="3" stroke-linejoin="round"/>
           <path class="mouth" d="M180 205 Q210 235 240 205" fill="none"/>`,
  },
}

export const EMOTIONS = Object.keys(STATES) as Emotion[]
