"use client";

import { useFrameListController } from "../controllers/useFrameListController";
import FrameCard from "./FrameCard";

export default function FrameListView() {
  const {
    frames,
    page,
    isLoading,
    isFetching,
    errorMessage,
    canGoPrevious,
    canGoNext,
    goToPreviousPage,
    goToNextPage,
    retryFetch,
  } = useFrameListController();

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight">프레임 둘러보기</h1>

      <p className="mt-4 leading-7 text-gray-600">
        마음에 드는 프레임으로 나만의 네 컷을 완성해보세요.
      </p>

      <p role="status" className="mb-4 mt-6 min-h-6 text-sm text-gray-500">
        {isLoading
          ? "상품을 불러오는 중입니다."
          : isFetching
            ? "목록을 새로 불러오는 중입니다."
            : ""}
      </p>

      {errorMessage && (
        <section
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 p-5"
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

      {!isLoading && !errorMessage && frames.length === 0 && (
        <p className="rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center text-gray-500">
          {page === 1
            ? "아직 등록된 프레임이 없습니다."
            : "이 페이지에 표시할 프레임이 없습니다."}
        </p>
      )}

      {frames.length > 0 && (
        <ul
          aria-label="프레임 상품"
          aria-busy={isFetching}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {frames.map((frame) => (
            <li key={frame.id}>
              <FrameCard frame={frame} />
            </li>
          ))}
        </ul>
      )}

      <nav
        aria-label="상품 목록 페이지"
        className="mt-10 flex items-center justify-center gap-5"
      >
        <button
          type="button"
          onClick={goToPreviousPage}
          disabled={!canGoPrevious}
          className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
        >
          이전
        </button>

        <span className="text-sm tabular-nums text-gray-600">{page}페이지</span>

        <button
          type="button"
          onClick={goToNextPage}
          disabled={!canGoNext}
          className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
        >
          다음
        </button>
      </nav>
    </main>
  );
}
