import { brand } from "@/config/brand";
import "./style.css";
export const metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN || "http://127.0.0.1:4317"),
  title: brand.seo.ko + " · " + brand.slogan.ko,
  description: brand.description.ko,
  icons: { icon: brand.logo },
  openGraph: {
    title: brand.name.ko,
    description: brand.openGraph.ko,
    images: [brand.socialImage],
  },
  appleWebApp: { capable: true, title: brand.pwa.ko },
};
export const viewport = {
  themeColor: brand.colors.purple,
  width: "device-width",
  initialScale: 1,
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body
        style={
          {
            "--accent": brand.colors.purple,
            "--mint": brand.colors.mint,
            "--ink": brand.colors.ink,
            "--paper": brand.colors.paper,
          } as React.CSSProperties
        }
      >
        {children}
      </body>
    </html>
  );
}
