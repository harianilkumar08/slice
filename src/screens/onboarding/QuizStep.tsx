import { useState } from "react";
import { Button } from "../../components/ui";
import { GROUP_LABEL, QUESTIONS, type Group, type Question } from "../../lib/quiz";
import type { QuizAnswers } from "../../lib/types";

const GROUPS: Group[] = ["rhythm", "repair", "values"];

function QuestionField({ q, quiz, onChange }: { q: Question; quiz: QuizAnswers; onChange: (v: QuizAnswers) => void }) {
  const value = quiz[q.key];
  if (q.kind === "slider") {
    const skipped = value === null;
    return (
      <div className="rounded-card bg-paper p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <h3 id={`q-${q.key}`} className="text-[15px] font-bold">
            {q.title}
          </h3>
          {q.optional && (
            <button
              className="min-h-9 rounded-full px-3 text-xs font-semibold text-ink-soft hover:bg-slice-soft"
              onClick={() => onChange({ ...quiz, [q.key]: skipped ? 50 : null })}
            >
              {skipped ? "Answer" : "Skip"}
            </button>
          )}
        </div>
        {skipped ? (
          <p className="mt-2 text-sm text-ink-soft">Skipped — this won't affect your matches.</p>
        ) : (
          <>
            <input
              type="range"
              className="bipolar mt-1"
              min={0}
              max={100}
              step={5}
              value={value as number}
              aria-labelledby={`q-${q.key}`}
              aria-valuetext={`${(value as number) < 50 ? q.left : (value as number) > 50 ? q.right : "In between"}`}
              onChange={(e) => onChange({ ...quiz, [q.key]: Number(e.target.value) })}
            />
            <div className="flex justify-between text-xs font-semibold text-ink-soft">
              <span>{q.left}</span>
              <span>{q.right}</span>
            </div>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-card bg-paper p-4 shadow-soft">
      <h3 className="mb-3 text-[15px] font-bold">{q.title}</h3>
      <div role="radiogroup" aria-label={q.title} className="grid grid-cols-2 gap-2">
        {q.options.map((o) => (
          <button
            key={o.id}
            role="radio"
            aria-checked={value === o.id}
            onClick={() => onChange({ ...quiz, [q.key]: o.id })}
            className={`min-h-12 rounded-2xl border px-3 py-2 text-left text-sm font-semibold ${value === o.id ? "border-slice bg-slice-soft text-slice-dark" : "border-line"}`}
          >
            <span aria-hidden className="mr-1">
              {o.emoji}
            </span>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function QuizEditor({ quiz, onChange, tab, setTab }: { quiz: QuizAnswers; onChange: (q: QuizAnswers) => void; tab: Group; setTab: (g: Group) => void }) {
  return (
    <>
      <div role="tablist" aria-label="Quiz sections" className="sticky top-0 z-10 -mx-1 mb-3 flex gap-1 rounded-full bg-line p-1">
        {GROUPS.map((g) => (
          <button
            key={g}
            role="tab"
            aria-selected={tab === g}
            onClick={() => setTab(g)}
            className={`min-h-10 flex-1 rounded-full text-[13px] font-bold ${tab === g ? "bg-paper shadow-soft" : "text-ink-soft"}`}
          >
            {GROUP_LABEL[g]}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="flex flex-col gap-3">
        {QUESTIONS.filter((q) => q.group === tab).map((q) => (
          <QuestionField key={q.key} q={q} quiz={quiz} onChange={onChange} />
        ))}
      </div>
    </>
  );
}

export function QuizStep({ quiz, onChange, onDone }: { quiz: QuizAnswers; onChange: (q: QuizAnswers) => void; onDone: () => void }) {
  const [tab, setTab] = useState<Group>("rhythm");
  const idx = GROUPS.indexOf(tab);
  return (
    <>
      <h1 className="mt-4 text-[26px] font-extrabold tracking-tight">How you live & love</h1>
      <p className="mb-4 text-sm text-ink-soft">12 quick ones. No right answers — this is how we rank your feed.</p>
      <QuizEditor quiz={quiz} onChange={onChange} tab={tab} setTab={setTab} />
      <div className="mt-auto flex gap-2 pt-6">
        {idx < 2 ? (
          <Button
            className="w-full"
            onClick={() => {
              setTab(GROUPS[idx + 1]);
              document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            Next: {GROUP_LABEL[GROUPS[idx + 1]]}
          </Button>
        ) : (
          <Button className="w-full" onClick={onDone}>
            Continue
          </Button>
        )}
      </div>
    </>
  );
}
