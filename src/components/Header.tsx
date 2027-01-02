"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AuthStatus from "@/features/auth/views/AuthStatus";

export default function Header() {
  const path = usePathname();

  if (path === "/login" || path === "/signup") {
    return null;
  }

  return (
    <header className="border-b border-gray-200 bg-white">
      <nav
        aria-label="주요 메뉴"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4"
      >
        <Link href="/frames" className="text-xl font-bold tracking-tight">
          Frame Market
        </Link>

        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
          <Link
            href="/frames"
            aria-current={path === "/frames" ? "page" : undefined}
          >
            프레임 둘러보기
          </Link>

          <Link href="/" aria-current={path === "/" ? "page" : undefined}>
            사진 편집기
          </Link>

          <AuthStatus key={path} />
        </div>
      </nav>
    </header>
  );
}
