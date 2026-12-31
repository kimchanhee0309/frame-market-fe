"use client";

import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { logout } from "../models/auth.api";
import { applySession, authQueryKey } from "../models/auth.cache";

const logoutKey = ["auth", "logout"] as const;

export function useLogoutController() {
  const client = useQueryClient();

  const filter = {
    mutationKey: logoutKey,
    exact: true,
  };

  const isLoggingOut = useIsMutating(filter) > 0;

  const { mutate, isError } = useMutation({
    mutationKey: logoutKey,
    mutationFn: logout,
    retry: false,
    networkMode: "always",
    gcTime: 0,
    onSuccess: () => applySession(client, null),
    onError: () =>
      client.invalidateQueries({
        queryKey: authQueryKey,
        exact: true,
      }),
  });

  function handleLogout() {
    if (client.isMutating(filter) > 0) {
      return;
    }

    mutate();
  }

  return {
    handleLogout,
    isLoggingOut,
    isError,
  };
}
