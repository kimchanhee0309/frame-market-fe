import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from "@testing-library/react";

import type { PropsWithChildren } from "react";

import { useLoginController } from "@/features/auth/controllers/useLoginController";

import { fetchMe, login } from "@/features/auth/models/auth.api";

import { authQueryKey, userQueryKey } from "@/features/auth/models/auth.cache";

import type { AuthUser, LoginInput } from "@/features/auth/models/auth.schema";

import { ApiError } from "@/lib/api-client";

const mockRouter = {
  replace: jest.fn(),
};

jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

jest.mock("@/features/auth/models/auth.api", () => ({
  fetchMe: jest.fn(),
  login: jest.fn(),
}));

const meMock = jest.mocked(fetchMe);

const loginMock = jest.mocked(login);

const user: AuthUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "chanhee@example.com",
  displayName: "김찬희",
  createdAt: "2026-01-01T00:00:00.000Z",
};

let client: QueryClient;

beforeEach(() => {
  mockRouter.replace.mockClear();

  meMock.mockReset().mockResolvedValue(null);

  loginMock
    .mockReset()
    .mockRejectedValue(new Error("예상하지 않은 로그인 요청"));

  client = new QueryClient({
    defaultOptions: {
      queries: {
        gcTime: Infinity,
        retry: false,
      },
      mutations: {
        retry: 1,
        retryDelay: 0,
      },
    },
  });
});

afterEach(() => {
  cleanup();

  client.clear();

  jest.useRealTimers();
});

function Wrapper({ children }: PropsWithChildren) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function setup() {
  const { result } = renderHook(useLoginController, {
    wrapper: Wrapper,
  });

  let submitted: Promise<void>;

  const { getByRole, getByLabelText } = render(
    <form
      aria-label="로그인"
      noValidate
      onSubmit={(event) => {
        submitted = result.current.handleSubmit(event);
      }}
    >
      <input
        name="email"
        type="email"
        aria-label="email"
        onChange={() => result.current.clearError("email")}
      />

      <input
        name="password"
        type="password"
        aria-label="password"
        onChange={() => result.current.clearError("password")}
      />
    </form>,
  );

  const form = getByRole("form");

  const input = (name: keyof LoginInput) => getByLabelText(name);

  const send = () => fireEvent.submit(form);

  function change(name: keyof LoginInput, value: string) {
    fireEvent.change(input(name), {
      target: { value },
    });
  }

  async function submit() {
    await act(async () => {
      send();

      await submitted;
    });
  }

  change("email", "ChanHee@Example.COM");

  change("password", "  Cafe\u0301  ");

  return {
    result,
    form,
    input,
    change,
    send,
    submit,
  };
}

async function setupGuest() {
  const ui = setup();

  await waitFor(() => {
    expect(ui.result.current.auth.data).toBeNull();
  });

  return ui;
}

