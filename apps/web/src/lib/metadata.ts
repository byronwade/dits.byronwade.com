import type { SEOConfig } from "./seo";

/** Framework-independent page metadata, also accepted by the schema helpers. */
export interface PageMetadata {
  title?: string | { default: string; template: string };
  description?: string;
  keywords?: string[];
  authors?: { name: string }[];
  creator?: string;
  publisher?: string;
  metadataBase?: URL;
  alternates?: { canonical: string };
  openGraph?: SEOConfig["openGraph"] & {
    title?: string;
    description?: string;
    url?: string;
    siteName?: string;
    locale?: string;
  };
  twitter?: SEOConfig["twitter"] & {
    title?: string;
    description?: string;
    images?: string[];
  };
  robots?: SEOConfig["robots"] & { googleBot?: Record<string, string | boolean | number> };
  icons?: { icon: { url: string; type: string; sizes?: string }[]; apple: { url: string; sizes: string; type: string }[] };
  manifest?: string;
}

const site = "https://dits.byronwade.com";
const absolute = (url: string) => new URL(url, site).href;

export function toHead(metadata: PageMetadata, pathname: string, options: { canonical?: boolean } = {}) {
  const title = typeof metadata.title === "string" ? metadata.title : metadata.title?.default;
  const fullTitle = title && (title.includes("|") ? title : `${title} | Dits`);
  const canonical = metadata.alternates?.canonical ?? absolute(pathname);
  const robots = metadata.robots;
  // Research and design archives must remain outside the search index.
  const noindex = robots?.index === false || /^\/ai(?:\/|$)|^\/docs\/(?:api|deployment)(?:\/|$)/.test(pathname);
  const description = metadata.description;
  const image = metadata.openGraph?.images?.[0];
  return {
    meta: [
      ...(fullTitle ? [{ title: fullTitle }] : []),
      ...(description ? [{ name: "description", content: description }] : []),
      ...(metadata.keywords ? [{ name: "keywords", content: metadata.keywords.join(", ") }] : []),
      { name: "author", content: "Byron Wade" },
      { name: "creator", content: "Byron Wade" },
      { name: "publisher", content: "Dits" },
      { name: "robots", content: `${noindex ? "noindex" : "index"}, ${robots?.follow === false ? "nofollow" : "follow"}` },
      { name: "googlebot", content: [noindex ? "noindex" : "index", robots?.follow === false ? "nofollow" : "follow", "max-video-preview:-1", "max-image-preview:large", "max-snippet:-1", ...(robots?.noarchive ? ["noarchive"] : []), ...(robots?.nosnippet ? ["nosnippet"] : []), ...(robots?.noimageindex ? ["noimageindex"] : [])].join(", ") },
      ...(fullTitle ? [{ property: "og:title", content: fullTitle }, { name: "twitter:title", content: fullTitle }] : []),
      ...(description ? [{ property: "og:description", content: description }, { name: "twitter:description", content: description }] : []),
      { property: "og:url", content: canonical },
      { property: "og:site_name", content: "Dits" },
      { property: "og:locale", content: "en_US" },
      { property: "og:type", content: metadata.openGraph?.type ?? "website" },
      { property: "og:image", content: absolute(image?.url ?? "/dits-social-preview.png") },
      { property: "og:image:width", content: String(image?.width ?? 1280) },
      { property: "og:image:height", content: String(image?.height ?? 640) },
      { property: "og:image:alt", content: image?.alt ?? `${title ?? "Dits"} - Dits` },
      { name: "twitter:card", content: metadata.twitter?.card ?? "summary_large_image" },
      { name: "twitter:image", content: absolute(image?.url ?? "/dits-social-preview.png") },
      ...(metadata.twitter?.site ? [{ name: "twitter:site", content: metadata.twitter.site }] : []),
      ...(metadata.twitter?.creator ? [{ name: "twitter:creator", content: metadata.twitter.creator }] : []),
      ...(metadata.openGraph?.publishedTime ? [{ property: "article:published_time", content: metadata.openGraph.publishedTime }] : []),
      ...(metadata.openGraph?.modifiedTime ? [{ property: "article:modified_time", content: metadata.openGraph.modifiedTime }] : []),
    ],
    links: options.canonical === false ? [] : [{ rel: "canonical", href: canonical }],
  };
}
