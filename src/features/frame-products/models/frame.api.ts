import { getJson } from "@/lib/api-client";

import {
  frameDetailResponseSchema,
  frameListResponseSchema,
} from "./frame.schema";
import type { FrameDetailResponse, FrameListResponse } from "./frame.schema";

interface FetchFrameListOptions {
  page?: number;
  limit?: number;
  signal?: AbortSignal;
}

export async function fetchFrameList({
  page = 1,
  limit = 12,
  signal,
}: FetchFrameListOptions = {}): Promise<FrameListResponse> {
  const searchParams = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  const data = await getJson(`/api/frames?${searchParams.toString()}`, signal);

  const parsed = frameListResponseSchema.safeParse(data);

  if (!parsed.success) {
    throw new Error(
      "상품 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.",
    );
  }

  return parsed.data;
}

export async function fetchFrameDetail(
  frameId: string,
  signal?: AbortSignal,
): Promise<FrameDetailResponse> {
  const data = await getJson(
    `/api/frames/${encodeURIComponent(frameId)}`,
    signal,
  );

  const parsed = frameDetailResponseSchema.safeParse(data);

  if (!parsed.success) {
    throw new Error(
      "상품 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.",
    );
  }

  return parsed.data;
}
