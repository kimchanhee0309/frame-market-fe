import type { Metadata } from "next";

import type { ReactNode } from "react";

import Header from "@/components/Header";

import Providers from "./providers";

import "./globals.css";

export const metadata: Metadata = {
  title: "Frame Market",
  description: "마음에 드는 프레임으로 나만의 사진을 완성해보세요.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-dvh">
        <Providers>
          <Header />

          {children}
        </Providers>
      </body>
    </html>
  );
}
