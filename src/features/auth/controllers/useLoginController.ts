"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useRouter } from "next/navigation";

import { useEffect, useRef, useState, type SubmitEvent } from "react";

import { z } from "zod";

import { ApiError } from "@/lib/api-client";

import { login } from "../models/auth.api";

import { loginSchema, type LoginInput } from "../models/auth.schema";

import { authQueryKey, useAuthController } from "./useAuthController";

import { useAuthCooldown } from "./useAuthCooldown";

type FieldErrors = Partial<Record<keyof LoginInput, string[]>>;

export function useLoginController() {
  const router = useRouter();

  const client = useQueryClient();

  const auth = useAuthController();

  const { seconds, waiting, startCooldown } = useAuthCooldown();

  const [errors, setErrors] = useState<FieldErrors>({});

  const [message, setMessage] = useState("");

  const locked = useRef(false);

  const { mutateAsync, isPending, reset } = useMutation({
    mutationFn: login,

    retry: false,

    networkMode: "always",

    gcTime: 0,

    onSuccess: async (user) => {
      await client.cancelQueries({
        queryKey: authQueryKey,
        exact: true,
      });

      client.setQueryData(authQueryKey, user);
    },
  });

  const redirect = auth.isSuccess && !!auth.data && !auth.isFetching;

  useEffect(() => {
    if (redirect) {
      router.replace("/frames");
    }
  }, [redirect, router]);

  function clearError(name: keyof LoginInput) {
    setErrors((prev) => ({
      ...prev,
      [name]: undefined,
    }));

    if (!waiting) {
      setMessage("");
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      locked.current ||
      waiting ||
      isPending ||
      !auth.isSuccess ||
      auth.data
    ) {
      return;
    }

    const form = event.currentTarget;

    const result = loginSchema.safeParse(
      Object.fromEntries(new FormData(form)),
    );

    setMessage("");

    if (!result.success) {
      const { fieldErrors, formErrors } = z.flattenError(result.error);

      setErrors(fieldErrors);

      if (formErrors.length) {
        setMessage("입력 항목을 확인해 주세요.");
      }

      const first = form.elements.namedItem(Object.keys(fieldErrors)[0]);

      if (first instanceof HTMLInputElement) {
        first.focus();
      }

      return;
    }

    locked.current = true;

    setErrors({});

    try {
      await mutateAsync(result.data);

      form.reset();
    } catch (error) {
      if (error instanceof ApiError) {
        startCooldown(error);

        setMessage(error.message);
      } else {
        setMessage(
          "로그인 결과를 확인하지 못했어요. 연결 상태를 확인해 주세요.",
        );
      }
    } finally {
      locked.current = false;

      reset();
    }
  }

  return {
    auth,
    errors,
    message,
    seconds,
    isPending,
    clearError,
    handleSubmit,
  };
}
