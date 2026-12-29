import type { Metadata } from "next";
import type { ReactNode } from "react";

import Providers from "./providers";

import "./globals.css";

export const metadata: Metadata = {
  title: "Frame Market",
  description: "마음에 드는 프레임으로 나만의 사진을 완성해보세요.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
