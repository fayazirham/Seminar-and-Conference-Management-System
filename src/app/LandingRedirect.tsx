import { useEffect } from 'react'

export function LandingRedirect() {
  useEffect(() => {
    window.location.replace('/landing.html')
  }, [])

  return null
}
