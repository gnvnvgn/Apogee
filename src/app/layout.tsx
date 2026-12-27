import { ExplainerProvider } from "@/components/explainer";
import { SiteHeader } from "@/components/site-header";
import { site } from "@/lib/site";
import type { Metadata } from "next";
import { Archivo, Literata } from "next/font/google";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
});
const literata = Literata({ subsets: ["latin"], variable: "--font-literata" });

export const metadata: Metadata = {
  title: { default: site.name, template: `%s | ${site.name}` },
  description: site.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} ${literata.variable}`}>
      <body>
        <ExplainerProvider>
          <SiteHeader />
          <div id="content" tabIndex={-1}>
            {children}
          </div>
        </ExplainerProvider>
      </body>
    </html>
  );
}
