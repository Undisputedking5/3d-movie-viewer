import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import Providers from "@/components/Providers";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Viti254 — See your seat before you book",
  description:
    "Preview Kenyan cinema auditoriums in 2D and 3D, find the best seats for your group and jump to the cinema's official booking page.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="cinema-bg min-h-full flex flex-col">
        <Providers>
          <Header />
          <main className="flex-1 flex flex-col">{children}</main>
          <footer className="mt-16 border-t border-white/5">
            <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-8 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-semibold text-zinc-300">
                Viti<span className="text-cyan-400">254</span>
              </span>
              <span className="max-w-3xl leading-relaxed sm:text-right">
                An independent seat-preview tool, not affiliated with any cinema. Showtimes are copied from the cinemas&apos;
                public listings. Century Cinemax halls follow Century's own seat plans; other halls are approximations. Taken seats are simulated. Book on each cinema&apos;s own
                website.
              </span>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
