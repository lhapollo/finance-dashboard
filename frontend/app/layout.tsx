import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import localFont from "next/font/local";

import { Toaster } from "sonner";

import { AppSidebar } from "@/components/app-sidebar";
import { CategoriesProvider } from "@/lib/use-categories";
import { CategoryColorsProvider } from "@/lib/use-category-colors";
import "./globals.css";

// Inter from its author (rsms.me/inter), not Google Fonts: Google's copy drops the
// optional letter shapes, including the "disambiguation" set globals.css turns on.
const inter = localFont({
  src: "./fonts/InterVariable.woff2",
  variable: "--font-inter",
  weight: "100 900",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FinDash",
  description: "Where my money goes",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // translate="no": browsers shouldn't "translate" merchant names (Chrome turned
    // "Presto Fare" into "Hurry up", reading it as Italian).
    <html lang="en" translate="no" className={`${inter.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col md:flex-row">
        <AppSidebar />
        <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">
          <CategoriesProvider>
            <CategoryColorsProvider>{children}</CategoryColorsProvider>
          </CategoriesProvider>
        </main>
        <Toaster position="bottom-right" theme="system" duration={3000} />
      </body>
    </html>
  );
}
