import PropertyMapLoader from "@/components/properties/property-map-loader";

export const metadata = { title: "Map · niveshghar" };

export default function MapPage() {
  return (
    <div className="relative h-full min-h-0">
      <PropertyMapLoader />
    </div>
  );
}
