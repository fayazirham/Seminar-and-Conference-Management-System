import { useEffect, useRef } from 'react'
import { useTheme } from '../../../shared/theme/theme-context'

interface Star {
  angle: number
  radiusRatio: number
  baseSize: number
  baseAlpha: number
  twinkleSpeed: number
  twinklePhase: number
  orbitSpeed: number
  colorIndex: number
  hasGlow: boolean
}

const DARK_STAR_COLORS = ['#ffffff', '#e0f2fe', '#bae6fd', '#93c5fd', '#c7d2fe', '#fef08a']
const LIGHT_STAR_COLORS = ['#059669', '#0d9488', '#10b981', '#0284c7', '#0ea5e9', '#047857']

// Rentang sudut busur layar (canvas Y ke bawah): kiri bawah -> atas tengah -> kanan bawah
const ANGLE_START = -Math.PI * 0.98
const ANGLE_END = -Math.PI * 0.02

export function AdminStarfield() {
  const { isDark } = useTheme()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const isDarkRef = useRef(isDark)

  useEffect(() => {
    isDarkRef.current = isDark
  }, [isDark])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationId = 0
    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = window.devicePixelRatio || 1

    const createStar = (randomAngle = true): Star => {
      const isBright = Math.random() < 0.22
      return {
        angle: randomAngle
          ? ANGLE_START + Math.random() * (ANGLE_END - ANGLE_START)
          : ANGLE_START,
        // Distribusi merata dari dekat bawah hingga melewati sudut atas layar
        radiusRatio: Math.random(),
        baseSize: isBright ? Math.random() * 1.1 + 1.6 : Math.random() * 0.8 + 0.9,
        baseAlpha: isBright ? Math.random() * 0.15 + 0.85 : Math.random() * 0.35 + 0.55,
        twinkleSpeed: Math.random() * 2.0 + 0.8,
        twinklePhase: Math.random() * Math.PI * 2,
        // Positif = bergerak searah jarum jam (dari kiri bawah naik ke tengah lalu turun ke kanan bawah)
        orbitSpeed: Math.random() * 0.00032 + 0.00012,
        colorIndex: Math.floor(Math.random() * DARK_STAR_COLORS.length),
        hasGlow: isBright,
      }
    }

    let stars: Star[] = []

    const syncStarCount = () => {
      // Kepadatan otomatis mengikuti luas layar agar tetap penuh saat zoom out
      const targetCount = Math.max(260, Math.min(720, Math.round((width * height) / 3600)))
      if (stars.length < targetCount) {
        const missing = targetCount - stars.length
        for (let i = 0; i < missing; i++) {
          stars.push(createStar(true))
        }
      } else if (stars.length > targetCount) {
        stars = stars.slice(0, targetCount)
      }
    }

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = window.devicePixelRatio || 1

      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      syncStarCount()
    }

    let time = 0
    const draw = () => {
      // Deteksi perubahan zoom browser (devicePixelRatio berubah saat zoom in/out)
      const currentDpr = window.devicePixelRatio || 1
      if (Math.abs(currentDpr - dpr) > 0.01) {
        resize()
      }

      time += 0.016
      ctx.clearRect(0, 0, width, height)

      const dark = isDarkRef.current
      const palette = dark ? DARK_STAR_COLORS : LIGHT_STAR_COLORS

      // Kompensasi ukuran bintang terhadap zoom agar tidak membesar saat zoom in / hilang saat zoom out
      const sizeCompensation = 1 / Math.max(0.25, Math.min(3, dpr))

      // Pusat orbit di bawah tengah layar
      const cx = width * 0.5
      const cy = height * 1.25
      const minRadius = height * 0.22
      const maxRadius = Math.hypot(width * 0.56, height * 1.32)

      for (const star of stars) {
        star.angle += star.orbitSpeed

        // Jika bintang sudah lewat kanan bawah, munculkan lagi dari kiri bawah
        if (star.angle > ANGLE_END) {
          star.angle = ANGLE_START
          star.radiusRatio = Math.random()
        }

        const radius = minRadius + star.radiusRatio * (maxRadius - minRadius)
        const x = cx + Math.cos(star.angle) * radius
        const y = cy + Math.sin(star.angle) * radius

        if (x < -20 || x > width + 20 || y < -20 || y > height + 20) continue

        const twinkle = 0.65 + 0.35 * Math.sin(time * star.twinkleSpeed + star.twinklePhase)
        const base = dark ? star.baseAlpha : Math.min(1, star.baseAlpha * 0.95)
        const alpha = Math.max(dark ? 0.35 : 0.42, Math.min(1, base * twinkle))
        const color = palette[star.colorIndex]
        const drawSize = star.baseSize * (dark ? 1 : 1.2) * sizeCompensation

        if (star.hasGlow) {
          ctx.globalAlpha = alpha * (dark ? 0.35 : 0.36)
          ctx.fillStyle = color
          ctx.beginPath()
          ctx.arc(x, y, drawSize * 2.8, 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.globalAlpha = alpha
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(x, y, drawSize, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.globalAlpha = 1
      animationId = window.requestAnimationFrame(draw)
    }

    resize()
    draw()

    window.addEventListener('resize', resize)
    return () => {
      window.cancelAnimationFrame(animationId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-screen w-screen"
    />
  )
}
