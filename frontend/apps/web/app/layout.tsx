import type { Metadata } from "next";
import { Geist_Mono, Jost, Montserrat } from "next/font/google";
import Script from "next/script";
import { Providers } from "@/components/providers";
import { authReturnRecoveryScript } from "@/lib/auth-navigation";
import { sessionHintScript } from "@/lib/session-hint";
import "./globals.css";

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin", "latin-ext"],
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Klub Alumnów WI AGH",
  description: "Platforma Klubu Alumnów Wydziału Informatyki AGH",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pl"
      suppressHydrationWarning
      className={`${jost.variable} ${montserrat.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* A plain inline script, not next/script: beforeInteractive only queues it for Next's runtime, so a
            dark page was painted light first (e.g. back from Keycloak). This one runs before the first paint. */}
        <script
          id="theme-init"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var stored=localStorage.getItem("theme");var system=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var theme=stored==="dark"||stored==="light"?stored:system;var root=document.documentElement;root.classList.toggle("dark",theme==="dark");root.style.colorScheme=theme;}catch(e){}})();`,
          }}
        />
        <script id="session-hint" dangerouslySetInnerHTML={{ __html: sessionHintScript }} />
        <Script
          id="auth-return-recovery"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: authReturnRecoveryScript }}
        />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
