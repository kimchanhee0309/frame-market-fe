"use client";

import Link from "next/link";
import { useAuthController } from "../controllers/useAuthController";

export default function AuthStatus() {
  const auth = useAuthController();

  if (auth.isPending) {
    return <span role="status">확인 중...</span>;
  }

  if (auth.isError) {
    return (
      <button
        type="button"
        disabled={auth.isFetching}
        onClick={() => void auth.refetch()}
        className="text-red-700 underline"
      >
        {auth.isFetching ? "확인 중..." : "로그인 상태 재확인"}
      </button>
    );
  }

  return auth.data ? (
    <span className="max-w-40 truncate" title={auth.data.displayName}>
      {auth.data.displayName}님
    </span>
  ) : (
    <Link href="/login" className="font-semibold text-gray-900">
      로그인
    </Link>
  );
}
