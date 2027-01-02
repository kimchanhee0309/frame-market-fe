import { ApiError, requestJson } from "@/lib/api-client";
import { authResponseSchema, loginSchema, signupSchema } from "./auth.schema";
import type { AuthUser, LoginInput, SignupInput } from "./auth.schema";

export async function signup(input: SignupInput): Promise<AuthUser> {
  const data = await requestJson("/api/auth/signup", {
    method: "POST",
    body: signupSchema.parse(input),
    credentials: "include",
  });

  return authResponseSchema.parse(data).user;
}

export async function login(input: LoginInput): Promise<AuthUser> {
  const data = await requestJson("/api/auth/login", {
    method: "POST",
    body: loginSchema.parse(input),
    credentials: "include",
  });

  return authResponseSchema.parse(data).user;
}

export async function fetchMe(signal?: AbortSignal): Promise<AuthUser | null> {
  try {
    const data = await requestJson("/api/auth/me", {
      credentials: "include",
      signal,
    });

    return authResponseSchema.parse(data).user;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      error.code === "UNAUTHENTICATED"
    ) {
      return null;
    }

    throw error;
  }
}

export async function logout(): Promise<void> {
  await requestJson("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  });
}
