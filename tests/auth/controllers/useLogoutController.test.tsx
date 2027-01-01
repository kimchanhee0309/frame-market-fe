import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
  useMutation,
} from "@tanstack/react-query";

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";

import type { PropsWithChildren } from "react";

import { useAuthController } from "@/features/auth/controllers/useAuthController";

import { useLogoutController } from "@/features/auth/controllers/useLogoutController";

import { fetchMe, logout } from "@/features/auth/models/auth.api";

import { authQueryKey, userQueryKey } from "@/features/auth/models/auth.cache";

import type { AuthUser } from "@/features/auth/models/auth.schema";

jest.mock("@/features/auth/models/auth.api", () => ({
  fetchMe: jest.fn(),
  logout: jest.fn(),
}));

const meMock = jest.mocked(fetchMe);

const logoutMock = jest.mocked(logout);

const user: AuthUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "chanhee@example.com",
  displayName: "김찬희",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const orders = [...userQueryKey(user.id), "orders"] as const;

const frames = ["frames", "list"] as const;

let client: QueryClient;

let wasOnline: boolean;

beforeEach(() => {
  wasOnline = onlineManager.isOnline();

  meMock.mockReset().mockResolvedValue(user);

  logoutMock.mockReset().mockResolvedValue(undefined);

  client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
      },
      mutations: {
        retry: 1,
        retryDelay: 0,
        gcTime: Infinity,
      },
    },
  });

  client.setQueryData(authQueryKey, user);

  client.setQueryData(orders, ["order-a"]);

  client.setQueryData(frames, ["frame-1"]);
});

afterEach(() => {
  cleanup();

  client.clear();

  onlineManager.setOnline(wasOnline);
});

function Wrapper({ children }: PropsWithChildren) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function setup() {
  const { result } = renderHook(useLogoutController, {
    wrapper: Wrapper,
  });

  function start() {
    act(() => {
      result.current.handleLogout();
    });
  }

  return { result, start };
}

async function observeSession() {
  const { result } = renderHook(useAuthController, {
    wrapper: Wrapper,
  });

  await waitFor(() => {
    expect(meMock).toHaveBeenCalledTimes(1);

    expect(result.current.isFetching).toBe(false);

    expect(result.current.data).toEqual(user);
  });

  return result;
}

function failLogout() {
  logoutMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
}

