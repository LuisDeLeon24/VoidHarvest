import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { ToolNav } from "@/components/tool-nav";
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
        <ToolNav />
        {children}
      </body>
    </html>
  );
}



