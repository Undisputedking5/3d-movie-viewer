import type { Metadata } from "next";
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
          <footer className="border-t border-white/5 px-4 py-6 text-center text-xs text-slate-500">
            Viti254 is an independent seat-preview tool. Layouts and showtimes are sample data; seats are booked
            on each cinema&apos;s own website.
          </footer>
        </Providers>
      </body>
    </html>
  );
}
