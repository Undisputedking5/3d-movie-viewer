import type { CitySlug } from "./types";

export const CITIES: { slug: CitySlug; name: string }[] = [
  { slug: "nairobi", name: "Nairobi" },
  { slug: "mombasa", name: "Mombasa" },
  { slug: "kisumu", name: "Kisumu" },
  { slug: "eldoret", name: "Eldoret" },
];

export const cityName = (slug: string) => CITIES.find((c) => c.slug === slug)?.name ?? slug;
export const isCity = (slug: string): slug is CitySlug => CITIES.some((c) => c.slug === slug);

/** Today's date in Nairobi as YYYY-MM-DD. */
export function todayInNairobi(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(now);
}

export const formatKes = (n: number) => `KES ${n.toLocaleString("en-KE")}`;
