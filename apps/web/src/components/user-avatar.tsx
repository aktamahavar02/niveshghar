import { cn } from "@niveshghar/ui/lib/utils";

/** "suraj kushwaha 1" -> "SK": first letters of the first two words. */
function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
}

export default function UserAvatar({
  name,
  image,
  className,
}: {
  name: string;
  image?: string | null;
  className?: string;
}) {
  const box = cn("flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted text-xs font-medium", className);
  // eslint-disable-next-line @next/next/no-img-element
  if (image) return <img src={image} alt="" className={cn(box, "object-cover")} />;
  return (
    <span aria-hidden className={box}>
      {initials(name)}
    </span>
  );
}