describe("useLogoutController", () => {
  test("성공이 확인된 뒤에만 인증 정보와 개인 캐시를 정리한다", async () => {
    const pending = Promise.withResolvers<void>();

    logoutMock.mockReturnValueOnce(pending.promise);

    const { result, start } = setup();

    expect(result.current.isLoggingOut).toBe(false);

    expect(result.current.isError).toBe(false);

    start();

    await waitFor(() => {
      expect(result.current.isLoggingOut).toBe(true);
    });

    expect(client.getQueryData(authQueryKey)).toEqual(user);

    expect(client.getQueryData(orders)).toEqual(["order-a"]);

    pending.resolve();

    await waitFor(() => {
      expect(result.current.isLoggingOut).toBe(false);
    });

    expect(result.current.isError).toBe(false);

    expect(client.getQueryData(authQueryKey)).toBeNull();

    expect(client.getQueryData(orders)).toBeUndefined();

    expect(client.getQueryData(frames)).toEqual(["frame-1"]);
  });

  test("두 곳에서 동시에 요청해도 진행 상태를 공유하고 한 번만 호출한다", async () => {
    const pending = Promise.withResolvers<void>();

    logoutMock.mockReturnValue(pending.promise);

    const first = setup();

    const second = setup();

    act(() => {
      first.result.current.handleLogout();
      first.result.current.handleLogout();
      second.result.current.handleLogout();
    });

    await waitFor(() => {
      expect(first.result.current.isLoggingOut).toBe(true);

      expect(second.result.current.isLoggingOut).toBe(true);
    });

    second.start();

    pending.resolve();

    await waitFor(() => {
      expect(first.result.current.isLoggingOut).toBe(false);

      expect(second.result.current.isLoggingOut).toBe(false);
    });

    expect(logoutMock).toHaveBeenCalledTimes(1);
  });

  test("키 앞부분만 같은 다른 작업은 로그아웃을 막지 않는다", async () => {
    const pending = Promise.withResolvers<void>();

    const other = renderHook(
      () =>
        useMutation({
          mutationKey: ["auth", "logout", "other"],
          mutationFn: () => pending.promise,
        }),
      { wrapper: Wrapper },
    );

    act(() => other.result.current.mutate());

    await waitFor(() => {
      expect(other.result.current.isPending).toBe(true);
    });

    const { result, start } = setup();

    expect(result.current.isLoggingOut).toBe(false);

    start();

    await waitFor(() => {
      expect(client.getQueryData(authQueryKey)).toBeNull();
    });

    pending.resolve();

    await waitFor(() => {
      expect(other.result.current.isSuccess).toBe(true);
    });

    expect(logoutMock).toHaveBeenCalledTimes(1);
  });

  test("로그아웃 전에 시작한 내 정보 조회가 늦게 끝나도 세션이 되살아나지 않는다", async () => {
    const pending = Promise.withResolvers<AuthUser | null>();

    meMock.mockReturnValueOnce(pending.promise);

    const auth = renderHook(useAuthController, {
      wrapper: Wrapper,
    });

    const { start } = setup();

    const signal = meMock.mock.calls[0][0];

    expect(signal?.aborted).toBe(false);

    start();

    await waitFor(() => {
      expect(auth.result.current.data).toBeNull();
    });

    expect(signal?.aborted).toBe(true);

    await act(async () => {
      pending.resolve(user);

      await pending.promise;
    });

    expect(client.getQueryData(authQueryKey)).toBeNull();

    expect(auth.result.current.data).toBeNull();
  });

  test("구독자가 없으면 실패 시 내 정보 쿼리만 무효화한다", async () => {
    const detail = [...authQueryKey, "detail"];

    client.setQueryData(detail, "kept");

    failLogout();

    const { result, start } = setup();

    start();

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(logoutMock).toHaveBeenCalledTimes(1);

    expect(meMock).not.toHaveBeenCalled();

    expect(client.getQueryState(authQueryKey)?.isInvalidated).toBe(true);

    expect(client.getQueryState(detail)?.isInvalidated).toBe(false);

    expect(client.getQueryData(authQueryKey)).toEqual(user);

    expect(client.getQueryData(orders)).toEqual(["order-a"]);
  });

  test("실패 후 세션을 재확인하는 동안에도 중복 로그아웃을 막는다", async () => {
    const auth = await observeSession();

    const pending = Promise.withResolvers<AuthUser | null>();

    meMock.mockReturnValueOnce(pending.promise);

    failLogout();

    const { result, start } = setup();

    start();

    await waitFor(() => {
      expect(auth.current.isFetching).toBe(true);

      expect(result.current.isLoggingOut).toBe(true);
    });

    start();

    pending.resolve(user);

    await waitFor(() => {
      expect(result.current.isError).toBe(true);

      expect(result.current.isLoggingOut).toBe(false);

      expect(auth.current.isFetching).toBe(false);
    });

    expect(logoutMock).toHaveBeenCalledTimes(1);

    expect(meMock).toHaveBeenCalledTimes(2);

    expect(auth.current.data).toEqual(user);

    expect(client.getQueryData(orders)).toEqual(["order-a"]);
  });

  test("로그아웃 응답을 못 받았어도 재조회가 null이면 개인 캐시를 지운다", async () => {
    const auth = await observeSession();

    meMock.mockResolvedValueOnce(null);

    failLogout();

    const { result, start } = setup();

    start();

    await waitFor(() => {
      expect(result.current.isError).toBe(true);

      expect(auth.current.data).toBeNull();

      expect(client.getQueryData(orders)).toBeUndefined();
    });

    expect(meMock).toHaveBeenCalledTimes(2);

    expect(client.getQueryData(frames)).toEqual(["frame-1"]);
  });

  test("로그아웃과 세션 재조회가 모두 실패하면 기존 캐시를 보존한다", async () => {
    const auth = await observeSession();

    meMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    failLogout();

    const { result, start } = setup();

    start();

    await waitFor(() => {
      expect(result.current.isError).toBe(true);

      expect(auth.current.isRefetchError).toBe(true);
    });

    expect(client.getQueryData(authQueryKey)).toEqual(user);

    expect(client.getQueryData(orders)).toEqual(["order-a"]);
  });

  test("실패 후 수동으로 재시도해 성공하면 오류가 사라진다", async () => {
    failLogout();

    const { result, start } = setup();

    start();

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(logoutMock).toHaveBeenCalledTimes(1);

    start();

    await waitFor(() => {
      expect(client.getQueryData(authQueryKey)).toBeNull();

      expect(result.current.isLoggingOut).toBe(false);

      expect(result.current.isError).toBe(false);
    });

    expect(logoutMock).toHaveBeenCalledTimes(2);

    expect(client.getQueryData(orders)).toBeUndefined();
  });

  test("오프라인으로 감지돼도 요청을 시도하고 실패를 알린다", async () => {
    onlineManager.setOnline(false);

    failLogout();

    const { result, start } = setup();

    start();

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(logoutMock).toHaveBeenCalledTimes(1);

    expect(result.current.isLoggingOut).toBe(false);

    expect(client.getQueryData(authQueryKey)).toEqual(user);
  });
});
