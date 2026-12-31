"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchMe } from "../models/auth.api";

export const authQueryKey = ["auth", "me"] as const;

export function useAuthController() {
  return useQuery({
    queryKey: authQueryKey,
    queryFn: ({ signal }) => fetchMe(signal),
    staleTime: 0,
    retry: false,
    networkMode: "always",
    refetchOnWindowFocus: true,
  });
}
