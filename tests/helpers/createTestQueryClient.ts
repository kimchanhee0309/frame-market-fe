import { QueryClient, type DefaultOptions } from "@tanstack/react-query";

type TestQueryOptions = Pick<DefaultOptions, "queries" | "mutations">;

export function createTestQueryClient(options: TestQueryOptions = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
        ...options.queries,
      },

      mutations: {
        retry: false,
        ...options.mutations,
      },
    },
  });
}
