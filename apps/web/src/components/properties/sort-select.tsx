"use client";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@niveshghar/ui/components/select";

import { type SortKey, sortOptions } from "./constants";
import { useAreaUnit } from "./use-area-unit";

export default function SortSelect({
  value,
  searching,
  onChange,
}: {
  value: SortKey;
  searching: boolean;
  onChange: (next: SortKey) => void;
}) {
  const unit = useAreaUnit();
  const choices = sortOptions(unit, searching);
  return (
    <Select value={value} onValueChange={(v) => onChange(v as SortKey)} items={choices}>
      <SelectTrigger className="w-full" aria-label="Sort projects">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {choices.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
