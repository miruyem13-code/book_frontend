import { useId } from 'react'

// Decorative eight-point girih tiling, the geometry of Samarkand and Bukhara tilework.
// Purely ornamental: always hidden from assistive technology.
export function GirihPanel({ className = '', children }) {
  const id = useId().replace(/:/g, '')
  return <div className={`girih-panel ${className}`}>
    <svg className="girih-svg" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice" viewBox="0 0 480 480">
      <defs>
        <pattern id={`tile-${id}`} width="80" height="80" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="22" y="22" width="36" height="36" />
            <rect x="22" y="22" width="36" height="36" transform="rotate(45 40 40)" />
            <circle cx="40" cy="40" r="7" />
            <path d="M0 0 22 22M80 0 58 22M0 80 22 58M80 80 58 58M40 0v14.5M40 80V65.5M0 40h14.5M80 40H65.5" />
          </g>
        </pattern>
      </defs>
      <rect width="480" height="480" fill={`url(#tile-${id})`} />
      <g className="girih-star" transform="translate(320 200)">
        <rect x="-74" y="-74" width="148" height="148" />
        <rect x="-74" y="-74" width="148" height="148" transform="rotate(45)" />
        <circle r="46" className="girih-star-core" />
        <rect x="-26" y="-26" width="52" height="52" className="girih-star-inner" />
        <rect x="-26" y="-26" width="52" height="52" transform="rotate(45)" className="girih-star-inner" />
      </g>
    </svg>
    {children}
  </div>
}
