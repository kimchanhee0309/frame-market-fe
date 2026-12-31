import type { QueryClient } from "@tanstack/react-query";
import type { AuthUser } from "./auth.schema";

export const authQueryKey = ["auth", "me"] as const;

const privateRoot = ["private"] as const;

export function userQueryKey(userId: string) {
  return [...privateRoot, userId] as const;
}

export function removeOtherUsers(
  client: QueryClient,
  currentId: string | null,
) {
  client.removeQueries({
    queryKey: privateRoot,

    predicate: ({ queryKey }) =>
      currentId === null || queryKey[1] !== currentId,
  });
}

export async function applySession(client: QueryClient, user: AuthUser | null) {
  await Promise.all([
    client.cancelQueries({
      queryKey: authQueryKey,
      exact: true,
    }),

    client.cancelQueries({
      queryKey: privateRoot,
    }),
  ]);

  client.removeQueries({
    queryKey: privateRoot,
  });

  client.setQueryData<AuthUser | null>(authQueryKey, user);
}
