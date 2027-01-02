"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useEffect } from "react";

import { fetchMe } from "../models/auth.api";

import { authQueryKey, removeOtherUsers } from "../models/auth.cache";

export function useAuthController() {
  const client = useQueryClient();

  const auth = useQuery({
    queryKey: authQueryKey,

    queryFn: ({ signal }) => fetchMe(signal),

    staleTime: 0,

    retry: false,

    networkMode: "always",

    refetchOnWindowFocus: true,
  });

  const currentId = auth.data?.id ?? null;

  const confirmed = auth.isSuccess && !auth.isFetching;

  useEffect(() => {
    if (confirmed) {
      removeOtherUsers(client, currentId);
    }
  }, [client, confirmed, currentId]);

  return auth;
}
