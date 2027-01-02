import { isCancelledError, QueryClient } from "@tanstack/react-query";

import {
  applySession,
  authQueryKey,
  removeOtherUsers,
  userQueryKey,
} from "@/features/auth/models/auth.cache";

import type { AuthUser } from "@/features/auth/models/auth.schema";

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

const favoritesA = [...userQueryKey(userA.id), "favorites"] as const;

const frames = [
  "frames",
  "list",
  {
    page: 1,
    limit: 12,
  },
] as const;

let client: QueryClient;

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
      },
    },
  });
});

afterEach(() => {
  client.clear();
});

async function startPendingMe() {
  const started = Promise.withResolvers<AbortSignal>();

  const response = Promise.withResolvers<AuthUser | null>();

  const finished = client
    .fetchQuery({
      queryKey: authQueryKey,

      queryFn: ({ signal }) => {
        started.resolve(signal);

        return response.promise;
      },
    })
    .catch((error: unknown) => {
      if (!isCancelledError(error)) {
        throw error;
      }
    });

  return {
    signal: await started.promise,
    respond: response.resolve,
    finished,
  };
}

test("로그아웃하면 개인 데이터는 지우고 공개 상품은 유지한다", async () => {
  client.setQueryData(authQueryKey, userA);

  client.setQueryData(ordersA, ["order-1"]);

  client.setQueryData(frames, ["frame-1"]);

  await applySession(client, null);

  expect(client.getQueryData(authQueryKey)).toBeNull();

  expect(client.getQueryData(ordersA)).toBeUndefined();

  expect(client.getQueryData(frames)).toEqual(["frame-1"]);
});

test("로그인하면 비로그인 상태가 사용자 정보로 갱신된다", async () => {
  client.setQueryData(authQueryKey, null);

  await applySession(client, userA);

  expect(client.getQueryData(authQueryKey)).toEqual(userA);
});

test("A에서 B로 전환하면 A의 주문과 찜 캐시를 제거한다", async () => {
  client.setQueryData(authQueryKey, userA);

  client.setQueryData(ordersA, ["order-a"]);

  client.setQueryData(favoritesA, ["favorite-a"]);

  await applySession(client, userB);

  expect(client.getQueryData(authQueryKey)).toEqual(userB);

  expect(client.getQueryData(ordersA)).toBeUndefined();

  expect(client.getQueryData(favoritesA)).toBeUndefined();
});

test("현재 사용자가 A로 확인되면 A의 캐시를 유지하고 B의 캐시만 제거한다", () => {
  client.setQueryData(ordersA, ["order-a"]);

  client.setQueryData(ordersB, ["order-b"]);

  removeOtherUsers(client, userA.id);

  expect(client.getQueryData(ordersA)).toEqual(["order-a"]);

  expect(client.getQueryData(ordersB)).toBeUndefined();
});

test("세션 만료가 확인되면 모든 개인 캐시를 제거하고 공개 상품은 유지한다", () => {
  client.setQueryData(ordersA, ["order-a"]);

  client.setQueryData(ordersB, ["order-b"]);

  client.setQueryData(frames, ["frame-1"]);

  removeOtherUsers(client, null);

  expect(client.getQueryData(ordersA)).toBeUndefined();

  expect(client.getQueryData(ordersB)).toBeUndefined();

  expect(client.getQueryData(frames)).toEqual(["frame-1"]);
});

test("로그아웃 시 진행 중인 내 정보 조회에 취소 신호를 보낸다", async () => {
  client.setQueryData(authQueryKey, userA);

  const pending = await startPendingMe();

  expect(pending.signal.aborted).toBe(false);

  await applySession(client, null);

  expect(pending.signal.aborted).toBe(true);

  pending.respond(userA);

  await pending.finished;

  expect(client.getQueryData(authQueryKey)).toBeNull();
});

test("로그인 전 시작한 조회가 늦게 null을 반환해도 로그인 상태를 유지한다", async () => {
  const pending = await startPendingMe();

  await applySession(client, userB);

  expect(client.getQueryData(authQueryKey)).toEqual(userB);

  pending.respond(null);

  await pending.finished;

  expect(client.getQueryData(authQueryKey)).toEqual(userB);
});
