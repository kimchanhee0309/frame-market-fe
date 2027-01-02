import type { AuthUser } from "@/features/auth/models/auth.schema";

export function createAuthUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    email: "chanhee@example.com",
    displayName: "김찬희",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function createAuthUserA(): AuthUser {
  return createAuthUser({
    email: "a@example.com",
    displayName: "사용자 A",
  });
}

export function createAuthUserB(): AuthUser {
  return createAuthUser({
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    email: "b@example.com",
    displayName: "사용자 B",
  });
}
