import type { JSX, ReactNode } from "react";

// Settings are asked in plain words; the question is both what is read and what names the control.

export function Slider({ question, value, output = value, min, max, step = 1, ends, onChange }: {
  question: string; value: number; output?: ReactNode; min: number; max: number; step?: number;
  ends?: [string, string]; onChange: (next: number) => void;
}): JSX.Element {
  return (
    <label className="slider">
      <span className="slider-label"><span>{question}</span><output>{output}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={question} onChange={(e) => onChange(Number(e.target.value))} />
      {ends && <span className="ends"><span>{ends[0]}</span><span>{ends[1]}</span></span>}
    </label>
  );
}

export function Choice<T extends string | number | boolean>({ question, value, options, onChange }: {
  question: string; value: T | null; options: [T, string][]; onChange: (next: T) => void;
}): JSX.Element {
  return (
    <div className="control-block">
      <span className="slider-label">{question}</span>
      <div className="seg" role="group" aria-label={question}>
        {options.map(([option, name]) => <button key={name} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>{name}</button>)}
      </div>
    </div>
  );
}
