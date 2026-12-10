import type { Metadata } from "next";
import { Open_Sans, Prompt, Noto_Sans_Thai } from "next/font/google";
import { AnalyticsTags } from "@/components/AnalyticsTags";
import { CurrencyProvider } from "@/components/CurrencyContext";
import { IdleSubscribeModal } from "@/components/IdleSubscribeModal";
import { resolveServerCurrencyState } from "@/lib/currency-server";
import "./globals.css";

const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "600", "700", "800"],
  variable: "--font-open-sans",
  display: "swap",
});

const prompt = Prompt({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-prompt",
  display: "swap",
});

const notoThai = Noto_Sans_Thai({
  subsets: ["thai"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-noto-thai",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "FareTarget — ค้นหาตั๋วเครื่องบินหลายเมือง & สแกนวันถูกที่สุด",
    template: "%s | FareTarget",
  },
  description:
    "เปรียบเทียบราคาตั๋วเครื่องบินหลายเมืองพร้อมกัน สแกนวันเดินทางใกล้เคียง ±3 วัน เทียบจองรวมไป-กลับ vs แยกขา พร้อมแชร์ดีลเข้า LINE ในคลิกเดียว",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "FareTarget — Multi-City Flight Radar & Deal Comparator",
    description:
      "สแกนเปรียบเทียบราคาตั๋วหลายสนามบินและหลายวันพร้อมกัน ค้นพบดีลตั๋วเครื่องบินที่คุ้มที่สุด",
    type: "website",
    locale: "th_TH",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const adsenseId = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || "").trim();
  const gtmId = (process.env.NEXT_PUBLIC_GTM_ID || "").trim();
  const gaId = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "").trim();
  const resolvedCurr = await resolveServerCurrencyState({ routeLocale: "th" });

  return (
    <html
      lang="th"
      className={`${openSans.variable} ${prompt.variable} ${notoThai.variable}`}
    >
      <head>
        {adsenseId ? (
          <>
            <meta name="google-adsense-account" content={adsenseId} />
            <script
              async
              src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseId)}`}
              crossOrigin="anonymous"
            />
          </>
        ) : null}
      </head>
      <body>
        <AnalyticsTags gtmId={gtmId} gaId={gaId} />
        <CurrencyProvider
          initialCurrency={resolvedCurr.currency}
          hasServerCookie={resolvedCurr.hasCookie}
          initialCountryCode={resolvedCurr.countryCode}
        >
          {children}
          <IdleSubscribeModal />
        </CurrencyProvider>
      </body>
    </html>
  );
}
