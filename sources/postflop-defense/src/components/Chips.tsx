const DARK = ['#2b2f38', '#d9d4c7'] as const, RED = ['#a3382e', '#f0dcd6'] as const, BLUE = ['#2f64a3', '#dbe4ee'] as const

/** 額が大きいほど必ず高く積む（1.8bb で2枚、24bb で5枚、66bb 以上で9枚） */
export function Chips({ amount, size = 26 }: { amount: number; size?: number }) {
  const n = Math.min(9, 1 + Math.floor(Math.sqrt(amount)))
  const stack = Array.from({ length: n }, (_, i) => (amount >= 25 && i < n * 0.4 ? DARK : amount >= 5 && i < n * 0.7 ? RED : BLUE))
  const h = 16 + stack.length * 5
  return (
    <svg width={size} height={(size * h) / 34} viewBox={`0 0 34 ${h}`} aria-hidden="true" className="flex-none overflow-visible">
      <ellipse cx="18" cy={h - 7} rx="17" ry="7" fill="#000" opacity=".35" />
      {stack.map(([a, b], i) => {
        const y = h - 14 - i * 5
        return (
          <g key={i}>
            <path d={`M1 ${y}v5a16 6 0 0 0 32 0v-5Z`} fill={a} />
            <path d={`M6 ${y + 4}v5l4 1.300v-5ZM15 ${y + 5.700}v5h4v-5ZM24 ${y + 5.300}v5l4-1.300v-5Z`} fill={b} opacity=".85" />
            <path d={`M1 ${y}v5a16 6 0 0 0 32 0v-5`} fill="none" stroke="#000" strokeOpacity=".35" strokeWidth=".8" />
            <ellipse cx="17" cy={y} rx="16" ry="6" fill={a} />
            <ellipse cx="17" cy={y} rx="15.400" ry="5.500" fill="none" stroke={b} strokeOpacity=".8" strokeWidth="1.600" strokeDasharray="6 7" />
            <ellipse cx="17" cy={y} rx="9" ry="3.100" fill="none" stroke={b} strokeOpacity=".55" strokeWidth=".8" />
          </g>
        )
      })}
    </svg>
  )
}
