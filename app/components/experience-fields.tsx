import { useState } from "react";

import { Icon } from "./account-ui";
import {
  experienceLevels,
  maxWorkDomains,
  workDomains,
  type ExperienceLevel,
  type WorkDomain,
} from "~/lib/profile-fields";

/*
 * The "Experience level" and "Work domain(s)" inputs, used in wizard step 2
 * and in /app/home's edit dialog. They submit as `experienceLevel` and
 * `workDomains` with whatever form they're placed in. Both optional.
 */

export function ExperienceFields({
  defaultLevel,
  defaultDomains,
  onChange,
  idPrefix = "experience",
}: {
  defaultLevel: ExperienceLevel | null;
  defaultDomains: readonly WorkDomain[];
  /** Called on every change, e.g. to update a live preview. */
  onChange?: (level: ExperienceLevel | null, domains: WorkDomain[]) => void;
  idPrefix?: string;
}) {
  const [level, setLevel] = useState<ExperienceLevel | null>(defaultLevel);
  const [domains, setDomains] = useState<WorkDomain[]>([...defaultDomains]);

  const chooseLevel = (next: ExperienceLevel) => {
    setLevel(next);
    onChange?.(next, domains);
  };
  const toggleDomain = (domain: WorkDomain, on: boolean) => {
    const next = on ? [...domains, domain] : domains.filter((d) => d !== domain);
    setDomains(next);
    onChange?.(level, next);
  };

  return (
    <div className="flex flex-col gap-7">
      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-1 p-0 text-[17px] font-semibold text-ink">Experience level</legend>
        <p className="m-0 mb-3 text-[15px] text-muted">Optional.</p>
        <div className="grid max-w-[460px] grid-cols-2 gap-2.5">
          {experienceLevels.map((option) => (
            <label key={option.value} htmlFor={`${idPrefix}-level-${option.value}`} className={choiceCard}>
              <input
                id={`${idPrefix}-level-${option.value}`}
                type="radio"
                name="experienceLevel"
                value={option.value}
                checked={level === option.value}
                onChange={() => chooseLevel(option.value)}
                className="sr-only"
              />
              <span className="text-[15px] leading-tight font-semibold text-ink">{option.label}</span>
              <span className="text-[13px] text-muted">{option.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-1 p-0 text-[17px] font-semibold text-ink">Work domain(s)</legend>
        <p className="m-0 mb-3 text-[15px] text-muted">Optional. Pick up to {maxWorkDomains}.</p>
        <div className="flex flex-wrap gap-2.5">
          {workDomains.map((option) => {
            const on = domains.includes(option.value);
            const full = !on && domains.length >= maxWorkDomains;
            return (
              <label
                key={option.value}
                htmlFor={`${idPrefix}-domain-${option.value}`}
                className={`${choiceChip} ${full ? "cursor-not-allowed opacity-45" : "cursor-pointer"}`}
              >
                <input
                  id={`${idPrefix}-domain-${option.value}`}
                  type="checkbox"
                  name="workDomains"
                  value={option.value}
                  checked={on}
                  disabled={full}
                  onChange={(e) => toggleDomain(option.value, e.currentTarget.checked)}
                  className="sr-only"
                />
                <Icon size={16} strokeWidth={2.5} className="hidden text-pine group-has-checked:block">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </Icon>
                {option.label}
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

const choiceCard =
  "group flex cursor-pointer flex-col gap-1 rounded-xl border border-edge bg-white p-3 transition-colors hover:border-field has-checked:border-pine has-checked:bg-mist has-checked:ring-1 has-checked:ring-pine has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pine";
const choiceChip =
  "group inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-edge bg-white px-3.5 text-[15px] font-medium text-ink transition-colors hover:border-field has-checked:border-pine has-checked:bg-mist has-checked:ring-1 has-checked:ring-pine has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pine";
