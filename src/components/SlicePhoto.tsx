import { useMediaUrl } from "../lib/media";
import type { SliceSlot } from "../lib/types";
import { timeAgo } from "./ui";

const SLOT_LABEL: Record<SliceSlot, string> = { morning: "☀️ Morning", midday: "🌤 Midday", evening: "🌙 Evening" };

/** The BeReal-style "slice": main photo with a small rounded inset, timestamp and slot label. */
export function SlicePhoto({
  main,
  inset,
  kind = "photo",
  at,
  lateByMin,
  slot,
  locked,
  lockHint,
  className = "",
  caption,
  alt = "Slice",
}: {
  main: string;
  inset?: string;
  kind?: "photo" | "video";
  at?: number;
  lateByMin?: number;
  slot?: SliceSlot;
  locked?: boolean;
  lockHint?: string;
  className?: string;
  caption?: string;
  alt?: string;
}) {
  const src = useMediaUrl(main);
  const insetSrc = useMediaUrl(inset);
  return (
    <figure className={`relative overflow-hidden rounded-card bg-line ${className}`}>
      {src &&
        (kind === "video" ? (
          <video src={src} autoPlay loop muted playsInline aria-label={alt} className={`size-full object-cover ${locked ? "scale-110 blur-xl" : ""}`} />
        ) : (
          <img src={src} alt={locked ? "Locked slice" : alt} className={`size-full object-cover ${locked ? "scale-110 blur-xl" : ""}`} />
        ))}
      {insetSrc && !locked && (
        <img src={insetSrc} alt="Front camera" className="absolute left-3 top-3 aspect-[3/4] w-[28%] rounded-2xl border-2 border-white object-cover shadow-soft" />
      )}
      {slot && <span className="absolute right-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">{SLOT_LABEL[slot]}</span>}
      {locked && (
        <div className="absolute inset-0 grid place-items-center bg-white/20 p-3 text-center">
          <div className="rounded-2xl bg-white/85 px-3 py-2 text-xs font-semibold text-ink shadow-soft">
            🔒 {lockHint ?? "Unlocks after you play a game together"}
          </div>
        </div>
      )}
      {!locked && (at || caption) && (
        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-3 pb-2.5 pt-8 text-white">
          {caption && <div className="text-sm font-semibold leading-tight">{caption}</div>}
          {at && (
            <div className="text-[11px] opacity-90">
              {timeAgo(at)}
              {lateByMin ? ` · Posted ${lateByMin} min late` : " · On time"}
            </div>
          )}
        </figcaption>
      )}
    </figure>
  );
}
