import PropertyExplorerLoader from "@/components/properties/property-map-loader";

export const metadata = { title: "Saved projects", robots: { index: false, follow: true } };

export default function SavedPage() {
  return (
    <div className="relative h-full min-h-0">
      <PropertyExplorerLoader mode="saved" />
    </div>
  );
}
