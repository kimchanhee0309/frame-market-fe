import { z } from "zod";

import {
  fetchMe,
  login,
  logout,
  signup,
} from "@/features/auth/models/auth.api";

import type { AuthUser } from "@/features/auth/models/auth.schema";

import { ApiError, requestJson } from "@/lib/api-client";

jest.mock("@/lib/api-client", () => ({
  ...jest.requireActual<typeof import("@/lib/api-client")>("@/lib/api-client"),
  requestJson: jest.fn(),
}));

const requestMock = jest.mocked(requestJson);

const user: AuthUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "chanhee@example.com",
  displayName: "김찬희",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const signupInput = {
  email: "  ChanHee@Example.COM  ",
  displayName: "  김찬희  ",
  password: "a".repeat(15),
};

const loginInput = {
  email: signupInput.email,
  password: "  Cafe\u0301  ",
};

beforeEach(() => {
  requestMock.mockReset();

  requestMock.mockRejectedValue(new Error("예상하지 않은 API 요청"));
});

describe("signup", () => {
  test("정규화한 가입 정보를 POST로 보내고 사용자만 반환한다", async () => {
    requestMock.mockResolvedValueOnce({ user });

    await expect(signup(signupInput)).resolves.toEqual(user);

    expect(requestMock).toHaveBeenCalledTimes(1);

    expect(requestMock).toHaveBeenCalledWith("/api/auth/signup", {
      method: "POST",
      credentials: "include",
      body: {
        email: user.email,
        displayName: user.displayName,
        password: signupInput.password,
      },
    });
  });

  test("비밀번호가 14자면 요청 전에 거부한다", async () => {
    const input = {
      ...signupInput,
      password: "a".repeat(14),
    };

    await expect(signup(input)).rejects.toBeInstanceOf(z.ZodError);

    expect(requestMock).not.toHaveBeenCalled();
  });

  test("폼 전용 passwordConfirm이 섞이면 요청하지 않는다", async () => {
    const form = {
      ...signupInput,
      passwordConfirm: signupInput.password,
    };

    await expect(signup(form)).rejects.toBeInstanceOf(z.ZodError);

    expect(requestMock).not.toHaveBeenCalled();
  });

  test("이메일 중복 오류를 그대로 전달한다", async () => {
    const error = new ApiError(409, "이메일 중복", "EMAIL_ALREADY_EXISTS");

    requestMock.mockRejectedValueOnce(error);

    await expect(signup(signupInput)).rejects.toBe(error);
  });
});

describe("login", () => {
  test("이메일과 비밀번호를 정규화하고 비밀번호 공백은 유지한다", async () => {
    requestMock.mockResolvedValueOnce({ user });

    await expect(login(loginInput)).resolves.toEqual(user);

    expect(requestMock).toHaveBeenCalledTimes(1);

    expect(requestMock).toHaveBeenCalledWith("/api/auth/login", {
      method: "POST",
      credentials: "include",
      body: {
        email: user.email,
        password: "  Café  ",
      },
    });
  });

  test("비밀번호가 비어 있으면 요청하지 않는다", async () => {
    const input = {
      ...loginInput,
      password: "",
    };

    await expect(login(input)).rejects.toBeInstanceOf(z.ZodError);

    expect(requestMock).not.toHaveBeenCalled();
  });

  test("로그인 실패 401을 호출자에게 전달한다", async () => {
    const error = new ApiError(401, "로그인 실패", "INVALID_CREDENTIALS");

    requestMock.mockRejectedValueOnce(error);

    await expect(login(loginInput)).rejects.toBe(error);
  });

  test("요청 제한 오류와 재시도 대기 시간을 유지한다", async () => {
    const error = new ApiError(429, "요청 제한", "AUTH_RATE_LIMITED", 30);

    requestMock.mockRejectedValueOnce(error);

    const request = login(loginInput);

    await expect(request).rejects.toBeInstanceOf(ApiError);

    await expect(request).rejects.toMatchObject({
      status: 429,
      code: "AUTH_RATE_LIMITED",
      retryAfterSeconds: 30,
    });
  });
});

describe("fetchMe", () => {
  test("세션 쿠키 옵션과 취소 신호를 전달하고 사용자를 반환한다", async () => {
    const { signal } = new AbortController();

    requestMock.mockResolvedValueOnce({ user });

    await expect(fetchMe(signal)).resolves.toEqual(user);

    expect(requestMock).toHaveBeenCalledTimes(1);

    expect(requestMock).toHaveBeenCalledWith("/api/auth/me", {
      credentials: "include",
      signal,
    });

    expect(requestMock.mock.calls[0][1]?.signal).toBe(signal);
  });

  test("401 UNAUTHENTICATED인 ApiError는 null로 변환한다", async () => {
    const error = new ApiError(401, "인증 필요", "UNAUTHENTICATED");

    requestMock.mockRejectedValueOnce(error);

    await expect(fetchMe()).resolves.toBeNull();
  });

  test.each([
    {
      label: "오류 코드가 다른 401",
      error: new ApiError(401, "로그인 실패", "INVALID_CREDENTIALS"),
    },
    {
      label: "코드는 같지만 상태가 403인 오류",
      error: new ApiError(403, "접근 거부", "UNAUTHENTICATED"),
    },
    {
      label: "필드만 같은 일반 객체",
      error: {
        status: 401,
        code: "UNAUTHENTICATED",
      },
    },
    {
      label: "네트워크 오류",
      error: new TypeError("Failed to fetch"),
    },
    {
      label: "요청 취소",
      error: new DOMException("요청 취소", "AbortError"),
    },
  ])("$label 상황에서는 원래 오류를 전달한다", async ({ error }) => {
    requestMock.mockRejectedValueOnce(error);

    await expect(fetchMe()).rejects.toBe(error);
  });
});

describe("인증 응답 검증", () => {
  test.each([
    {
      name: "signup",
      run: () => signup(signupInput),
    },
    {
      name: "login",
      run: () => login(loginInput),
    },
    {
      name: "fetchMe",
      run: () => fetchMe(),
    },
  ])("$name은 사용자 ID가 잘못된 응답을 거부한다", async ({ run }) => {
    requestMock.mockResolvedValueOnce({
      user: {
        ...user,
        id: "invalid-id",
      },
    });

    await expect(run()).rejects.toBeInstanceOf(z.ZodError);

    expect(requestMock).toHaveBeenCalledTimes(1);
  });
});

describe("logout", () => {
  test("본문 없이 로그아웃을 요청하고 undefined를 반환한다", async () => {
    requestMock.mockResolvedValueOnce(undefined);

    await expect(logout()).resolves.toBeUndefined();

    expect(requestMock).toHaveBeenCalledTimes(1);

    expect(requestMock).toHaveBeenCalledWith("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
  });

  test("요청이 실패하면 로그아웃 성공으로 처리하지 않는다", async () => {
    const error = new TypeError("Failed to fetch");

    requestMock.mockRejectedValueOnce(error);

    await expect(logout()).rejects.toBe(error);
  });
});
