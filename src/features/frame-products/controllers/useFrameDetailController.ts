"use client";

import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-client";

import { fetchFrameDetail } from "../models/frame.api";
import { frameIdSchema } from "../models/frame.schema";

export function useFrameDetailController(frameId: string) {
  const isValidId = frameIdSchema.safeParse(frameId).success;

  const query = useQuery({
    queryKey: ["frames", "detail", frameId],
    queryFn: ({ signal }) => fetchFrameDetail(frameId, signal),
    enabled: isValidId,
  });

  const isNotFound =
    !isValidId ||
    (query.isError &&
      query.error instanceof ApiError &&
      query.error.status === 404);

  const frame = isNotFound ? null : (query.data?.item ?? null);

  const errorMessage =
    query.isError && !isNotFound
      ? query.error instanceof ApiError
        ? query.error.message
        : "상품 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요."
      : null;

  function retryFetch() {
    if (!isValidId || query.isFetching) return;

    void query.refetch();
  }

  return {
    frame,
    isLoading: isValidId && query.isPending,
    isFetching: query.isFetching,
    isNotFound,
    errorMessage,
    retryFetch,
  };
}
