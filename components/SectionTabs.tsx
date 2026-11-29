import Link from "next/link";
import { Building2, Film } from "lucide-react";

export default function SectionTabs({ active, city, date }: { active: "movies" | "cinemas"; city: string; date: string }) {
  const tab = (key: "movies" | "cinemas", href: string, icon: React.ReactNode, label: string) => (
    <Link
      href={href}
      className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-[15px] font-semibold transition ${
        active === key ? "bg-ink-700 text-white shadow-inner" : "text-zinc-400 hover:text-white"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
  return (
    <nav className="inline-flex rounded-full border border-white/[0.06] bg-ink-900 p-1.5">
      {tab("movies", `/?city=${city}&date=${date}`, <Film size={17} />, "Movies")}
      {tab("cinemas", `/cinemas?city=${city}&date=${date}`, <Building2 size={17} />, "Cinemas")}
    </nav>
  );
}
