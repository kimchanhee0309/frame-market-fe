import { z } from "zod";

const apiErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    retryAfterSeconds: z.number().int().positive().optional(),
  }),
});

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);

    this.name = "ApiError";
  }
}

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
  credentials?: RequestCredentials;
};

export async function requestJson(
  path: string,
  options: RequestOptions = {},
): Promise<unknown> {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL 설정이 필요합니다.");
  }

  const { method = "GET", body, signal, credentials } = options;

  const headers = new Headers({
    Accept: "application/json",
  });

  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(baseUrl.replace(/\/+$/, "") + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials,
    signal,
    cache: "no-store",
  });

  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);

    const error = apiErrorResponseSchema.safeParse(data).data?.error;

    throw new ApiError(
      response.status,
      error?.message ??
        "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
      error?.code,
      error?.retryAfterSeconds,
    );
  }

  if (response.status === 204) {
    return undefined;
  }

  return response.json();
}

export function getJson(path: string, signal?: AbortSignal) {
  return requestJson(path, { signal });
}
