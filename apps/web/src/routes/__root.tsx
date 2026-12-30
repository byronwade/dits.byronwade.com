import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ErrorBoundary } from "@/components/error-boundary";
import NotFound from "@/components/not-found";
import { ThemeProvider, themeScript } from "@/components/theme-provider";
import { alphaScript } from "@/components/alpha-banner";
import { ThemeHotkey } from "@/components/theme-toggle";
import { safeJsonLd } from "@/lib/safe-json-ld";
import { generateOrganizationSchema, generateSoftwareApplicationSchema, generateSoftwareSourceCodeSchema, generateWebSiteSchema } from "@/lib/seo";
import "@/styles/fonts.css";
import "@/styles/globals.css";
import "@/styles/marketing.css";

const schemas = [
  ["organization-schema", generateOrganizationSchema()],
  ["software-application-schema", generateSoftwareApplicationSchema({
    name: "Dits",
    description: "Open-source, local-first version control for cinema, virtual production, game assets, and large binary pipelines.",
    operatingSystem: ["macOS on Apple silicon", "Windows x64"],
  })],
  ["website-schema", generateWebSiteSchema({})],
  ["source-code-schema", generateSoftwareSourceCodeSchema({
    name: "Dits",
    description: "Open-source, local-first version control for large media and asset pipelines.",
    codeRepository: "https://github.com/byronwade/dits.byronwade.com",
    programmingLanguage: ["Rust", "TypeScript"],
    runtimePlatform: ["Command line", "Node.js"],
    license: "Apache-2.0 OR MIT",
  })],
] as const;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Dits - Cinematic Local-First Version Control for Media & Assets" },
      { name: "description", content: "Open-source, local-first version control for cinema, virtual production, game worlds, and large binary pipelines. Exact BLAKE3 + FastCDC history on your machine today; explainable media graphs next." },
      { name: "theme-color", media: "(prefers-color-scheme: light)", content: "#f7f7f2" },
      { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#0a0b08" },
    ],
    links: [
      { rel: "icon", href: "/dits-app-icon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/manifest.json" },
    ],
  }),
  component: () => <ErrorBoundary><Outlet /></ErrorBoundary>,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: themeScript + ";" + alphaScript }} />
        {schemas.map(([id, schema]) => <script key={id} id={id} type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />)}
      </head>
      <body className="antialiased min-h-screen bg-background">
        <ThemeProvider>
          <ThemeHotkey />
          {children}
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  );
}
