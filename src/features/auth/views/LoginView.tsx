"use client";

import Link from "next/link";
import { useLoginController } from "../controllers/useLoginController";

const fields = [
  {
    name: "email",
    label: "이메일",
    type: "email",
    autoComplete: "username",
  },
  {
    name: "password",
    label: "비밀번호",
    type: "password",
    autoComplete: "current-password",
  },
] as const;

export default function LoginView() {
  const {
    auth,
    errors,
    message,
    seconds,
    isPending,
    clearError,
    handleSubmit,
  } = useLoginController();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
      <Link
        href="/frames"
        className="mb-6 self-center text-xl font-bold tracking-tight"
      >
        Frame Market
      </Link>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">로그인</h1>

        {auth.isError ? (
          <div role="alert">
            <p>로그인 상태를 확인하지 못했어요.</p>

            <button
              type="button"
              disabled={auth.isFetching}
              onClick={() => void auth.refetch()}
              className="mt-3 text-sm font-semibold underline"
            >
              {auth.isFetching ? "확인 중..." : "다시 시도"}
            </button>
          </div>
        ) : auth.isPending || auth.data ? (
          <p role="status">로그인 상태를 확인하고 있어요.</p>
        ) : (
          <form
            method="post"
            noValidate
            onSubmit={handleSubmit}
            className="space-y-5"
          >
            {fields.map(({ name, label, type, autoComplete }) => {
              const error = errors[name]?.[0];

              return (
                <div key={name}>
                  <label htmlFor={name} className="block text-sm font-semibold">
                    {label}
                  </label>

                  <input
                    id={name}
                    name={name}
                    type={type}
                    autoComplete={autoComplete}
                    required
                    readOnly={isPending}
                    onChange={() => clearError(name)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? name + "-error" : undefined}
                    className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500 aria-invalid:border-red-500"
                  />

                  {error && (
                    <p
                      role="alert"
                      id={name + "-error"}
                      className="mt-1 text-sm text-red-700"
                    >
                      {error}
                    </p>
                  )}
                </div>
              );
            })}

            {message && (
              <p role="alert" className="text-sm text-red-700">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={isPending || seconds > 0}
              className="w-full rounded-xl bg-gray-900 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending
                ? "로그인 중..."
                : seconds > 0
                  ? `${seconds}초 후 다시 시도`
                  : "로그인"}
            </button>

            <p className="text-center text-sm text-gray-600">
              처음 오셨나요?{" "}
              <Link
                href="/signup"
                className="font-semibold text-gray-900 underline"
              >
                회원가입
              </Link>
            </p>
          </form>
        )}
      </section>
    </main>
  );
}
