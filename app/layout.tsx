import type { Metadata, Viewport } from "next";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { APP_DESCRIPTION, APP_NAME, GITHUB_URL, MODEL_LICENSE, MODEL_LABEL } from "@/lib/constants";

export const metadata: Metadata = {
  title: {
    default: "Screenshot to Code — UI screenshot to React + Tailwind, in your browser",
    template: "%s · Screenshot to Code",
  },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  authors: [{ name: "CerisonAutomation", url: "https://github.com/CerisonAutomation" }],
  keywords: [
    "screenshot to code",
    "UI to code",
    "image to HTML",
    "Tailwind CSS",
    "React",
    "Transformers.js",
    "WebGPU",
    "browser AI",
    "open source",
  ],
  creator: "CerisonAutomation",
  metadataBase: new URL("https://github.com/CerisonAutomation/screenshot-to-code"),
  openGraph: {
    type: "website",
    title: "Screenshot to Code — A screenshot in. Working UI out.",
    description:
      "Turn a UI screenshot into React + Tailwind and HTML + Tailwind. The model runs inside your browser. No API key, no upload.",
    siteName: APP_NAME,
  },
  twitter: {
    card: "summary_large_image",
    title: "Screenshot to Code — A screenshot in. Working UI out.",
    description:
      "Turn a UI screenshot into React + Tailwind and HTML + Tailwind, fully in your browser.",
  },
  alternates: { canonical: "/" },
  other: {
    "application-license": "MIT",
    "default-model": `${MODEL_LABEL} (${MODEL_LICENSE})`,
    "source-repository": GITHUB_URL,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f0e6",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
