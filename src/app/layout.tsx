import type { Metadata } from "next";
import { Fraunces, Source_Sans_3, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const sans = Source_Sans_3({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const siteUrl = "https://codewalk-iota.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Codewalk — Recursive Algorithm Visualizer",
    template: "%s · Codewalk",
  },
  description:
    "Free recursive algorithm laboratory. Step through call trees for subsets, fibonacci, binary search, and permutations — or paste your own JavaScript offline to debug missing base cases. No API key required.",
  keywords: [
    "recursion visualizer",
    "recursive algorithm",
    "call tree",
    "backtracking",
    "subsets power set",
    "fibonacci recursion",
    "binary search recursive",
    "permutations backtracking",
    "algorithm visualization",
    "learn recursion",
    "interview prep",
    "codewalk",
  ],
  authors: [{ name: "Nikita Aggarwal", url: "https://github.com/Nikita8654" }],
  creator: "Nikita Aggarwal",
  applicationName: "Codewalk",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Codewalk",
    title: "Codewalk — Watch recursion build a call tree",
    description:
      "Step through recursive algorithms live. Curated templates + offline JS paste to catch broken base cases. Free to try.",
    images: [
      {
        url: "/demo/brag.jpg",
        width: 1920,
        height: 1080,
        alt: "Codewalk recursive algorithm laboratory — subsets call tree",
      },
    ],
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Codewalk — Recursive Algorithm Visualizer",
    description:
      "Watch recursion unfold as a living call tree. Free, offline-friendly, no API key required.",
    images: ["/demo/brag.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  category: "education",
  verification: {
    google: "3nRn1QqAxNkoB4mhGqWH0n-TF6Lg0ZQib_C1zM5NEQA",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Codewalk",
    url: siteUrl,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    description:
      "Recursive algorithm laboratory: visualize call trees for subsets, fibonacci, binary search, and permutations, or paste JavaScript to debug recursion offline.",
    author: {
      "@type": "Person",
      name: "Nikita Aggarwal",
      url: "https://github.com/Nikita8654",
    },
  };

  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${mono.variable} h-full antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
