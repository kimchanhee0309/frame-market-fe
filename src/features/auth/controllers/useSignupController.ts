"use client";

import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type SubmitEvent } from "react";
import { z } from "zod";
import { ApiError } from "@/lib/api-client";
import { signup } from "../models/auth.api";
import { signupFormSchema, type SignupField } from "../models/auth.schema";
import { useAuthCooldown } from "./useAuthCooldown";

type FieldErrors = Partial<Record<SignupField, string[]>>;

export function useSignupController() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [joinedName, setJoinedName] = useState<string | null>(null);

  const { seconds, waiting, startCooldown } = useAuthCooldown();

  const locked = useRef(false);

  const { mutateAsync, isPending, reset } = useMutation({
    mutationFn: signup,
    retry: false,
    networkMode: "always",
    gcTime: 0,
  });

  function clearError(name: SignupField) {
    setErrors((prev) => ({
      ...prev,
      [name]: undefined,

      ...(name === "password" && {
        passwordConfirm: undefined,
      }),
    }));

    if (!waiting) {
      setMessage("");
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (locked.current || waiting || isPending || joinedName !== null) {
      return;
    }

    const form = event.currentTarget;

    const result = signupFormSchema.safeParse(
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
      const { email, displayName, password } = result.data;

      const user = await mutateAsync({
        email,
        displayName,
        password,
      });

      form.reset();

      setJoinedName(user.displayName);
    } catch (error) {
      locked.current = false;

      if (!(error instanceof ApiError)) {
        setMessage("가입 결과를 확인하지 못했어요. 연결 상태를 확인해 주세요.");

        return;
      }

      if (error.code === "EMAIL_ALREADY_EXISTS") {
        setErrors({
          email: ["이미 사용 중인 이메일이에요."],
        });

        return;
      }

      startCooldown(error);

      setMessage(error.message);
    } finally {
      reset();
    }
  }

  return {
    errors,
    message,
    joinedName,
    seconds,
    isPending,
    clearError,
    handleSubmit,
  };
}
