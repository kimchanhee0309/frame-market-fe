import { act, cleanup, renderHook } from "@testing-library/react";

import { useAuthCooldown } from "@/features/auth/controllers/useAuthCooldown";
import { ApiError } from "@/lib/api-client";

function rateLimited(seconds?: number) {
  return new ApiError(429, "요청 제한", "AUTH_RATE_LIMITED", seconds);
}

function unavailable(seconds?: number) {
  return new ApiError(503, "일시 장애", "AUTH_RATE_LIMIT_UNAVAILABLE", seconds);
}

function setup() {
  const { result, unmount } = renderHook(useAuthCooldown);

  function start(error: ApiError) {
    act(() => {
      result.current.startCooldown(error);
    });
  }

  return { result, start, unmount };
}

function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers({ now: 0 });
});

afterEach(() => {
  cleanup();

  jest.useRealTimers();
});

describe("useAuthCooldown", () => {
  test("처음에는 대기 상태가 아니며 타이머도 없다", () => {
    const { result } = setup();

    expect(result.current).toMatchObject({
      seconds: 0,
      waiting: false,
    });

    expect(jest.getTimerCount()).toBe(0);
  });

  test.each([
    {
      status: 429,
      error: rateLimited(30),
      seconds: 30,
    },
    {
      status: 503,
      error: unavailable(3),
      seconds: 3,
    },
  ])(
    "$status 응답이면 서버가 지정한 $seconds초로 시작한다",
    ({ error, seconds }) => {
      const { result, start } = setup();

      start(error);

      expect(result.current).toMatchObject({
        seconds,
        waiting: true,
      });

      expect(jest.getTimerCount()).toBe(1);
    },
  );

  test.each([
    {
      label: "대기 시간이 없는 429",
      error: rateLimited(),
    },
    {
      label: "대기 시간이 없는 503",
      error: unavailable(),
    },
    {
      label: "대기 시간이 있는 401",
      error: new ApiError(401, "인증 실패", "INVALID_CREDENTIALS", 30),
    },
  ])("$label 응답은 타이머를 시작하지 않는다", ({ error }) => {
    const { result, start } = setup();

    start(error);

    expect(result.current).toMatchObject({
      seconds: 0,
      waiting: false,
    });

    expect(jest.getTimerCount()).toBe(0);
  });

  test("남은 시간을 올림하고 만료 시 대기 상태와 타이머를 해제한다", () => {
    const { result, start } = setup();

    start(unavailable(3));

    advance(500);

    expect(result.current.seconds).toBe(3);

    advance(500);

    expect(result.current.seconds).toBe(2);

    advance(1_999);

    expect(result.current).toMatchObject({
      seconds: 1,
      waiting: true,
    });

    advance(1);

    expect(result.current).toMatchObject({
      seconds: 0,
      waiting: false,
    });

    expect(jest.getTimerCount()).toBe(0);
  });

  test("타이머 실행이 늦어져도 종료 시각 기준으로 다시 계산한다", () => {
    const { result, start } = setup();

    start(rateLimited(30));

    jest.setSystemTime(10_000);

    advance(500);

    expect(result.current).toMatchObject({
      seconds: 20,
      waiting: true,
    });
  });

  test("종료 시각을 한참 지나도 남은 시간은 음수가 되지 않는다", () => {
    const { result, start } = setup();

    start(unavailable(3));

    jest.setSystemTime(10_000);

    advance(500);

    expect(result.current).toMatchObject({
      seconds: 0,
      waiting: false,
    });

    expect(jest.getTimerCount()).toBe(0);
  });

  test("대기 중 새 제한이 오면 타이머 하나로 새 종료 시각을 적용한다", () => {
    const { result, start } = setup();

    start(unavailable(3));

    advance(1_000);

    start(rateLimited(5));

    expect(result.current.seconds).toBe(5);

    expect(jest.getTimerCount()).toBe(1);

    advance(2_000);

    expect(result.current).toMatchObject({
      seconds: 3,
      waiting: true,
    });

    advance(3_000);

    expect(result.current).toMatchObject({
      seconds: 0,
      waiting: false,
    });

    expect(jest.getTimerCount()).toBe(0);
  });

  test("대기 시간 없는 오류가 와도 기존 카운트다운은 유지한다", () => {
    const { result, start } = setup();

    start(rateLimited(5));

    advance(1_000);

    start(unavailable());

    advance(1_000);

    expect(result.current).toMatchObject({
      seconds: 3,
      waiting: true,
    });
  });

  test("대기 중 언마운트하면 타이머를 즉시 제거한다", () => {
    const { start, unmount } = setup();

    start(rateLimited(30));

    expect(jest.getTimerCount()).toBe(1);

    unmount();

    expect(jest.getTimerCount()).toBe(0);
  });
});
