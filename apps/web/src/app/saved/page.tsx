import PropertyExplorerLoader from "@/components/properties/property-map-loader";

export const metadata = { title: "Saved · niveshghar" };

export default function SavedPage() {
  return (
    <div className="relative h-full min-h-0">
      <PropertyExplorerLoader mode="saved" />
    </div>
  );
}
