import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { STATES, type Emotion } from '@/components/tv/states'
import { loadScreen, type ScreenLayers } from './screenTexture'

// Плоская фигура «прямоугольник со скруглёнными углами» с правильной UV-развёрткой
// (чтобы картинка экрана легла ровно от угла до угла)
function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2, y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y)
  const g = new THREE.ShapeGeometry(s, 12)
  const p = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h)
  return g
}

const PLASTIC = '#d9d1c0'
const PLASTIC_DARK = '#8c8472'

interface Props {
  emotion: Emotion
  onClick?: () => void
  /** Куда смотреть: −1…1 по каждой оси (x — вправо, y — вниз). Меняется снаружи без перерисовки. */
  look?: { current: { x: number; y: number } }
}

// Насколько далеко лицо сдвигается по экрану, в пикселях холста (592×460)
const LOOK_X = 76
const LOOK_Y = 48

/**
 * 3D-модель ретро-телевизора из простых фигур (без внешних 3D-файлов).
 * Экран — холст (canvas), на который рисуется картинка текущей эмоции.
 * При смене эмоции на долю секунды показываем «рябь» — как при переключении канала.
 */
export function TvModel({ emotion, onClick, look }: Props) {
  const screenGeo = useMemo(() => roundedRect(2.6, 2.02, 0.3), [])

  // Холст 592×460 = экран исходного SVG ×2
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 592
    canvas.height = 460
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    return { canvas, texture }
  }, [])

  const img = useRef<ScreenLayers | null>(null)
  const eye = useRef({ x: 0, y: 0 }) // текущий (сглаженный) сдвиг лица
  const noiseUntil = useRef(0) // до какого момента показывать рябь
  const light = useRef<THREE.PointLight>(null)

  // Новая эмоция → грузим картинку и включаем рябь
  useEffect(() => {
    let alive = true
    noiseUntil.current = performance.now() + 160
    loadScreen(emotion).then((i) => { if (alive) img.current = i })
    return () => { alive = false }
  }, [emotion])

  useFrame((_, dt) => {
    const ctx = canvas.getContext('2d')!
    // Плавно ведём лицо к цели (за ~0.1 с), чтобы взгляд не дёргался
    const target = look?.current ?? { x: 0, y: 0 }
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 14)
    eye.current.x += (target.x - eye.current.x) * k
    eye.current.y += (target.y - eye.current.y) * k
    const now = performance.now()
    if (now < noiseUntil.current || !img.current) {
      // Рябь: случайные серые полоски
      for (let y = 0; y < canvas.height; y += 4) {
        const v = (Math.random() * 180) | 0
        ctx.fillStyle = `rgb(${v},${v},${v})`
        ctx.fillRect(0, y, canvas.width, 4)
      }
    } else {
      const { base, face, over } = img.current
      ctx.drawImage(base, 0, 0, canvas.width, canvas.height)
      ctx.drawImage(face, eye.current.x * LOOK_X, eye.current.y * LOOK_Y, canvas.width, canvas.height) // лицо смотрит на курсор
      ctx.drawImage(over, 0, 0, canvas.width, canvas.height)
      // Лёгкое мерцание кинескопа
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    texture.needsUpdate = true
    // Свет от экрана плавно меняет цвет под эмоцию
    light.current?.color.lerp(new THREE.Color(STATES[emotion].fg), 0.08)
  })

  const click = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onClick?.() }
  const cursor = (v: string) => () => { document.body.style.cursor = v }

  return (
    <group onClick={click} onPointerOver={cursor('pointer')} onPointerOut={cursor('auto')}>
      {/* Корпус */}
      <RoundedBox args={[3.4, 3.05, 2.3]} radius={0.32} smoothness={6} castShadow>
        <meshPhysicalMaterial color={PLASTIC} roughness={0.55} clearcoat={0.35} clearcoatRoughness={0.4} />
      </RoundedBox>
      {/* Задняя «кинескопная» часть */}
      <RoundedBox args={[2.6, 2.3, 1.2]} radius={0.3} position={[0, 0.1, -1.4]}>
        <meshStandardMaterial color={PLASTIC_DARK} roughness={0.7} />
      </RoundedBox>

      {/* Рамка экрана */}
      <RoundedBox args={[2.95, 2.35, 0.14]} radius={0.3} smoothness={6} position={[0, 0.22, 1.12]}>
        <meshStandardMaterial color="#1b1b1b" roughness={0.5} metalness={0.1} />
      </RoundedBox>
      {/* Экран: toneMapped=false — цвета яркие и «светятся» через bloom */}
      <mesh geometry={screenGeo} position={[0, 0.22, 1.2]}>
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {/* Стекло кинескопа с бликом */}
      <mesh geometry={screenGeo} position={[0, 0.22, 1.215]}>
        <meshPhysicalMaterial transparent opacity={0.12} roughness={0.05} clearcoat={1} color="#ffffff" />
      </mesh>
      <pointLight ref={light} position={[0, 0.2, 2]} intensity={5} distance={5} />

      {/* Панель: щель, ручки, светодиод */}
      <mesh position={[-0.75, -1.18, 1.16]}>
        <boxGeometry args={[1.1, 0.09, 0.02]} />
        <meshStandardMaterial color="#2a2721" />
      </mesh>
      {[0.55, 0.9].map((x) => (
        <mesh key={x} position={[x, -1.18, 1.17]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.13, 0.12, 24]} />
          <meshStandardMaterial color="#b7ae9b" roughness={0.35} metalness={0.2} />
        </mesh>
      ))}
      <mesh position={[1.28, -1.18, 1.17]}>
        <sphereGeometry args={[0.06, 16, 16]} />
        <meshBasicMaterial color="#ff3b30" toneMapped={false} />
      </mesh>

      {/* Ножки */}
      {[-1, 1].map((x) => (
        <mesh key={x} position={[x, -1.68, 0.3]}>
          <cylinderGeometry args={[0.18, 0.12, 0.35, 16]} />
          <meshStandardMaterial color={PLASTIC_DARK} />
        </mesh>
      ))}

      {/* Антенна-«рожки» */}
      {[-1, 1].map((s) => (
        <group key={s} position={[0, 1.52, -0.2]} rotation={[0, 0, s * -0.45]}>
          <mesh position={[0, 0.7, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 1.4, 8]} />
            <meshStandardMaterial color="#c9c9c9" metalness={0.9} roughness={0.25} />
          </mesh>
          <mesh position={[0, 1.42, 0]}>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshBasicMaterial color="#7CFFB2" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.55, -0.2]}>
        <sphereGeometry args={[0.18, 24, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#3a3a3a" metalness={0.6} roughness={0.4} />
      </mesh>
    </group>
  )
}
