"use client";

import Link from "next/link";

import { useAuthController } from "../controllers/useAuthController";

import { useLogoutController } from "../controllers/useLogoutController";

export default function AuthStatus() {
  const auth = useAuthController();

  const { handleLogout, isLoggingOut, isError } = useLogoutController();

  if (auth.isPending) {
    return <span role="status">확인 중…</span>;
  }

  if (auth.isError) {
    return (
      <button
        type="button"
        disabled={auth.isFetching}
        onClick={() => void auth.refetch()}
        className="text-red-700 underline"
      >
        {auth.isFetching ? "확인 중…" : "로그인 상태 재확인"}
      </button>
    );
  }

  if (!auth.data) {
    return (
      <div className="flex items-center gap-3">
        <Link href="/login">로그인</Link>

        <Link
          href="/signup"
          className="rounded-lg bg-gray-900 px-3 py-2 text-white"
        >
          회원가입
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="max-w-36 truncate" title={auth.data.displayName}>
        {auth.data.displayName}님
      </span>

      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        className="rounded-lg border border-gray-300 px-3 py-2 hover:bg-gray-50 disabled:opacity-50"
      >
        {isLoggingOut ? "로그아웃 중…" : "로그아웃"}
      </button>

      {isError && (
        <span role="alert" className="text-sm text-red-700">
          로그아웃하지 못했어요. 다시 시도해 주세요.
        </span>
      )}
    </div>
  );
}
