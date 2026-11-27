import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Float, Lightformer, Sparkles, Text } from '@react-three/drei'
import * as THREE from 'three'
import type { Emotion } from '@/components/tv/states'
import { prefersReducedMotion } from '@/lib/motion'
import { TvModel } from './TvModel'
import { lookAt } from '@/lib/look'
import vt323Url from '@fontsource/vt323/files/vt323-latin-400-normal.woff?url'

interface Props {
  emotion: Emotion
  onTvClick: () => void
}

// Символы вокруг телевизора: [текст, позиция, цвет, размер]. Цвета темнее — фон светлый
const GLYPHS: [string, [number, number, number], string, number][] = [
  ['?', [-2.5, 1.6, -0.5], '#C98F00', 0.9],
  ['!', [2.6, 1.8, -1], '#E0662A', 0.8],
  ['+10', [2.5, -1.3, 0.5], '#0E9A57', 0.55],
  ['1/2', [-2.6, -1.2, 0.2], '#2A78D4', 0.55],
  ['CO2', [-1.9, 2.6, -2], '#12A35C', 0.45],
  ['A+', [1.9, 2.8, -2.4], '#D93B78', 0.5],
]

/** 3D-сцена: телевизор, символы, частицы и мягкий свет (светлая тема, без тёмной постобработки) */
export default function Hero3D({ emotion, onTvClick }: Props) {
  const still = prefersReducedMotion()
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 10], fov: 35 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      // кадры рисуем всегда: даже при «уменьшить движение» глаза должны следить за курсором
    >
      <Rig emotion={emotion} onTvClick={onTvClick} still={still} />

      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 6, 6]} intensity={2.4} />
      <spotLight position={[-5, 4, -6]} intensity={40} color="#7CFFB2" angle={0.6} penumbra={1} />

      {/* Отражения на пластике — из «софтбоксов», без загрузки HDR-файлов */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.5} position={[0, 4, 5]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#7CFFB2" position={[-6, 0, 2]} scale={[2, 6, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#FF6FA0" position={[6, 1, 1]} scale={[2, 6, 1]} />
      </Environment>
    </Canvas>
  )
}

/** Положение мыши на всей странице относительно центра холста: −1…1 */
function useGlobalPointer() {
  const p = useRef({ x: 0, y: 0, t: 0, look: { x: 0, y: 0 } })
  const { gl } = useThree()
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect()
      p.current.x = THREE.MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2), -1, 1)
      p.current.y = THREE.MathUtils.clamp(-(e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2), -1, 1)
      p.current.t = performance.now()
      // Куда смотрят глаза: от центра экрана ТВ (чуть выше середины холста) к курсору
      p.current.look = lookAt(e.clientX, e.clientY, r.left + r.width / 2, r.top + r.height * 0.45)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [gl])
  return p
}

/** Всё, что двигается: телевизор следит за курсором, реагирует на прокрутку и клик */
function Rig({ emotion, onTvClick, still }: { emotion: Emotion; onTvClick: () => void; still: boolean }) {
  const group = useRef<THREE.Group>(null)
  const bounce = useRef(0) // «пружинка» при клике
  const pointer = useGlobalPointer()
  // Ссылка-«окно» на направление взгляда для экрана (обновляется без перерисовки React)
  const look = useMemo(() => ({ get current() { return pointer.current.look } }), [pointer])
  const { viewport } = useThree()
  // Масштаб под размер блока (чтобы ТВ с антенной и символами помещался)
  const scale = Math.min(1, viewport.width / 6.6, viewport.height / 5.6)

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    // Телевизор стоит ровно анфас и не двигается: ни поворотов за мышью, ни сдвига при прокрутке.
    // За курсором следят только глаза на экране (см. TvModel).
    g.rotation.set(0, 0, 0)
    g.position.y = -0.15
    bounce.current = Math.max(0, bounce.current - dt * 2.5) // короткая «пружинка» только при клике
    g.scale.setScalar(scale * (1 + Math.sin(bounce.current * 14) * bounce.current * 0.08))
  })

  return (
    <group ref={group}>
      {/* Без Float: корпус неподвижен */}
      <TvModel emotion={emotion} look={look} onClick={() => { bounce.current = 1; onTvClick() }} />

      {GLYPHS.map(([t, pos, color, size]) => (
        <Float key={t} speed={still ? 0 : 2} rotationIntensity={0.8} floatIntensity={1.4} position={pos}>
          <Text font={vt323Url} fontSize={size} anchorX="center" anchorY="middle">
            {t}
            <meshBasicMaterial color={color} toneMapped={false} />
          </Text>
        </Float>
      ))}

      <Float speed={still ? 0 : 1.2} rotationIntensity={2} floatIntensity={1} position={[-2.8, 0.3, -1.5]}>
        <mesh>
          <torusGeometry args={[0.4, 0.15, 32, 64]} />
          <meshPhysicalMaterial color="#6FB8FF" roughness={0.1} metalness={0.1} clearcoat={1} />
        </mesh>
      </Float>
      <Float speed={still ? 0 : 1.4} rotationIntensity={2} floatIntensity={1.2} position={[2.9, 0.4, -1.8]}>
        <mesh>
          <icosahedronGeometry args={[0.5, 0]} />
          <meshBasicMaterial color="#0E9A57" wireframe toneMapped={false} />
        </mesh>
      </Float>

      <Sparkles count={50} scale={[8, 6, 4]} size={2.5} speed={still ? 0 : 0.35} color="#12A35C" opacity={0.6} />
      <ContactShadows position={[0, -1.95, 0]} opacity={0.35} scale={9} blur={2.4} far={3} />
    </group>
  )
}
