import type { Metadata } from "next";
import { preload } from "react-dom";
import { OpenPanelComponent } from "@openpanel/nextjs";
import { GITHUB, NPM, PRODUCT_HUNT, SITE } from "@/lib/links";
import "./_landing/design.css";

// OpenPanel client id (public browser key) — kept out of source. Set
// NEXT_PUBLIC_OPENPANEL_CLIENT_ID in .env.local for dev and in your host for prod.
const OPENPANEL_CLIENT_ID = process.env.NEXT_PUBLIC_OPENPANEL_CLIENT_ID;

const description =
  "Persnally builds a model of you from your own AI history, on your machine, and every AI you use reads it.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Persnally: so every AI finally knows you",
  description,
  applicationName: "Persnally",
  authors: [{ name: "Persnally", url: SITE }],
  creator: "Persnally",
  publisher: "Persnally",
  category: "technology",
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: "Persnally: so every AI finally knows you",
    description,
    url: SITE,
    siteName: "Persnally",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Persnally: so every AI finally knows you",
    description,
  },
};

/* Three entities — who publishes it, what the site is, what the software is —
   in one @graph, each with an @id so the publisher references link them
   instead of leaving three unrelated blobs. No FAQPage: Google dropped FAQ
   rich results for non-health/gov sites, and the page has no visible Q&A for
   the markup to mirror. */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE}/#organization`,
      name: "Persnally",
      url: SITE,
      description,
      logo: {
        "@type": "ImageObject",
        url: `${SITE}/icons/android-chrome-512x512.png`,
        width: 512,
        height: 512,
      },
      sameAs: [GITHUB, NPM, PRODUCT_HUNT],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: "Persnally",
      url: SITE,
      description,
      inLanguage: "en-US",
      publisher: { "@id": `${SITE}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE}/#software`,
      name: "Persnally",
      applicationCategory: "DeveloperApplication",
      operatingSystem: "macOS, Linux, Windows",
      description,
      url: SITE,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      license: `${GITHUB}/blob/main/LICENSE`,
      publisher: { "@id": `${SITE}/#organization` },
    },
  ],
};

// The fold sets in Switzer 300 (headline) and 400 (text); fetch both before CSS discovers them.
const FOLD_FONTS = ["/fonts/switzer-300.woff2", "/fonts/switzer-400.woff2"];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  FOLD_FONTS.forEach((href) => preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" }));
  return (
    <html lang="en">
      <body>
        {/* `<` escaped per Next's JSON-LD guide: JSON.stringify does not do it,
            and no future value here should be able to close the script tag. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        {OPENPANEL_CLIENT_ID && (
          <OpenPanelComponent
            clientId={OPENPANEL_CLIENT_ID}
            trackScreenViews
            trackOutgoingLinks
            trackAttributes
          />
        )}
        {children}
      </body>
    </html>
  );
}
