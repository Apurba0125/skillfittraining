import { useEffect, useRef, useState } from 'react'

/* [ref, seen]: `seen` turns true, once, when that much of the element is on screen. */
export function useSeen(threshold = 0.6) {
  const ref = useRef(null), [seen, setSeen] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); o.disconnect() } }, { threshold })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [threshold])
  return [ref, seen]
}
