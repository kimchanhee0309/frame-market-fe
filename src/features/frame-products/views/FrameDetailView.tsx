"use client";

import Image from "next/image";
import Link from "next/link";

import { useFrameDetailController } from "../controllers/useFrameDetailController";

import AuthStatus from "@/features/auth/views/AuthStatus";

interface FrameDetailViewProps {
  frameId: string;
}

const priceFormatter = new Intl.NumberFormat("ko-KR");

const layoutLabels = {
  VERTICAL_FOUR_CUT: "세로 네 컷",
} as const;

export default function FrameDetailView({ frameId }: FrameDetailViewProps) {
  const { frame, isLoading, isFetching, isNotFound, errorMessage, retryFetch } =
    useFrameDetailController(frameId);

  return (
    <div className="min-h-screen">
      <header className="border-b border-gray-200 bg-white">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-5">
          <Link href="/frames" className="text-xl font-bold tracking-tight">
            Frame Market
          </Link>

          <div className="flex items-center gap-4 text-sm text-gray-600">
            <Link href="/" className="hover:text-gray-900">
              사진 편집기
            </Link>

            <AuthStatus />
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <Link
          href="/frames"
          className="text-sm font-medium text-gray-600 hover:text-gray-900"
        >
          ← 목록으로
        </Link>

        <h1 className="mt-6 text-3xl font-bold tracking-tignt">프레임 상세</h1>

        {isLoading && (
          <p role="status" className="mt-8 text-gray-500">
            상품 정보를 불러오는 중입니다.
          </p>
        )}

        {isNotFound && (
          <section className="mt-8 rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center">
            <h2 className="text-xl font-semibold">
              프레임을 찾을 수 없습니다.
            </h2>

            <p className="mt-3 leading-7 text-gray-500">
              상품이 삭제되었거나 공개되지 않았을 수 있습니다.
            </p>

            <Link
              href="/frames"
              className="mt-6 inline-block rounded-xl bg-gray-900 px-5 py-3 text-sm font-medium text-white"
            >
              프레임 둘러보기
            </Link>
          </section>
        )}

        {errorMessage && (
          <section
            role="alert"
            className="mt-8 rounded-xl border border-red-200 bg-red-50 p-5"
          >
            <p className="text-sm leading-6 text-red-700">{errorMessage}</p>

            <button
              type="button"
              onClick={retryFetch}
              disabled={isFetching}
              className="mt-3 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              다시 시도
            </button>
          </section>
        )}

        {frame && (
          <article
            aria-busy={isFetching}
            className="mt-8 grid gap-8 lg:grid-cols-2"
          >
            <div
              className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-gray-200"
              style={{
                backgroundColor: frame.backgroundColor,
              }}
            >
              {frame.previewImageUrl ? (
                <Image
                  src={frame.previewImageUrl}
                  alt={`${frame.title} 미리보기`}
                  fill
                  unoptimized
                  sizes="(min-width: 1024px) 560px, 100vw"
                  className="object-contain"
                />
              ) : (
                <p className="rounded-lg bg-white/80 px-4 py-2 text-sm text-gray-500">
                  미리보기 이미지가 없습니다.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8">
              <p className="text-sm text-gray-500">
                제작자 · {frame.creator.displayName}
              </p>

              <h2 className="mt-3 break-words text-2xl font-bold">
                {frame.title}
              </h2>

              <p className="mt-6 text-2xl font-bold">
                {frame.price === 0
                  ? "무료"
                  : `${priceFormatter.format(frame.price)}원`}
              </p>

              <dl className="mt-6 border-t border-gray-100 pt-6">
                <div className="flex gap-6 text-sm">
                  <dt className="text-gray-500">구도</dt>
                  <dd className="font-medium">{layoutLabels[frame.layout]}</dd>
                </div>
              </dl>

              <section className="mt-8 border-t border-gray-100 pt-6">
                <h3 className="font-semibold">프레임 소개</h3>

                <p className="mt-3 whitespace-pre-wrap break-words leading-7 text-gray-600">
                  {frame.description}
                </p>
              </section>

              {isFetching && (
                <p role="status" className="mt-6 text-sm text-gray-500">
                  상품 정보를 새로 불러오는 중입니다.
                </p>
              )}
            </div>
          </article>
        )}
      </main>
    </div>
  );
}
