export type Property = {
  id: number;
  name: string;
  regNo: string;
  promoter: string | null;
  promoterType: string | null;
  projectType: string | null;
  description: string | null;
  address: string | null;
  pinCode: string | null;
  period: string | null;
  areaRange: [number | null, number | null];
  costRange: [number | null, number | null];
  lat: number;
  lng: number;
  badCoordinates: boolean;
  polygon: [number, number][];
  source: "gujrera";
};

export type PropertyDataset = {
  fetchedAt: string;
  queries: string[];
  projects: Property[];
};

export type Inventory = {
  total: number;
  booked: number;
  unbooked: number;
  /** ISO date (YYYY-MM-DD) of the promoter's latest quarterly filing, or null if unknown. */
  asOf: string | null;
  blocks: { name: string; booked: number; unbooked: number }[];
};

export type InventoryDataset = {
  fetchedAt: string;
  items: Record<string, Inventory>;
};
