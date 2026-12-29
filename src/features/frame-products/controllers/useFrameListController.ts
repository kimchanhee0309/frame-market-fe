"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "@/lib/api-client";
import { fetchFrameList } from "../models/frame.api";

const PAGE_SIZE = 12;
const MAX_PAGE = 1000;

export function useFrameListController() {
  const [requestedPage, setRequestedPage] = useState(1);

  const query = useQuery({
    queryKey: ["frames", "list", { page: requestedPage, limit: PAGE_SIZE }],
    queryFn: ({ signal }) =>
      fetchFrameList({
        page: requestedPage,
        limit: PAGE_SIZE,
        signal,
      }),
    placeholderData: keepPreviousData,
  });

  const frames = query.data?.items ?? [];

  const page = query.data?.pagination.page ?? requestedPage;

  const canGoPrevious = requestedPage > 1 && !query.isFetching;

  const canGoNext =
    Boolean(query.data?.pagination.hasNext) &&
    requestedPage < MAX_PAGE &&
    !query.isFetching &&
    !query.isPlaceholderData &&
    !query.isError;

  const errorMessage = query.isError
    ? query.error instanceof ApiError
      ? query.error.message
      : "상품 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요."
    : null;

  function goToPreviousPage() {
    if (!canGoPrevious) return;

    setRequestedPage((previous) => Math.max(1, previous - 1));
  }

  function goToNextPage() {
    if (!canGoNext) return;

    setRequestedPage((previous) => Math.min(MAX_PAGE, previous + 1));
  }

  function retryFetch() {
    void query.refetch();
  }

  return {
    frames,
    page,
    isLoading: query.isPending,
    isFetching: query.isFetching,
    errorMessage,
    canGoPrevious,
    canGoNext,
    goToPreviousPage,
    goToNextPage,
    retryFetch,
  };
}
