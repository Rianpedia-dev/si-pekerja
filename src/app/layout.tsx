import type { Metadata } from "next";
import { Inter, Source_Serif_4, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { NetworkStatusBanner } from "@/components/layout/network-status-banner";
import { SiteBackground } from "@/components/layout/site-background";
import { APP_FAVICON_SRC, APP_TITLE } from "@/lib/brand";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sourceSerif4 = Source_Serif_4({
  variable: "--font-source-serif-4",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: APP_TITLE,
  description:
    "Web app pencatatan pekerjaan, monitoring bobot progres, notifikasi masa pelaksanaan, dan pelaporan Excel/PDF.",
  icons: {
    icon: [{ url: APP_FAVICON_SRC, type: "image/png" }],
    shortcut: APP_FAVICON_SRC,
    apple: APP_FAVICON_SRC,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${inter.variable} ${sourceSerif4.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-transparent font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <TooltipProvider delay={150}>
            <SiteBackground />
            <div className="relative z-10 flex min-h-svh flex-1 flex-col">
              <NetworkStatusBanner />
              {children}
              <Toaster richColors position="top-right" />
            </div>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
