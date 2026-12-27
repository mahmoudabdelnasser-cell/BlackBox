// Speedometer used wherever a speed limit is set or shown.
// Drawn here (not Phosphor) so the line keeps its px width (default 1.5px) whatever the icon size.
export function SpeedLimitIcon({ size = 16, stroke = 1.5, className, style, ...rest }) {
  const line = { stroke: 'currentColor', strokeWidth: stroke, strokeLinecap: 'round', strokeLinejoin: 'round', vectorEffect: 'non-scaling-stroke' }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} style={{ flex: 'none', ...style }} aria-hidden="true" {...rest}>
      <path d="M3.54 17.08A9 9 0 1 1 20.46 17.08" {...line} />
      <path d="M12 5v1.8M3 14h1.8M21 14h-1.8M5.64 7.64l1.27 1.27M18.36 7.64l-1.27 1.27" {...line} />
      <path d="M12 14l4-4.5" {...line} />
      <circle cx="12" cy="14" r={stroke < 1.5 ? 1 : 1.25} fill="currentColor" />
    </svg>
  )
}
