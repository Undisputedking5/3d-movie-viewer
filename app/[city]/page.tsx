import { notFound, redirect } from "next/navigation";
import { isCity } from "@/lib/cities";

export default async function CityPage({ params }: PageProps<"/[city]">) {
  const { city } = await params;
  if (!isCity(city)) notFound();
  redirect(`/?city=${city}`);
}
