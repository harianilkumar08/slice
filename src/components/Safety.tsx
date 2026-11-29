import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { actions } from "../lib/store";
import { Button, Sheet } from "./ui";

const REASONS = ["Harassment or bullying", "Sexual content", "Fake profile or scam", "Under 18", "Hate speech", "Something else"];

/** Report & block entry point; shown on every profile and chat. */
export function SafetyButton({ profileId, name, onDone }: { profileId: string; name: string; onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"menu" | "report" | "done">("menu");
  const nav = useNavigate();
  return (
    <>
      <button
        aria-label={`Safety options for ${name}`}
        onClick={() => {
          setStep("menu");
          setOpen(true);
        }}
        className="grid size-11 place-items-center rounded-full text-lg text-ink-soft hover:bg-slice-soft"
      >
        ⋯
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={step === "done" ? "Thanks for telling us" : `Safety · ${name}`}>
        {step === "menu" && (
          <div className="flex flex-col gap-2">
            <Button variant="secondary" onClick={() => setStep("report")}>
              🚩 Report {name}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                actions.block(profileId);
                setOpen(false);
                onDone?.();
                nav("/matches");
              }}
            >
              🚫 Block {name}
            </Button>
            <p className="mt-2 text-xs text-ink-soft">Blocking removes the match and hides you from each other. {name} isn't notified.</p>
          </div>
        )}
        {step === "report" && (
          <div className="flex flex-col gap-2">
            {REASONS.map((r) => (
              <Button
                key={r}
                variant="secondary"
                className="text-left"
                onClick={() => {
                  actions.report(profileId, r);
                  setStep("done");
                }}
              >
                {r}
              </Button>
            ))}
          </div>
        )}
        {step === "done" && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-ink-soft">Our team reviews every report. Do you also want to block {name}?</p>
            <Button
              variant="danger"
              onClick={() => {
                actions.block(profileId);
                setOpen(false);
                nav("/matches");
              }}
            >
              Block {name}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Not now
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