describe("useLoginController", () => {
  test("최초 인증 조회 중에는 로그인 요청을 보내지 않는다", async () => {
    const pending = Promise.withResolvers<AuthUser | null>();

    meMock.mockReturnValueOnce(pending.promise);

    const { result, submit } = setup();

    expect(result.current.auth.isPending).toBe(true);

    await submit();

    expect(loginMock).not.toHaveBeenCalled();

    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  test("인증 조회가 실패해도 비로그인으로 간주하지 않는다", async () => {
    meMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const { result, submit } = setup();

    await waitFor(() => {
      expect(result.current.auth.isError).toBe(true);
    });

    await submit();

    expect(loginMock).not.toHaveBeenCalled();

    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  test("기존 로그인 사용자는 추가 로그인 없이 상품 목록으로 이동한다", async () => {
    meMock.mockResolvedValueOnce(user);

    const { submit } = setup();

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith("/frames");
    });

    await submit();

    expect(loginMock).not.toHaveBeenCalled();

    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  });

  test("캐시된 사용자의 세션을 재확인하는 동안에는 이동하지 않는다", async () => {
    client.setQueryData(authQueryKey, user);

    const pending = Promise.withResolvers<AuthUser | null>();

    meMock.mockReturnValueOnce(pending.promise);

    const { result } = setup();

    expect(result.current.auth.data).toEqual(user);

    expect(result.current.auth.isFetching).toBe(true);

    expect(mockRouter.replace).not.toHaveBeenCalled();

    pending.resolve(null);

    await waitFor(() => {
      expect(result.current.auth.data).toBeNull();
    });

    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  test("첫 오류에 포커스를 두고 수정한 항목의 오류만 지운다", async () => {
    const { result, input, change, submit } = await setupGuest();

    change("email", "bad");

    change("password", "");

    await submit();

    expect(input("email")).toHaveFocus();

    expect(result.current.errors.email?.[0]).toBeTruthy();

    change("email", user.email);

    expect(result.current.errors.email).toBeUndefined();

    expect(result.current.errors.password?.[0]).toBeTruthy();

    await submit();

    expect(input("password")).toHaveFocus();

    expect(loginMock).not.toHaveBeenCalled();
  });

  test("허용하지 않은 필드가 있으면 폼 오류를 표시한다", async () => {
    const { result, form, submit } = await setupGuest();

    const extra = document.createElement("input");

    extra.name = "extra";

    form.append(extra);

    await submit();

    expect(result.current.message).toBe("입력 항목을 확인해 주세요.");

    expect(loginMock).not.toHaveBeenCalled();
  });

  test("로그인 성공 시 세션을 갱신하고 개인 캐시와 입력값을 지운다", async () => {
    loginMock.mockResolvedValueOnce(user);

    const { input, submit } = await setupGuest();

    const oldOrders = [...userQueryKey("old-user"), "orders"];

    const myOrders = [...userQueryKey(user.id), "orders"];

    const frames = ["frames", "list"];

    client.setQueryData(oldOrders, ["old"]);

    client.setQueryData(myOrders, ["stale"]);

    client.setQueryData(frames, ["frame-1"]);

    await submit();

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith("/frames");
    });

    expect(loginMock.mock.calls[0][0]).toStrictEqual({
      email: user.email,
      password: "  Café  ",
    });

    expect(client.getQueryData(authQueryKey)).toEqual(user);

    expect(client.getQueryData(oldOrders)).toBeUndefined();

    expect(client.getQueryData(myOrders)).toBeUndefined();

    expect(client.getQueryData(frames)).toEqual(["frame-1"]);

    expect(input("email")).toHaveValue("");

    expect(input("password")).toHaveValue("");

    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  });

  test("로그인 전에 시작한 재조회가 늦게 null을 반환해도 세션을 유지한다", async () => {
    client.setQueryData(authQueryKey, null);

    const pending = Promise.withResolvers<AuthUser | null>();

    meMock.mockReturnValueOnce(pending.promise);

    loginMock.mockResolvedValueOnce(user);

    const { result, submit } = setup();

    const signal = meMock.mock.calls[0][0];

    expect(result.current.auth.isFetching).toBe(true);

    expect(signal?.aborted).toBe(false);

    await submit();

    expect(signal?.aborted).toBe(true);

    await act(async () => {
      pending.resolve(null);

      await pending.promise;
    });

    await waitFor(() => {
      expect(result.current.auth.data).toEqual(user);
    });

    expect(client.getQueryData(authQueryKey)).toEqual(user);
  });

  test("연속 제출과 처리 중 재제출에도 로그인 API는 한 번만 호출한다", async () => {
    const pending = Promise.withResolvers<AuthUser>();

    loginMock.mockReturnValue(pending.promise);

    const { result, send } = await setupGuest();

    act(() => {
      send();
      send();
    });

    await waitFor(() => {
      expect(result.current.isPending).toBe(true);
    });

    send();

    await act(async () => {
      pending.resolve(user);

      await pending.promise;
    });

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith("/frames");
    });

    expect(loginMock).toHaveBeenCalledTimes(1);

    expect(result.current.isPending).toBe(false);
  });

  test("401 메시지를 표시하고 비밀번호를 수정하면 지운다", async () => {
    const error = new ApiError(401, "로그인 실패", "INVALID_CREDENTIALS");

    loginMock.mockRejectedValueOnce(error);

    const { result, change, submit } = await setupGuest();

    await submit();

    expect(result.current.message).toBe(error.message);

    expect(result.current.seconds).toBe(0);

    expect(client.getQueryData(authQueryKey)).toBeNull();

    expect(mockRouter.replace).not.toHaveBeenCalled();

    change("password", "new-password");

    expect(result.current.message).toBe("");
  });

  test("통신 실패 후 입력값을 유지하고 수동 재시도를 허용한다", async () => {
    loginMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(user);

    const { result, input, submit } = await setupGuest();

    await submit();

    expect(loginMock).toHaveBeenCalledTimes(1);

    expect(result.current.message).toBe(
      "로그인 결과를 확인하지 못했어요. 연결 상태를 확인해 주세요.",
    );

    expect(input("email")).toHaveValue("ChanHee@Example.COM");

    expect(mockRouter.replace).not.toHaveBeenCalled();

    await submit();

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith("/frames");
    });

    expect(loginMock).toHaveBeenCalledTimes(2);

    expect(result.current.message).toBe("");
  });

  test.each([
    {
      status: 429,
      code: "AUTH_RATE_LIMITED",
      seconds: 30,
    },
    {
      status: 503,
      code: "AUTH_RATE_LIMIT_UNAVAILABLE",
      seconds: 3,
    },
  ])(
    "$status 대기 중에는 제출을 막고 만료 후 허용한다",
    async ({ status, code, seconds }) => {
      const { result, change, submit } = await setupGuest();

      jest.useFakeTimers({ now: 0 });

      const error = new ApiError(
        status,
        "잠시 후 다시 시도해 주세요.",
        code,
        seconds,
      );

      loginMock.mockRejectedValueOnce(error).mockResolvedValueOnce(user);

      await submit();

      expect(result.current.seconds).toBe(seconds);

      change("password", "new-password");

      expect(result.current.message).toBe(error.message);

      act(() => {
        jest.advanceTimersByTime(seconds * 1000 - 1);
      });

      await submit();

      expect(loginMock).toHaveBeenCalledTimes(1);

      act(() => {
        jest.advanceTimersByTime(1);
      });

      expect(result.current.seconds).toBe(0);

      jest.useRealTimers();

      await submit();

      await waitFor(() => {
        expect(mockRouter.replace).toHaveBeenCalledWith("/frames");
      });

      expect(loginMock).toHaveBeenCalledTimes(2);

      expect(client.getQueryData(authQueryKey)).toEqual(user);
    },
  );
});
