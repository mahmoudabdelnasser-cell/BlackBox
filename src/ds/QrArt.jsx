import { useMemo } from 'react'

// Deterministic QR-like artwork for the prototype (not a scannable code).
export function QrArt({ code, size = 120 }) {
  const cells = useMemo(() => {
    let h = 0
    for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0
    const n = 21
    const out = []
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13)
      if (finder) {
        const fx = x > 13 ? x - 14 : x, fy = y > 13 ? y - 14 : y
        if (fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx > 1 && fx < 5 && fy > 1 && fy < 5)) out.push([x, y])
        continue
      }
      h = (h * 1103515245 + 12345) >>> 0
      if ((h >> 16) & 1) out.push([x, y])
    }
    return out
  }, [code])
  return (
    <svg width={size} height={size} viewBox="-1 -1 23 23" style={{ background: '#fff', borderRadius: 6, border: '1px solid var(--border)', flex: 'none' }} aria-label={`QR code ${code}`}>
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill="#121826" />)}
    </svg>
  )
}

