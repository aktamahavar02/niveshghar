"use client";
import type { AreaUnit } from "@niveshghar/api/preferences";
import { Button } from "@niveshghar/ui/components/button";
import { Checkbox } from "@niveshghar/ui/components/checkbox";
import { Label } from "@niveshghar/ui/components/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@niveshghar/ui/components/select";

import { cn } from "@niveshghar/ui/lib/utils";

import { TYPE_MEANING } from "@niveshghar/api/rera/types";

import { AREA_UNIT_INFO, colorForKey, inrCompact, TYPE_ORDER } from "./constants";
import { BUDGET_STEPS, type FilterState, possessionYears, SIZE_STEPS } from "./filters";
import TypeDot from "./type-dot";

const ANY = "any";

function Choice({
  label,
  anyLabel,
  value,
  options,
  format,
  onChange,
}: {
  label: string;
  anyLabel: string;
  value: number | null;
  options: number[];
  format: (n: number) => string;
  onChange: (n: number | null) => void;
}) {
  const items = [
    { value: ANY, label: anyLabel },
    ...options.map((n) => ({ value: String(n), label: format(n) })),
  ];
  return (
    <Select
      value={value == null ? ANY : String(value)}
      onValueChange={(v) => onChange(v === ANY || v == null ? null : Number(v))}
      items={items}
    >
      <SelectTrigger className="w-full" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

/** Two choices that cannot cross: each offers only values on its side of the other. */
function Range({
  legend,
  steps,
  format,
  min,
  max,
  onChange,
}: {
  legend: string;
  steps: number[];
  format: (n: number) => string;
  min: number | null;
  max: number | null;
  onChange: (min: number | null, max: number | null) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="pb-1.5 text-xs font-medium">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        <Choice
          label={`Minimum ${legend.toLowerCase()}`}
          anyLabel="No min"
          value={min}
          options={steps.filter((n) => max == null || n <= max)}
          format={format}
          onChange={(n) => onChange(n, max)}
        />
        <Choice
          label={`Maximum ${legend.toLowerCase()}`}
          anyLabel="No max"
          value={max}
          options={steps.filter((n) => min == null || n >= min)}
          format={format}
          onChange={(n) => onChange(min, n)}
        />
      </div>
    </fieldset>
  );
}

export default function PropertyFilters({
  filters,
  unit,
  typeCounts,
  active,
  onChange,
  onClear,
  className,
}: {
  filters: FilterState;
  unit: AreaUnit;
  typeCounts: Map<string, number>;
  /** How many filters are on. */
  active: number;
  onChange: (next: FilterState) => void;
  onClear: () => void;
  className?: string;
}) {
  const { short } = AREA_UNIT_INFO[unit];
  const set = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch });
  const sizeApplies = filters.sizeUnit === unit;

  const toggleType = (type: string, on: boolean) =>
    set({ types: on ? [...filters.types, type] : filters.types.filter((t) => t !== type) });

  return (
    <div className={cn("flex max-h-[45vh] flex-col gap-3 overflow-y-auto border p-3", className)}>
      <Range
        legend="Budget"
        steps={BUDGET_STEPS}
        format={inrCompact}
        min={filters.budgetMin}
        max={filters.budgetMax}
        onChange={(budgetMin, budgetMax) => set({ budgetMin, budgetMax })}
      />
      <Range
        legend={`Unit size (${short})`}
        steps={SIZE_STEPS[unit]}
        format={(n) => n.toLocaleString("en-IN")}
        min={sizeApplies ? filters.sizeMin : null}
        max={sizeApplies ? filters.sizeMax : null}
        onChange={(sizeMin, sizeMax) => set({ sizeUnit: unit, sizeMin, sizeMax })}
      />

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium">Possession by (RERA deadline)</span>
        <Choice
          label="Possession by"
          anyLabel="Any time"
          value={filters.possessionBy}
          options={possessionYears()}
          format={(year) => `End of ${year}`}
          onChange={(possessionBy) => set({ possessionBy })}
        />
      </div>

      <fieldset className="flex flex-col gap-2 max-md:gap-0">
        <legend className="pb-1.5 text-xs font-medium">Project type</legend>
        {TYPE_ORDER.map((type) => (
          <Label key={type} className="flex items-start gap-2 py-1 text-sm font-normal max-md:min-h-10">
            <Checkbox
              className="mt-0.5"
              checked={filters.types.includes(type)}
              onCheckedChange={(on) => toggleType(type, on === true)}
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex items-center gap-2">
                <TypeDot color={colorForKey(type)} />
                {type}
                <span className="text-muted-foreground tabular-nums">{(typeCounts.get(type) ?? 0).toLocaleString("en-IN")}</span>
              </span>
              {/* What the RERA term means, in plain words. */}
              <span className="text-xs text-muted-foreground">{TYPE_MEANING[type]}</span>
            </span>
          </Label>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-2 max-md:gap-0">
        <legend className="pb-1.5 text-xs font-medium">Status</legend>
        <Label className="flex items-center gap-2 text-sm font-normal max-md:min-h-10">
          <Checkbox checked={filters.hideFullyBooked} onCheckedChange={(on) => set({ hideFullyBooked: on === true })} />
          Hide fully booked projects
        </Label>
        <Label className="flex items-center gap-2 text-sm font-normal max-md:min-h-10">
          <Checkbox checked={filters.recentOnly} onCheckedChange={(on) => set({ recentOnly: on === true })} />
          Updated on RERA in 2025 or later
        </Label>
        <Label className="flex items-center gap-2 text-sm font-normal max-md:min-h-10">
          <Checkbox checked={filters.hideProblems} onCheckedChange={(on) => set({ hideProblems: on === true })} />
          Hide projects with problems
        </Label>
      </fieldset>

      {active > 0 && (
        <Button variant="ghost" size="xs" className="self-start" onClick={onClear}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
