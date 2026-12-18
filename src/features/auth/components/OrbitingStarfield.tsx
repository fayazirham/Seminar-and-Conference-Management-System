import { useEffect, useRef } from 'react'

interface Star {
  angle: number
  radius: number
  speed: number
  size: number
  baseAlpha: number
  twinkleAmp: number
  twinkleSpeed: number
  phase: number
  color: string
  glow: boolean
}

export function OrbitingStarfield() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 0
    let height = 0
    let cx = 0
    let cy = 0
    let animationId = 0
    let stars: Star[] = []

    const colors = [
      '255, 255, 255',
      '186, 230, 253',
      '221, 214, 254',
      '254, 243, 199',
    ]

    function buildStars() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas!.width = Math.floor(width * dpr)
      canvas!.height = Math.floor(height * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)

      // Titik pusat orbit jauh di bawah layar agar lintasan melengkung pelan ke kanan
      cx = width * 0.5
      cy = height * 1.95

      const maxR = Math.hypot(width * 0.85, cy) + 80
      const minR = height * 0.85
      const count = Math.min(200, Math.max(95, Math.floor((width * height) / 6500)))

      stars = Array.from({ length: count }, () => {
        const isBright = Math.random() < 0.16
        return {
          angle: Math.random() * Math.PI * 2,
          radius: minR + Math.random() * (maxR - minR),
          // Nilai positif membuat bintang bergerak searah jarum jam (ke kanan di bagian atas layar)
          speed: 0.00012 + Math.random() * 0.00018,
          size: isBright ? 1.3 + Math.random() * 0.8 : 0.55 + Math.random() * 0.75,
          baseAlpha: isBright ? 0.58 + Math.random() * 0.28 : 0.22 + Math.random() * 0.35,
          twinkleAmp: isBright ? 0.36 : 0.22,
          twinkleSpeed: 0.8 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          color: colors[Math.floor(Math.random() * colors.length)],
          glow: isBright,
        }
      })
    }

    function render(now: number) {
      const t = now * 0.001
      ctx!.clearRect(0, 0, width, height)

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]
        s.angle += s.speed

        const x = cx + s.radius * Math.cos(s.angle)
        const y = cy + s.radius * Math.sin(s.angle)

        if (x < -16 || x > width + 16 || y < -16 || y > height + 16) continue

        const alpha = Math.max(
          0.06,
          Math.min(1, s.baseAlpha + Math.sin(t * s.twinkleSpeed + s.phase) * s.twinkleAmp)
        )

        if (s.glow) {
          const halo = ctx!.createRadialGradient(x, y, 0, x, y, s.size * 3.5)
          halo.addColorStop(0, `rgba(${s.color}, ${(alpha * 0.65).toFixed(3)})`)
          halo.addColorStop(1, `rgba(${s.color}, 0)`)
          ctx!.fillStyle = halo
          ctx!.beginPath()
          ctx!.arc(x, y, s.size * 3.5, 0, Math.PI * 2)
          ctx!.fill()
        }

        ctx!.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`
        ctx!.beginPath()
        ctx!.arc(x, y, s.size, 0, Math.PI * 2)
        ctx!.fill()
      }

      animationId = requestAnimationFrame(render)
    }

    buildStars()
    animationId = requestAnimationFrame(render)
    window.addEventListener('resize', buildStars)

    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', buildStars)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      aria-hidden="true"
    />
  )
}