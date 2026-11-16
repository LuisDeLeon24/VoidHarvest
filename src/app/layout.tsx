import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const siteUrl = "https://voidharvest.ldeleon.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "VoidHarvest — NASA-powered field decisions",
    template: "%s · VoidHarvest",
  },
  description:
    "VoidHarvest turns NASA Earth observations into plain-language farm decisions: which crop rotation, when to plant, and where to check the soil. NASA Space Apps Challenge. Demonstration data only.",
  openGraph: {
    title: "VoidHarvest — NASA-powered field decisions",
    description: "NASA Earth observations + ground checks, turned into plain answers for farmers.",
    url: siteUrl,
    siteName: "VoidHarvest",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "VoidHarvest — NASA-powered field decisions",
    description: "NASA Earth observations + ground checks, turned into plain answers for farmers.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexMono.variable} h-full antialiased`}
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



