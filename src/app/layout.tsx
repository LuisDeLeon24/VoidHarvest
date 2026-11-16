import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VoidHarvest",
  description: "VoidHarvest — NASA Space Apps Challenge",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <nav className="flex items-center gap-6 border-b border-black/10 px-6 py-3 text-sm dark:border-white/10">
          <Link href="/" className="font-semibold">
            VoidHarvest
          </Link>
          <Link
            href="/datos"
            className="text-zinc-600 transition-colors hover:text-foreground dark:text-zinc-400"
          >
            Datos
          </Link>
          <Link
            href="/simulacion"
            className="text-zinc-600 transition-colors hover:text-foreground dark:text-zinc-400"
          >
            Simulación
          </Link>
          <Link
            href="/informes"
            className="text-zinc-600 transition-colors hover:text-foreground dark:text-zinc-400"
          >
            Informe
          </Link>
          <Link
            href="/campo"
            className="text-zinc-600 transition-colors hover:text-foreground dark:text-zinc-400"
          >
            Mediciones de campo
          </Link>
          <Link
            href="/validacion-global"
            className="text-zinc-600 transition-colors hover:text-foreground dark:text-zinc-400"
          >
            Validación global
          </Link>
        </nav>
        {children}
      </body>
    </html>
  );
}



