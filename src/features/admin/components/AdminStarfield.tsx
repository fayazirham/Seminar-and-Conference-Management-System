import { useEffect, useRef } from 'react'

interface Star {
  angle: number
  radiusRatio: number
  size: number
  baseAlpha: number
  twinkleSpeed: number
  twinklePhase: number
  orbitSpeed: number
  color: string
  hasGlow: boolean
}

const STAR_COLORS = ['#ffffff', '#e0f2fe', '#bae6fd', '#93c5fd', '#c7d2fe', '#fef08a']

export function AdminStarfield() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationId = 0
    let width = window.innerWidth
    let height = window.innerHeight

    // 1.000 bintang terang di lingkaran penuh 360° agar seluruh area layar selalu ramai & merata
    const minRatio = 0.25
    const maxRatio = 1.65
    const stars: Star[] = Array.from({ length: 1000 }, () => {
      const t = Math.sqrt(Math.random())
      const radiusRatio = minRatio + t * (maxRatio - minRatio)
      const isBright = Math.random() < 0.22

      return {
        angle: Math.random() * Math.PI * 2,
        radiusRatio,
        size: isBright ? Math.random() * 1.1 + 1.5 : Math.random() * 0.7 + 0.9,
        baseAlpha: isBright ? Math.random() * 0.15 + 0.85 : Math.random() * 0.35 + 0.55,
        twinkleSpeed: Math.random() * 2.0 + 0.8,
        twinklePhase: Math.random() * Math.PI * 2,
        // Kecepatan positif = mengorbit searah jarum jam (ke arah kanan)
        orbitSpeed: Math.random() * 0.00024 + 0.00009,
        color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
        hasGlow: isBright,
      }
    })

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    let time = 0
    const draw = () => {
      time += 0.016
      ctx.clearRect(0, 0, width, height)

      // Pusat orbit dikunci relatif terhadap layar
      const cx = width * 0.5
      const cy = height * 1.38
      const maxRadius = Math.hypot(width, height)

      for (const star of stars) {
        star.angle += star.orbitSpeed

        const radius = star.radiusRatio * maxRadius
        const x = cx + Math.cos(star.angle) * radius
        const y = cy + Math.sin(star.angle) * radius

        if (x < -16 || x > width + 16 || y < -16 || y > height + 16) continue

        const twinkle = 0.65 + 0.35 * Math.sin(time * star.twinkleSpeed + star.twinklePhase)
        const alpha = Math.max(0.35, Math.min(1, star.baseAlpha * twinkle))

        // Efek glow lembut untuk bintang yang lebih terang
        if (star.hasGlow) {
          ctx.globalAlpha = alpha * 0.35
          ctx.fillStyle = star.color
          ctx.beginPath()
          ctx.arc(x, y, star.size * 3.0, 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.globalAlpha = alpha
        ctx.fillStyle = star.color
        ctx.beginPath()
        ctx.arc(x, y, star.size, 0, Math.PI * 2)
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