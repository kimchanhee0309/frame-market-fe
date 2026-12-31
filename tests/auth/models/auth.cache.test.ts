import { QueryClient } from "@tanstack/react-query";

import {
  applySession,
  authQueryKey,
  userQueryKey,
} from "@/features/auth/models/auth.cache";

test("로그아웃하면 개인 데이터는 지우고 공개 상품은 유지한다", async () => {
  const client = new QueryClient();

  const orders = [...userQueryKey("user-a"), "orders"] as const;

  const frames = [
    "frames",
    "list",
    {
      page: 1,
      limit: 12,
    },
  ] as const;

  client.setQueryData(authQueryKey, {
    id: "user-a",
  });

  client.setQueryData(orders, ["order-1"]);

  client.setQueryData(frames, ["frame-1"]);

  await applySession(client, null);

  expect(client.getQueryData(authQueryKey)).toBeNull();

  expect(client.getQueryData(orders)).toBeUndefined();

  expect(client.getQueryData(frames)).toEqual(["frame-1"]);

  client.clear();
});
