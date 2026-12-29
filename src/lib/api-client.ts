import { z } from "zod";

const apiErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function getJson(
  path: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL 설정이 필요합니다.");
  }

  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const parsed = apiErrorResponseSchema.safeParse(body);

    throw new ApiError(
      response.status,
      parsed.success
        ? parsed.data.error.message
        : "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
      parsed.success ? parsed.data.error.code : undefined,
    );
  }

  return response.json();
}
