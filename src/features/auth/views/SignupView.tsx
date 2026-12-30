"use client";

import Link from "next/link";
import { useSignupController } from "../controllers/useSignupController";

const fields = [
  {
    name: "email",
    label: "이메일",
    type: "email",
    autoComplete: "email",
    hint: "name@example.com",
  },
  {
    name: "displayName",
    label: "표시명",
    type: "text",
    autoComplete: "nickname",
    hint: "2~20자",
  },
  {
    name: "password",
    label: "비밀번호",
    type: "password",
    autoComplete: "new-password",
    hint: "15~128자",
  },
  {
    name: "passwordConfirm",
    label: "비밀번호 확인",
    type: "password",
    autoComplete: "new-password",
    hint: "한 번 더 입력해 주세요",
  },
] as const;

export default function SignupView() {
  const {
    errors,
    message,
    joinedName,
    seconds,
    isPending,
    clearError,
    handleSubmit,
  } = useSignupController();

  return (
    <main className="mx-auto flex min-h-dvh max-x-md flex-col justify-center px-5 py-12">
      <Link
        href="/frames"
        className="mb-6 self-center text-xl font-bold tracking-tight"
      >
        Frame Market
      </Link>

      <section className="founded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        {joinedName !== null ? (
          <div role="status" className="text-center">
            <h1 className="text-2xl font-bold">가입이 완료됐어요!</h1>

            <p className="mt-3 break-words text-gray-600">
              {joinedName}님, 환영해요.
            </p>

            <Link
              href="/frames"
              className="mt-6 block rounded-xl bg-gray-900 py-3 font-medium text-white"
            >
              프레임 둘러보기
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold tracking-tight">회원가입</h1>

            <form
              method="post"
              noValidate
              onSubmit={handleSubmit}
              className="mt-6 space-y-5"
            >
              {fields.map(({ name, label, type, autoComplete, hint }) => {
                const error = errors[name]?.[0];

                return (
                  <div key={name}>
                    <label
                      htmlFor={name}
                      className="block text-sm font-semibold"
                    >
                      {label}

                      <span className="ml-1 font-normal text-gray-500">
                        {hint}
                      </span>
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
                        id={name + "-error"}
                        role="alert"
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
                className="w-full rounded-xl bg-gray-900 py-3 font-semibold text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending
                  ? "가입 처리 중..."
                  : seconds > 0
                    ? `${seconds}초 후 다시 시도`
                    : "회원가입"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
