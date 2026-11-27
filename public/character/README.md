# Персонаж ReTeach из Google Flow: глаза следят за мышкой

Сайт сам подхватит кадры, как только в этой папке появится `manifest.json`.
Пока его нет — на главной показывается 3D-телевизор.

## Как это работает

Корпус телевизора стоит на месте, двигаются только глаза на экране.
Курсор выбирает кадр: по горизонтали — кадр в ряду (глаза влево → вправо),
по вертикали — ряд (глаза вверху / посередине / внизу).
Белый фон кадров вырезается в коде, поэтому фон в Flow — строго белый.

## 0. Референсы (уже готовы, папка `ref/`)

| Файл | Что на нём |
|---|---|
| `ref/base.png` | базовый кадр, глаза по центру |
| `ref/gaze_up_left.png` … `ref/gaze_down_right.png` | 9 положений взгляда (3 × 3) |

Всё 1920×1080, белый фон, корпус в одной позиции на всех кадрах.
Пересобрать: `node scripts/render-tv.mjs . %TEMP%\tv.svg`, затем `node scripts/make-refs.mjs %TEMP%\tv.svg %TEMP%\refs` и скриншот через Edge headless.

## 1. Видео: глаза скользят слева направо (Flow → Frames to Video, Veo)

Нужно 3 видео — по одному на ряд. Начальный и конечный кадры берём прямо из `ref/`:

| Видео | Начальный кадр | Конечный кадр |
|---|---|---|
| `eyes_top.mp4` | `gaze_up_left.png` | `gaze_up_right.png` |
| `eyes_mid.mp4` | `gaze_mid_left.png` | `gaze_mid_right.png` |
| `eyes_bottom.mp4` | `gaze_down_left.png` | `gaze_down_right.png` |

Промпт (один и тот же для всех трёх):
```
Locked-off static camera, no camera movement, no zoom, no cuts. A retro CRT television character stands completely still on a pure white background. The TV body, antenna, knobs, lighting and shadow do not move at all. Only the two glowing mint-green pixel eyes on the dark screen slide smoothly and horizontally from the left side of the screen to the right side, at a perfectly constant speed over the whole clip, like eyes following a moving object. The smile stays exactly the same, no blinking, no flicker, no other changes. 8 seconds.
```
Если Veo всё же двигает корпус — добавь в конец:
```
The television is a static object; treat everything except the eyes as a frozen photograph.
```

## 2. (Необязательно) Сначала сделать персонажа «по-настоящему 3D»

Если хочется не плоскую картинку, а 3D-рендер: в Flow → Image приложи `ref/base.png` как reference и напиши:
```
Recreate this exact character as a high-quality 3D render: a cute retro CRT television, soft clay/plastic material, cream-beige rounded body, dark charcoal bezel, slightly curved dark green-black screen with scanlines. On the screen: two short vertical glowing mint-green (#7CFFB2) pixel-line eyes and a gentle glowing smile, exactly as in the reference. Bottom panel with a slot, two round knobs and a small red LED, two short feet. Same framing, same pose, straight-on front view, centered. Pure solid white background (#FFFFFF), soft contact shadow, studio softbox lighting, no text, no other objects. 16:9.
```
Потом из этого 3D-кадра сделай 6 вариантов глаз (Flow → Edit image, reference — полученный 3D-кадр):
```
Keep the image exactly the same — same TV, same pose, same lighting, same background. Change only the eyes on the screen: move both pixel eyes to the TOP-LEFT of the screen, as if looking up and to the left. The smile stays in place.
```
Замени `TOP-LEFT` на `LEFT`, `BOTTOM-LEFT`, `TOP-RIGHT`, `RIGHT`, `BOTTOM-RIGHT` — и используй эти 6 картинок как начальные/конечные кадры в шаге 1.

## 3. Реакция на клик (необязательно)

Начальный и конечный кадр — `ref/base.png`:
```
Locked-off static camera. The retro TV character does a happy little hop, its screen flashes and the pixel face changes to a big pixel grin with heart eyes, then it lands and returns exactly to its starting pose and neutral smile. Pure white background, no cuts. 3 seconds.
```
Сохрани как `hello.mp4` в эту папку.

## 4. Нарезка кадров (ffmpeg)

```
ffmpeg -i eyes_top.mp4    -vf "fps=6,scale=900:-1" -quality 80 public/character/look/r0_%03d.webp
ffmpeg -i eyes_mid.mp4    -vf "fps=6,scale=900:-1" -quality 80 public/character/look/r1_%03d.webp
ffmpeg -i eyes_bottom.mp4 -vf "fps=6,scale=900:-1" -quality 80 public/character/look/r2_%03d.webp
```
8 секунд × 6 кадров = 48 кадров на ряд. Важно: во всех трёх рядах должно получиться одинаковое число кадров.

## 5. manifest.json

Скопируй `manifest.example.json` → `manifest.json` и поправь:
- `rows` — 3 (или 1, если сделал только `eyes_mid.mp4`, тогда режь его в `r0_…`);
- `cols` — сколько файлов получилось в одном ряду;
- `reverse: true` — если в видео глаза идут справа налево;
- `clips.click` — убери, если клипа-реакции нет.
