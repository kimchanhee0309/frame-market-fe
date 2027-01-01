import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";

import type { PropsWithChildren } from "react";

import { useAuthController } from "@/features/auth/controllers/useAuthController";

import { fetchMe } from "@/features/auth/models/auth.api";

import { authQueryKey, userQueryKey } from "@/features/auth/models/auth.cache";

import type { AuthUser } from "@/features/auth/models/auth.schema";

jest.mock("@/features/auth/models/auth.api", () => ({
  fetchMe: jest.fn(),
}));

const fetchMeMock = jest.mocked(fetchMe);

const userA: AuthUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "a@example.com",
  displayName: "사용자 A",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const userB: AuthUser = {
  ...userA,
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  email: "b@example.com",
  displayName: "사용자 B",
};

const ordersA = [...userQueryKey(userA.id), "orders"] as const;

const ordersB = [...userQueryKey(userB.id), "orders"] as const;

const frames = [
  "frames",
  "list",
  {
    page: 1,
    limit: 12,
  },
] as const;

let client: QueryClient;

let wasOnline: boolean;

beforeEach(() => {
  wasOnline = onlineManager.isOnline();

  fetchMeMock.mockReset();

  fetchMeMock.mockRejectedValue(new Error("예상하지 않은 내 정보 조회"));

  client = new QueryClient({
    defaultOptions: {
      queries: {
        gcTime: Infinity,
        staleTime: 30_000,
        retry: 1,
        retryDelay: 0,
      },
    },
  });
});

afterEach(() => {
  cleanup();

  client.clear();

  focusManager.setFocused(undefined);

  onlineManager.setOnline(wasOnline);
});

function Wrapper({ children }: PropsWithChildren) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function renderAuth() {
  return renderHook(useAuthController, {
    wrapper: Wrapper,
  });
}

function seedCache() {
  client.setQueryData(ordersA, ["order-a"]);

  client.setQueryData(ordersB, ["order-b"]);

  client.setQueryData(frames, ["frame-1"]);
}

describe("useAuthController", () => {
  test("최초 조회 중에는 개인 캐시를 지우지 않는다", () => {
    seedCache();

    const pending = Promise.withResolvers<AuthUser | null>();

    fetchMeMock.mockReturnValueOnce(pending.promise);

    const { result } = renderAuth();

    expect(result.current.isPending).toBe(true);

    expect(result.current.isFetching).toBe(true);

    expect(result.current.data).toBeUndefined();

    expect(client.getQueryData(ordersA)).toEqual(["order-a"]);

    expect(client.getQueryData(ordersB)).toEqual(["order-b"]);
  });

  test("A로 확인되면 A의 주문과 공개 상품만 유지한다", async () => {
    seedCache();

    fetchMeMock.mockResolvedValueOnce(userA);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(userA);

    expect(client.getQueryData(authQueryKey)).toEqual(userA);

    expect(client.getQueryData(ordersA)).toEqual(["order-a"]);

    expect(client.getQueryData(ordersB)).toBeUndefined();

    expect(client.getQueryData(frames)).toEqual(["frame-1"]);
  });

  test("비로그인이 확인되면 모든 개인 캐시를 지우고 공개 상품은 유지한다", async () => {
    seedCache();

    fetchMeMock.mockResolvedValueOnce(null);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.data).toBeNull();
    });

    expect(result.current.isSuccess).toBe(true);

    expect(client.getQueryData(authQueryKey)).toBeNull();

    expect(client.getQueryData(ordersA)).toBeUndefined();

    expect(client.getQueryData(ordersB)).toBeUndefined();

    expect(client.getQueryData(frames)).toEqual(["frame-1"]);
  });

  test("캐시에 A가 있어도 재조회가 끝날 때까지 B의 캐시를 보존한다", async () => {
    seedCache();

    client.setQueryData(authQueryKey, userA);

    const pending = Promise.withResolvers<AuthUser | null>();

    fetchMeMock.mockReturnValueOnce(pending.promise);

    const { result } = renderAuth();

    expect(result.current.data).toEqual(userA);

    expect(result.current.isSuccess).toBe(true);

    expect(result.current.isFetching).toBe(true);

    expect(client.getQueryData(ordersB)).toEqual(["order-b"]);

    pending.resolve(userB);

    await waitFor(() => {
      expect(result.current.data).toEqual(userB);
    });

    expect(result.current.isFetching).toBe(false);

    expect(client.getQueryData(ordersA)).toBeUndefined();

    expect(client.getQueryData(ordersB)).toEqual(["order-b"]);
  });

  test("최초 조회 실패 시 자동 재시도하거나 비로그인으로 처리하지 않는다", async () => {
    seedCache();

    const error = new TypeError("Failed to fetch");

    fetchMeMock.mockRejectedValueOnce(error);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(fetchMeMock).toHaveBeenCalledTimes(1);

    expect(result.current.error).toBe(error);

    expect(result.current.data).toBeUndefined();

    expect(client.getQueryData(ordersA)).toEqual(["order-a"]);
  });

  test("재조회 실패 시 기존 캐시를 보존하고 수동 재시도 성공 후 정리한다", async () => {
    seedCache();

    client.setQueryData(authQueryKey, userA);

    fetchMeMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(null);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.isRefetchError).toBe(true);
    });

    expect(result.current.data).toEqual(userA);

    expect(client.getQueryData(ordersA)).toEqual(["order-a"]);

    expect(client.getQueryData(ordersB)).toEqual(["order-b"]);

    await act(async () => {
      await result.current.refetch();
    });

    await waitFor(() => {
      expect(result.current.data).toBeNull();
    });

    expect(fetchMeMock).toHaveBeenCalledTimes(2);

    expect(result.current.isSuccess).toBe(true);

    expect(client.getQueryData(ordersA)).toBeUndefined();

    expect(client.getQueryData(ordersB)).toBeUndefined();
  });

  test("화면에 다시 포커스가 오면 세션 만료를 반영한다", async () => {
    seedCache();

    fetchMeMock.mockResolvedValueOnce(userA).mockResolvedValueOnce(null);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.data).toEqual(userA);
    });

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    await waitFor(() => {
      expect(result.current.data).toBeNull();
    });

    expect(fetchMeMock).toHaveBeenCalledTimes(2);

    expect(client.getQueryData(ordersA)).toBeUndefined();
  });

  test("오프라인 상태에서도 조회를 시도하고 실패를 알린다", async () => {
    onlineManager.setOnline(false);

    const error = new TypeError("Failed to fetch");

    fetchMeMock.mockRejectedValueOnce(error);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(fetchMeMock).toHaveBeenCalledTimes(1);

    expect(result.current.error).toBe(error);
  });

  test("두 곳에서 진행 중인 조회를 공유하고 마지막 구독이 끝나면 취소한다", () => {
    const pending = Promise.withResolvers<AuthUser | null>();

    fetchMeMock.mockReturnValueOnce(pending.promise);

    const header = renderAuth();

    const login = renderAuth();

    expect(fetchMeMock).toHaveBeenCalledTimes(1);

    const signal = fetchMeMock.mock.calls[0][0];

    header.unmount();

    expect(signal?.aborted).toBe(false);

    login.unmount();

    expect(signal?.aborted).toBe(true);
  });
});
