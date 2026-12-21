import "./globals.css";
import { IBM_Plex_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import { STORAGE_KEY } from "@/lib/utils";

// The same typeface as the main app.
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex", display: "swap" });

// Runs before the first paint, so a dark screen never flashes white.
const earlyTheme = `try{if(JSON.parse(localStorage.getItem("${STORAGE_KEY}")).theme==="dark")document.documentElement.classList.add("dark")}catch{}`;

export const metadata = {
  description: "QuasarAISEO Visibility — klantportaal voor AI-zichtbaarheid (GEO), Google-index en technische SEO.",
  applicationName: "QuasarAISEO Visibility",
  // Home-screen app on iPhone / iPad (the manifest in app/manifest.js covers Android, Chrome and Edge).
  appleWebApp: { capable: true, title: "QuasarAISEO", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#D11F76" };

export default function RootLayout({ children }) {
  return (
    <html lang="nl" className={plex.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: earlyTheme }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
