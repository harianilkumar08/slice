import { motion } from "framer-motion";
import type { Compatibility } from "../lib/compat";

const ROWS: { key: "rhythm" | "repair" | "values"; label: string; hint: string }[] = [
  { key: "rhythm", label: "Rhythm", hint: "Sleep, weekends, energy" },
  { key: "repair", label: "Repair", hint: "Conflict, texting, openness" },
  { key: "values", label: "Values", hint: "Family, ambition, vision" },
];

export function CompatBars({ c, compact = false }: { c: Compatibility; compact?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {ROWS.map((r) => (
        <div key={r.key}>
          <div className="flex justify-between text-xs font-semibold">
            <span>
              {r.label}
              {!compact && <span className="ml-1 font-normal text-ink-soft">· {r.hint}</span>}
            </span>
            <span className="text-ink-soft">{c[r.key]}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
            <motion.div className="h-full rounded-full bg-slice" initial={{ width: 0 }} animate={{ width: `${c[r.key]}%` }} transition={{ duration: 0.6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CompatRing({ value, size = 56 }: { value: number; size?: number }) {
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} aria-label={`${value}% compatible`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#fff" strokeOpacity={0.5} strokeWidth={5} fill="rgba(255,255,255,.85)" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="#FF7A59"
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: circ * (1 - value / 100) }}
          transition={{ duration: 0.8 }}
        />
      </svg>
      <span className="absolute text-sm font-extrabold">{value}%</span>
    </div>
  );
}
