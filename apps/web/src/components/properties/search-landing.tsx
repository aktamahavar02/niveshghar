"use client";
import { Button } from "@niveshghar/ui/components/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@niveshghar/ui/components/input-group";
import { MapIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const SUGGESTIONS = ["Bopal", "Satellite", "Gota", "Adajan", "Alkapuri", "Kalawad Road"];

/** The map page before a search: nothing but the search box. */
export default function SearchLanding() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const q = query.trim();

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 p-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold">Find a property in Gujarat</h1>
        <p className="text-sm text-muted-foreground">Search RERA-registered projects, then explore them on the map.</p>
      </div>
      <form
        className="flex w-full max-w-2xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (q) router.push(`/map?q=${encodeURIComponent(q)}`);
        }}
      >
        <InputGroup className="h-10 flex-1">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            autoFocus
            value={query}
            maxLength={100}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Area, project, promoter or RERA no."
            aria-label="Search projects"
          />
        </InputGroup>
        <Button type="submit" size="lg" className="h-10" disabled={!q}>
          Search
        </Button>
        {/* Carries what was typed. With nothing typed, it opens the whole map. */}
        <Button
          variant="outline"
          size="lg"
          className="h-10"
          nativeButton={false}
          render={<Link href={q ? `/map?q=${encodeURIComponent(q)}` : "/map?view=all"} />}
        >
          <MapIcon data-icon="inline-start" />
          Open map
        </Button>
      </form>
      <div className="flex flex-wrap justify-center gap-1.5">
        {SUGGESTIONS.map((s) => (
          <Button
            key={s}
            variant="outline"
            size="xs"
            nativeButton={false}
            render={<Link href={`/map?q=${encodeURIComponent(s)}`} />}
          >
            {s}
          </Button>
        ))}
      </div>
    </div>
  );
}
