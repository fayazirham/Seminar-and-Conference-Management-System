import { useEffect, useRef } from 'react'

export type CrewMood = 'watching' | 'privacy' | 'peeking' | 'excited'

interface SpaceDoodleCrewProps {
  mood: CrewMood
  statusLabel: string
}

export function SpaceDoodleCrew({ mood, statusLabel }: SpaceDoodleCrewProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const updateEyes = (clientX: number, clientY: number) => {
      const root = containerRef.current
      if (!root) return

      const eyes = root.querySelectorAll<SVGGElement>('.doodle-eye')
      eyes.forEach((eyeGroup) => {
        const pupil = eyeGroup.querySelector<SVGCircleElement>('.pupil')
        const glint = eyeGroup.querySelector<SVGCircleElement>('.glint')
        if (!pupil || !glint) return

        const cx = parseFloat(eyeGroup.getAttribute('data-cx') || '0')
        const cy = parseFloat(eyeGroup.getAttribute('data-cy') || '0')
        const maxRadius = parseFloat(eyeGroup.getAttribute('data-r') || '4')

        const rect = eyeGroup.getBoundingClientRect()
        const eyeCenterX = rect.left + rect.width / 2
        const eyeCenterY = rect.top + rect.height / 2

        const dx = clientX - eyeCenterX
        const dy = clientY - eyeCenterY
        const angle = Math.atan2(dy, dx)
        const distance = Math.min(maxRadius, Math.hypot(dx, dy) / 28)

        const offsetX = Math.cos(angle) * distance
        const offsetY = Math.sin(angle) * distance

        pupil.setAttribute('cx', (cx + offsetX).toFixed(2))
        pupil.setAttribute('cy', (cy + offsetY).toFixed(2))
        glint.setAttribute('cx', (cx - 1.3 + offsetX).toFixed(2))
        glint.setAttribute('cy', (cy - 1.3 + offsetY).toFixed(2))
      })
    }

    const handleMouseMove = (e: MouseEvent) => updateEyes(e.clientX, e.clientY)
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updateEyes(e.touches[0].clientX, e.touches[0].clientY)
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('touchmove', handleTouchMove, { passive: true })
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('touchmove', handleTouchMove)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className={`relative z-10 my-5 select-none ${mood === 'privacy' ? 'eyes-closed' : ''}`}
    >
      <div className="mb-2.5 flex justify-center">
        <span className="rounded-full border border-sky-300/25 bg-slate-950/75 px-3 py-1 font-mono text-[10px] text-sky-200 shadow backdrop-blur-md">
          {statusLabel}
        </span>
      </div>

      <svg
        className="mx-auto w-full max-w-[350px] overflow-visible"
        viewBox="0 0 350 165"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Dasar Orbit Bawah */}
        <ellipse
          cx="175"
          cy="152"
          rx="158"
          ry="10"
          fill="rgba(56, 189, 248, 0.1)"
          stroke="rgba(125, 211, 252, 0.25)"
          strokeDasharray="4 4"
        />

        {/* KARAKTER 1: ASTRO-BOT */}
        <g transform="translate(12, 24)">
          <g className="doodle-float-1">
            <line x1="36" y1="16" x2="36" y2="3" stroke="#7dd3fc" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="36" cy="3" r="4" fill="#38bdf8" />
            <rect x="4" y="42" width="7" height="18" rx="3.5" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
            <rect x="61" y="42" width="7" height="18" rx="3.5" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
            <rect x="10" y="16" width="52" height="92" rx="26" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="2.5" />
            <rect x="16" y="30" width="40" height="32" rx="14" fill="#082f49" stroke="#7dd3fc" strokeWidth="1.5" />
            <g className="doodle-eye" data-cx="28" data-cy="46" data-r="4.2">
              <circle cx="28" cy="46" r="7.5" fill="#ffffff" />
              <circle className="pupil" cx="28" cy="46" r="3.8" fill="#0f172a" />
              <circle className="glint" cx="26.5" cy="44.5" r="1.3" fill="#ffffff" />
              <rect className="eyelid" x="20" y="38" width="16" height="16" rx="7" fill="#0284c7" />
            </g>
            <g className="doodle-eye" data-cx="44" data-cy="46" data-r="4.2">
              <circle cx="44" cy="46" r="7.5" fill="#ffffff" />
              <circle className="pupil" cx="44" cy="46" r="3.8" fill="#0f172a" />
              <circle className="glint" cx="42.5" cy="44.5" r="1.3" fill="#ffffff" />
              <rect className="eyelid" x="36" y="38" width="16" height="16" rx="7" fill="#0284c7" />
            </g>
            <path d="M31 73 Q36 78 41 73" stroke="#e0f2fe" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="36" cy="91" r="5" fill="#bae6fd" opacity="0.8" />
          </g>
        </g>

        {/* KARAKTER 2: STAR-ALIEN */}
        <g transform="translate(95, 6)">
          <g className="doodle-float-2">
            <path d="M26 24 Q18 8 12 6" stroke="#bef264" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="12" cy="6" r="3.5" fill="#d9f99d" />
            <path d="M48 24 Q56 8 62 6" stroke="#bef264" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="62" cy="6" r="3.5" fill="#d9f99d" />
            <rect x="11" y="22" width="52" height="106" rx="26" fill="#65a30d" stroke="#ecfccb" strokeWidth="2.5" />
            <g className="doodle-eye" data-cx="28" data-cy="52" data-r="4.5">
              <circle cx="28" cy="52" r="8.5" fill="#ffffff" />
              <circle className="pupil" cx="28" cy="52" r="4.2" fill="#0f172a" />
              <circle className="glint" cx="26.5" cy="50.5" r="1.4" fill="#ffffff" />
              <rect className="eyelid" x="19" y="43" width="18" height="18" rx="8" fill="#4d7c0f" />
            </g>
            <g className="doodle-eye" data-cx="46" data-cy="52" data-r="4.5">
              <circle cx="46" cy="52" r="8.5" fill="#ffffff" />
              <circle className="pupil" cx="46" cy="52" r="4.2" fill="#0f172a" />
              <circle className="glint" cx="44.5" cy="50.5" r="1.4" fill="#ffffff" />
              <rect className="eyelid" x="37" y="43" width="18" height="18" rx="8" fill="#4d7c0f" />
            </g>
            <ellipse cx="37" cy="70" rx="4" ry="3" fill="#1a2e05" />
            <circle cx="25" cy="92" r="3" fill="#bef264" opacity="0.6" />
            <circle cx="48" cy="100" r="4" fill="#bef264" opacity="0.6" />
          </g>
        </g>

        {/* KARAKTER 3: ROCKET-BUDDY */}
        <g transform="translate(178, 22)">
          <g className="doodle-float-3">
            <path d="M16 74 L4 96 L18 92 Z" fill="#ea580c" stroke="#ffedd5" strokeWidth="2" strokeLinejoin="round" />
            <path d="M58 74 L70 96 L56 92 Z" fill="#ea580c" stroke="#ffedd5" strokeWidth="2" strokeLinejoin="round" />
            <path d="M29 106 Q37 124 45 106 Z" fill="#fde047" />
            <path
              d="M37 4 C54 20 58 50 58 104 L16 104 C16 50 20 20 37 4 Z"
              fill="#f97316"
              stroke="#ffedd5"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M24 24 Q37 29 50 24" stroke="#ffedd5" strokeWidth="2" strokeLinecap="round" />
            <g className="doodle-eye" data-cx="29" data-cy="52" data-r="4">
              <circle cx="29" cy="52" r="7.5" fill="#ffffff" />
              <circle className="pupil" cx="29" cy="52" r="3.8" fill="#0f172a" />
              <circle className="glint" cx="27.5" cy="50.5" r="1.3" fill="#ffffff" />
              <rect className="eyelid" x="21" y="44" width="16" height="16" rx="7" fill="#c2410c" />
            </g>
            <g className="doodle-eye" data-cx="45" data-cy="52" data-r="4">
              <circle cx="45" cy="52" r="7.5" fill="#ffffff" />
              <circle className="pupil" cx="45" cy="52" r="3.8" fill="#0f172a" />
              <circle className="glint" cx="43.5" cy="50.5" r="1.3" fill="#ffffff" />
              <rect className="eyelid" x="37" y="44" width="16" height="16" rx="7" fill="#c2410c" />
            </g>
            <path d="M32 68 Q37 73 42 68" stroke="#fff7ed" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </g>

        {/* KARAKTER 4: PLANET-PAL */}
        <g transform="translate(258, 42)">
          <g className="doodle-float-4">
            <path d="M4 52 Q40 34 76 52" stroke="#c4b5fd" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
            <circle cx="40" cy="52" r="30" fill="#7c3aed" stroke="#ede9fe" strokeWidth="2.5" />
            <path d="M4 52 Q40 68 76 52" stroke="#ddd6fe" strokeWidth="3" strokeLinecap="round" />
            <g className="doodle-eye" data-cx="31" data-cy="46" data-r="3.8">
              <circle cx="31" cy="46" r="7" fill="#ffffff" />
              <circle className="pupil" cx="31" cy="46" r="3.5" fill="#0f172a" />
              <circle className="glint" cx="29.8" cy="44.8" r="1.2" fill="#ffffff" />
              <rect className="eyelid" x="23" y="38" width="16" height="16" rx="7" fill="#5b21b6" />
            </g>
            <g className="doodle-eye" data-cx="49" data-cy="46" data-r="3.8">
              <circle cx="49" cy="46" r="7" fill="#ffffff" />
              <circle className="pupil" cx="49" cy="46" r="3.5" fill="#0f172a" />
              <circle className="glint" cx="47.8" cy="44.8" r="1.2" fill="#ffffff" />
              <rect className="eyelid" x="41" y="38" width="16" height="16" rx="7" fill="#5b21b6" />
            </g>
            <path d="M36 60 Q40 63 44 60" stroke="#ede9fe" strokeWidth="2" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    </div>
  )
}