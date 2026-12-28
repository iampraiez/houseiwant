import type { CSSProperties } from 'react'

type MotifKind = 'house' | 'key' | 'pin' | 'diamond' | 'floorplan'

const MOTIFS: {
  kind: MotifKind
  left: string
  size: number
  dur: string
  delay: string
  driftX: string
  rot: string
  opacity: number
}[] = [
  { kind: 'house', left: '6%', size: 32, dur: '28s', delay: '-4s', driftX: '28px', rot: '16deg', opacity: 0.22 },
  { kind: 'diamond', left: '16%', size: 22, dur: '24s', delay: '-14s', driftX: '-22px', rot: '-24deg', opacity: 0.19 },
  { kind: 'pin', left: '28%', size: 28, dur: '32s', delay: '-21s', driftX: '24px', rot: '14deg', opacity: 0.2 },
  { kind: 'floorplan', left: '41%', size: 34, dur: '34s', delay: '-8s', driftX: '-20px', rot: '-12deg', opacity: 0.18 },
  { kind: 'key', left: '55%', size: 30, dur: '26s', delay: '-17s', driftX: '26px', rot: '18deg', opacity: 0.21 },
  { kind: 'house', left: '69%', size: 32, dur: '30s', delay: '-25s', driftX: '-24px', rot: '-16deg', opacity: 0.22 },
  { kind: 'diamond', left: '82%', size: 24, dur: '22s', delay: '-11s', driftX: '18px', rot: '22deg', opacity: 0.2 },
  { kind: 'pin', left: '92%', size: 28, dur: '29s', delay: '-3s', driftX: '-26px', rot: '-15deg', opacity: 0.2 },
]

function MotifSvg({ kind, size }: { kind: MotifKind; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#62B2FE"
      strokeWidth={1.45}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {kind === 'house' && (
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
      )}
      {kind === 'key' && (
        <>
          <circle cx="8.5" cy="12" r="3.5" />
          <path d="M12 12h9m-3 0v3m3-3v2.5" />
        </>
      )}
      {kind === 'pin' && (
        <>
          <path d="M12 21s6-5.6 6-10.5a6 6 0 1 0-12 0C6 15.4 12 21 12 21Z" />
          <circle cx="12" cy="10.5" r="2" />
        </>
      )}
      {kind === 'diamond' && <path d="M12 3 21 12 12 21 3 12 12 3Z" />}
      {kind === 'floorplan' && (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M4 11h7V4M14 20v-7h6" />
        </>
      )}
    </svg>
  )
}

/**
 * Calm, visible architectural backdrop rendered behind every page:
 * fine blueprint dot-grid + soft sky-blue ambient washes + gently drifting line motifs.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Subtle architectural grid + intersection dots */}
      <div className="absolute inset-0 opacity-75 [background-image:radial-gradient(rgba(31,116,209,0.16)_1.25px,transparent_1.25px)] [background-size:36px_36px] [mask-image:radial-gradient(ellipse_95%_90%_at_50%_45%,black_45%,transparent_100%)]" />

      {/* Soft sky-blue atmospheric washes */}
      <div className="absolute -left-24 top-[8%] h-[520px] w-[520px] rounded-full bg-[radial-gradient(closest-side,rgba(98,178,254,0.16),transparent)]" />
      <div className="absolute -right-24 bottom-[4%] h-[560px] w-[560px] rounded-full bg-[radial-gradient(closest-side,rgba(125,211,252,0.15),transparent)]" />
      <div className="absolute left-1/2 top-[48%] h-[420px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(98,178,254,0.08),transparent)]" />

      {/* Gently drifting architectural line motifs */}
      {MOTIFS.map((m, idx) => (
        <span
          key={idx}
          className="ambient-drift absolute top-0"
          style={
            {
              left: m.left,
              '--drift-dur': m.dur,
              '--drift-delay': m.delay,
              '--drift-x': m.driftX,
              '--drift-rot': m.rot,
              '--drift-opacity': m.opacity,
            } as CSSProperties
          }
        >
          <MotifSvg kind={m.kind} size={m.size} />
        </span>
      ))}
    </div>
  )
}
