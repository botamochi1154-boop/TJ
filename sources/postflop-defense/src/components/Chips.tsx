const CHIPS: [number, string, string][] = [
  [25, '#2b2f38', '#d9d4c7'], [5, '#9c3f35', '#ecd9d2'], [1, '#3c6a9a', '#dbe4ee'], [0.5, '#c9c3b4', '#6d685c'],
]

/** 額に応じて積まれるチップ。見た目が潰れないよう最大7枚 */
export function Chips({ amount, size = 26 }: { amount: number; size?: number }) {
  const stack: [string, string][] = []
  let rest = amount
  for (const [v, a, b] of CHIPS) while (rest >= v && stack.length < 7) { stack.push([a, b]); rest -= v }
  if (!stack.length) stack.push(['#c9c3b4', '#6d685c'])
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
