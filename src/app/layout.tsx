import type { Metadata } from "next";
import fs from "fs";
import path from "path";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import DynamicFooter from "../components/DynamicFooter";
import SiteNavbar from "../components/SiteNavbar";
import { LIGHT_MODE_ENABLED } from "../lib/toggleTheme";
import type { Track } from "../components/MusicPlayer";
import LoadingScreen from "../components/LoadingScreen";
import ServiceWorker from "../components/ServiceWorker";
// import ChatBot from "../components/ChatBot";
// import ClickFireworks from "../components/ClickFireworks";
import RightClickNotice from "../components/RightClickNotice";
import GreetingToast from "../components/GreetingToast";
import CursorFollower from "../components/CursorFollower";
import { UMAMI_WEBSITE_ID } from "../lib/umami";
import { SITE_URL } from "../lib/site";
// import RotatingBackground from "../components/RotatingBackground";
// import ParticlesBackground from "../components/ParticlesBackground";
// import BgGif from "../components/BgGif";
// import ParticlesBackground from "../components/ParticlesBackground";
 // import Petfolio from "../components/Petfolio";
 // import SpiderWeb from "../components/SpiderWeb";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRIPTION = "Mohabbat is a software engineer who loves Rust. Projects, open source work, contest results and GitHub activity.";

export const metadata: Metadata = {
  // Makes the preview image and other relative links absolute
  metadataBase: new URL(SITE_URL),
  title: "Mohabbat",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Mohabbat",
    title: "Mohabbat · Software Engineer",
    description: DESCRIPTION,
    url: "/",
    images: [{ url: "/images/profile/prof.jpg", width: 640, height: 640, alt: "Mohabbat" }],
  },
  twitter: { card: "summary", creator: "@mohabbat__vlx", images: ["/images/profile/prof.jpg"] },
};

// Read at build time so any image dropped into public/images/backgrounds
// is automatically in the rotation on the next build — no code change.
// const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

// function getBackgroundImages(): string[] {
//   const dir = path.join(process.cwd(), "public", "images", "backgrounds");
//   return [];
// }

// Audio dropped into public/music shows up in the notch player on the next build — no code change.
// "Artist - Title.mp3" gives artist + title; a leading "01 - " only sets the order.
const AUDIO_EXTENSIONS = new Set([".mp3", ".m4a", ".aac", ".ogg", ".opus", ".wav", ".flac"]);

function getTracks(): Track[] {
  try {
    return fs
      .readdirSync(path.join(process.cwd(), "public", "music"))
      .filter((f) => AUDIO_EXTENSIONS.has(path.extname(f).toLowerCase()))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((file) => {
        const name = path.basename(file, path.extname(file)).replace(/^\d+\s*[-._)]\s*/, "");
        const [first, ...rest] = name.split(/\s+-\s+/);
        const [artist, title] = rest.length ? [first, rest.join(" - ")] : [undefined, first];
        return { src: `/music/${encodeURIComponent(file)}`, title: title.replace(/_/g, " ").trim(), artist: artist?.trim() };
      });
  } catch {
    return [];
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={LIGHT_MODE_ENABLED ? "[color-scheme:light_dark]" : "[color-scheme:dark]"} suppressHydrationWarning>
      <head>
        {/* The loading screen is for the first visit: on a reload or a later page in this tab it never paints */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem('seen'))document.documentElement.classList.add('seen');else sessionStorage.setItem('seen','1')}catch(e){}`,
          }}
        />
        {/* Apply the saved theme before first paint (saved choice, else the device's colour scheme) so there is no flash */}
        {LIGHT_MODE_ENABLED && (
          <script
            dangerouslySetInnerHTML={{
              __html: `try{var t=null;try{t=localStorage.getItem('theme')}catch(e){}var m=window.matchMedia('(prefers-color-scheme: light)');var d=document.documentElement;d.classList.toggle('light',t?t==='light':m.matches);m.addEventListener('change',function(e){var s=null;try{s=localStorage.getItem('theme')}catch(x){}if(!s)d.classList.toggle('light',e.matches)})}catch(e){}`,
            }}
          />
        )}
      </head>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <LoadingScreen />
        <ServiceWorker />
        {/* <ClickFireworks /> */}
        <RightClickNotice />
        <GreetingToast />
        <CursorFollower />
        <Script
          src="https://cloud.umami.is/script.js"
          data-website-id={UMAMI_WEBSITE_ID}
          strategy="afterInteractive"
        />
        {/* <Petfolio /> */}
        {/* <BgGif src="/bg_animaton/ani.gif" /> */}
        {/* <ParticlesBackground /> */}
        {/* <div className="fixed inset-0 z-0">
          <SpiderWeb opacity={30} thickness={15} />
        </div> */}
        <SiteNavbar tracks={getTracks()} />
        <div className="relative z-10 min-h-screen">
          <div className="theme-flip min-h-screen pt-0 pb-0 flex items-center justify-center">
            {children}
          </div>
          <DynamicFooter />
        </div>
        {/* <ChatBot /> */}
      </body>
    </html>
  );
}
