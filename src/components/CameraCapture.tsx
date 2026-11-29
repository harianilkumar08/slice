/**
 * "Right Now" capture: back camera, then front camera (BeReal-style).
 * Falls back to a single camera, then to a file picker. No filters, no camera roll by default.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { putMedia } from "../lib/media";
import { Button, Spinner } from "./ui";

export interface Captured {
  mainUrl: string;
  insetUrl?: string;
  kind: "photo" | "video";
}

type Phase = "idle" | "starting" | "back" | "front" | "recording" | "saving" | "unavailable";

async function videoInputs(): Promise<number> {
  try {
    const d = await navigator.mediaDevices.enumerateDevices();
    return d.filter((x) => x.kind === "videoinput").length;
  } catch {
    return 0;
  }
}

function grab(video: HTMLVideoElement, mirror: boolean): Promise<Blob> {
  const w = Math.min(video.videoWidth || 720, 900);
  const h = Math.round(w * ((video.videoHeight || 960) / (video.videoWidth || 720)));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  if (mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, w, h);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/jpeg", 0.82));
}

export function CameraCapture({
  onCapture,
  allowVideo = false,
  demoFallback,
}: {
  onCapture: (c: Captured) => void;
  allowVideo?: boolean;
  demoFallback?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [dual, setDual] = useState(false);
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const backBlob = useRef<Blob | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  async function openCam(facing: "environment" | "user") {
    stop();
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, width: { ideal: 1080 }, height: { ideal: 1440 } },
      audio: false,
    });
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play().catch(() => undefined);
    }
  }

  async function start() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setPhase("unavailable");
      return;
    }
    setPhase("starting");
    try {
      const n = await videoInputs();
      setDual(n > 1 && mode === "photo");
      await openCam("environment");
      setPhase("back");
    } catch {
      setError("We couldn't open your camera. You can upload a photo you take right now instead.");
      setPhase("unavailable");
    }
  }

  async function shoot() {
    const v = videoRef.current;
    if (!v) return;
    if (phase === "back") {
      const blob = await grab(v, false);
      if (dual) {
        backBlob.current = blob;
        setPhase("starting");
        try {
          await openCam("user");
          setPhase("front");
          return;
        } catch {
          // Front camera failed: fall back to single photo.
        }
      }
      setPhase("saving");
      stop();
      onCapture({ mainUrl: await putMedia(blob), kind: "photo" });
      return;
    }
    if (phase === "front" && backBlob.current) {
      const front = await grab(v, true);
      setPhase("saving");
      stop();
      onCapture({ mainUrl: await putMedia(backBlob.current), insetUrl: await putMedia(front), kind: "photo" });
    }
  }

  function record() {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") return;
    const rec = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => {
      setPhase("saving");
      stop();
      const blob = new Blob(chunks, { type: rec.mimeType || "video/webm" });
      onCapture({ mainUrl: await putMedia(blob), kind: "video" });
    };
    rec.start();
    setPhase("recording");
    setCount(5);
    let left = 5;
    const id = setInterval(() => {
      left -= 1;
      setCount(left);
      if (left <= 0) {
        clearInterval(id);
        rec.stop();
      }
    }, 1000);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setPhase("saving");
    onCapture({ mainUrl: await putMedia(f), kind: f.type.startsWith("video") ? "video" : "photo" });
  }

  const live = phase === "back" || phase === "front" || phase === "recording" || phase === "starting";

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-card bg-ink">
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label="Camera preview"
          className={`size-full object-cover ${phase === "front" ? "-scale-x-100" : ""} ${live ? "" : "hidden"}`}
        />
        {!live && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white/90">
            {phase === "saving" ? (
              <Spinner label="Saving" />
            ) : (
              <div>
                <div className="mb-2 text-4xl" aria-hidden>
                  📸
                </div>
                <p className="text-sm">{error ?? "Unfiltered and right now. Back camera first, then a quick selfie."}</p>
              </div>
            )}
          </div>
        )}
        {phase === "front" && <div className="absolute left-3 top-3 rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-white">Now you! 🤳</div>}
        {phase === "back" && dual && <div className="absolute left-3 top-3 rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-white">1/2 · What you see</div>}
        {phase === "recording" && (
          <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-white">
            <span className="size-2 animate-pulse rounded-full bg-red-500" /> {count}s
          </div>
        )}
        {phase === "front" && backBlob.current && <BackThumb blob={backBlob.current} />}
      </div>

      {allowVideo && (phase === "idle" || phase === "back") && (
        <div role="radiogroup" aria-label="Capture type" className="mx-auto flex rounded-full bg-line p-1 text-sm font-semibold">
          {(["photo", "video"] as const).map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={`min-h-9 rounded-full px-4 ${mode === m ? "bg-paper shadow-soft" : "text-ink-soft"}`}
            >
              {m === "photo" ? "Photo" : "5-sec clip"}
            </button>
          ))}
        </div>
      )}

      {phase === "idle" && <Button onClick={start}>Open camera</Button>}
      {(phase === "back" || phase === "front") &&
        (mode === "video" && phase === "back" ? (
          <Button onClick={record}>● Record 5 seconds</Button>
        ) : (
          <button
            onClick={shoot}
            aria-label={phase === "front" ? "Take selfie" : "Take photo"}
            className="mx-auto grid size-[72px] place-items-center rounded-full border-4 border-slice bg-paper shadow-soft"
          >
            <span className="size-14 rounded-full bg-slice" />
          </button>
        ))}

      {(phase === "unavailable" || phase === "idle") && (
        <>
          <input ref={fileRef} type="file" accept={allowVideo ? "image/*,video/*" : "image/*"} capture="environment" className="hidden" onChange={onFile} />
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            Upload a photo taken now
          </Button>
        </>
      )}
      {demoFallback && (phase === "unavailable" || phase === "idle") && (
        <button onClick={demoFallback} className="min-h-11 text-sm font-semibold text-ink-soft underline underline-offset-4">
          Demo: use an illustrated placeholder
        </button>
      )}
    </div>
  );
}

function BackThumb({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url ? <img src={url} alt="Back camera shot" className="absolute right-3 top-3 h-28 w-20 rounded-2xl border-2 border-white object-cover" /> : null;
}
