import { AnimatePresence, motion } from "framer-motion";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useNavigate } from "react-router-dom";

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const styles: Record<Variant, string> = {
    primary: "bg-slice text-white shadow-soft hover:bg-slice-dark disabled:bg-[#f3c2b3]",
    secondary: "bg-paper text-ink border border-line hover:bg-cream",
    ghost: "bg-transparent text-ink-soft hover:bg-slice-soft",
    danger: "bg-[#fdecea] text-[#b3261e] hover:bg-[#f9d6d2]",
  };
  return (
    <button
      className={`min-h-11 rounded-full px-5 py-2.5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-card bg-paper shadow-soft ${className}`}>{children}</div>;
}

export function Pill({ children, tone = "slice" }: { children: ReactNode; tone?: "slice" | "sage" | "plain" }) {
  const t = { slice: "bg-slice-soft text-slice-dark", sage: "bg-[#e3efea] text-[#3f6b5d]", plain: "bg-cream text-ink-soft border border-line" }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${t}`}>{children}</span>;
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label={label} className="h-2 w-full overflow-hidden rounded-full bg-line">
      <motion.div className="h-full rounded-full bg-slice" initial={false} animate={{ width: `${Math.max(4, value * 100)}%` }} />
    </div>
  );
}

export function TopBar({ title, back, right, sub }: { title: ReactNode; back?: boolean | string; right?: ReactNode; sub?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 bg-cream/90 px-4 pb-2 pt-3 backdrop-blur">
      {back && (
        <button
          aria-label="Back"
          onClick={() => (typeof back === "string" ? nav(back) : nav(-1))}
          className="grid size-11 place-items-center rounded-full text-xl hover:bg-slice-soft"
        >
          ←
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-xl font-extrabold tracking-tight">{title}</h1>
        {sub && <div className="text-xs text-ink-soft">{sub}</div>}
      </div>
      {right}
    </header>
  );
}

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="absolute inset-0 z-50 flex items-end bg-black/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="max-h-[85%] w-full overflow-y-auto rounded-t-[28px] bg-paper p-5 pb-8"
            initial={{ y: 40 }}
            animate={{ y: 0 }}
            exit={{ y: 60 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" />
            {title && <h2 className="mb-3 text-lg font-bold">{title}</h2>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Empty({ emoji, title, body, action }: { emoji: string; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      <div className="mb-3 text-5xl" aria-hidden>
        {emoji}
      </div>
      <h2 className="text-lg font-bold">{title}</h2>
      {body && <p className="mt-1 text-sm text-ink-soft">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span role="status" aria-label={label} className="inline-block size-5 animate-spin rounded-full border-2 border-slice border-t-transparent" />
  );
}

export function Toast({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role="status"
          className="absolute inset-x-6 top-4 z-[60] rounded-2xl bg-ink px-4 py-3 text-center text-sm font-medium text-white shadow-soft"
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -20, opacity: 0 }}
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function timeAgo(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
