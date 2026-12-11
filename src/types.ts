export type Place = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  category?: string;
  source?: string;
  openingHours?: string;
};
export type Activity = {
  id: string;
  place: Place;
  day: number;
  period: string;
  note: string;
  locked: boolean;
};
export type Route = {
  coordinates: number[][];
  distance: number;
  duration: number;
  provider: string;
  checkedAt: string;
  mode: string;
};
export type Expense = {
  id: string;
  label: string;
  amount: number;
  category: string;
  source: "manual" | "estimate";
  currency: string;
};
export type Trip = {
  id: string;
  name: string;
  destination: string;
  start: string;
  days: number;
  travellers: number;
  budget: number;
  currency: string;
  activities: Activity[];
  places: Place[];
  route: Route | null;
  expenses: Expense[];
  checklist: string[];
  checked: string[];
  journal: string;
  updatedAt: string;
};
export type Capabilities = {
  ai: boolean;
  routing: boolean;
  cloud: boolean;
  places: boolean;
};
