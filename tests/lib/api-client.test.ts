/** @jest-environment node */

import { ApiError, getJson, requestJson } from "@/lib/api-client";

const baseUrl = "https://api.example.test";
const fallback = "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.";

let fetchMock: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    NEXT_PUBLIC_API_BASE_URL: baseUrl,
  });

  fetchMock = jest
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("예상하지 않은 fetch 호출"));
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("요청 구성과 성공 응답", () => {
  test("API 주소가 없으면 요청 전에 실패한다", async () => {
    delete process.env.NEXT_PUBLIC_API_BASE_URL;

    await expect(requestJson("/api/frames")).rejects.toThrow(
      "NEXT_PUBLIC_API_BASE_URL 설정이 필요합니다.",
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each(["", "/", "///"])(
    "주소 끝이 %p여도 경로와 쿼리 문자열을 유지한다",
    async (suffix) => {
      process.env.NEXT_PUBLIC_API_BASE_URL = baseUrl + suffix;

      const path = "/api/frames?page=2&limit=12";

      fetchMock.mockResolvedValueOnce(Response.json({ items: [] }));

      await expect(getJson(path)).resolves.toEqual({
        items: [],
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);

      expect(fetchMock.mock.calls[0][0]).toBe(baseUrl + path);
    },
  );

  test("기본 GET은 캐시를 끄고 본문 없이 JSON을 요청한다", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ok: true }));

    await requestJson("/api/frames");

    const [, init] = fetchMock.mock.calls[0];

    const headers = new Headers(init?.headers);

    expect(init?.method).toBe("GET");
    expect(init?.cache).toBe("no-store");
    expect(init?.body).toBeUndefined();

    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.has("Content-Type")).toBe(false);
  });

  test("POST는 본문을 JSON으로 직렬화하고 credentials 옵션을 전달한다", async () => {
    const body = {
      displayName: "김찬희",
    };

    const result = {
      user: {
        id: "user-a",
      },
    };

    fetchMock.mockResolvedValueOnce(Response.json(result, { status: 201 }));

    await expect(
      requestJson("/api/auth/signup", {
        method: "POST",
        body,
        credentials: "include",
      }),
    ).resolves.toEqual(result);

    const [, init] = fetchMock.mock.calls[0];

    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
    expect(init?.body).toBe(JSON.stringify(body));

    expect(new Headers(init?.headers).get("Content-Type")).toBe(
      "application/json",
    );
  });

  test("본문 없는 로그아웃의 204 응답은 JSON 파싱을 생략한다", async () => {
    const response = new Response(null, {
      status: 204,
    });

    const parse = jest.spyOn(response, "json");

    fetchMock.mockResolvedValueOnce(response);

    await expect(
      requestJson("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      }),
    ).resolves.toBeUndefined();

    const [, init] = fetchMock.mock.calls[0];

    expect(init?.body).toBeUndefined();

    expect(new Headers(init?.headers).has("Content-Type")).toBe(false);

    expect(parse).not.toHaveBeenCalled();
  });
});

describe("HTTP 오류", () => {
  test.each([
    {
      status: 401,
      code: "UNAUTHENTICATED",
    },
    {
      status: 409,
      code: "EMAIL_ALREADY_EXISTS",
    },
    {
      status: 429,
      code: "AUTH_RATE_LIMITED",
      retryAfterSeconds: 43,
    },
    {
      status: 503,
      code: "AUTH_RATE_LIMIT_UNAVAILABLE",
      retryAfterSeconds: 3,
    },
  ])(
    "$status 응답을 ApiError로 변환한다",
    async ({ status, code, retryAfterSeconds }) => {
      const error = {
        code,
        message: "서버 오류 메시지",
        retryAfterSeconds,
      };

      fetchMock.mockResolvedValueOnce(Response.json({ error }, { status }));

      const request = requestJson("/api/auth/test");

      await expect(request).rejects.toBeInstanceOf(ApiError);

      await expect(request).rejects.toMatchObject({
        status,
        ...error,
      });
    },
  );

  test.each([
    {
      label: "HTML",
      body: "<html>Bad Gateway</html>",
    },
    {
      label: "빈 응답",
      body: "",
    },
    {
      label: "잘못된 오류 구조",
      body: '{"error":"invalid"}',
    },
  ])(
    "$label 응답은 상태 코드와 기본 안내 문구를 반환한다",
    async ({ body }) => {
      fetchMock.mockResolvedValueOnce(new Response(body, { status: 502 }));

      await expect(getJson("/api/frames")).rejects.toMatchObject({
        name: "ApiError",
        status: 502,
        message: fallback,
        code: undefined,
      });
    },
  );
});

describe("파싱 오류와 요청 중단", () => {
  test("200 응답의 JSON이 깨졌으면 파싱 오류를 전달한다", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('{"items":', {
        status: 200,
      }),
    );

    await expect(getJson("/api/frames")).rejects.toMatchObject({
      name: "SyntaxError",
    });
  });

  test("네트워크 오류를 그대로 전달하고 자동 재시도하지 않는다", async () => {
    const failure = new TypeError("Failed to fetch");

    fetchMock.mockRejectedValueOnce(failure);

    await expect(getJson("/api/frames")).rejects.toBe(failure);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("getJson은 signal을 전달하고 요청 중단 사유를 유지한다", async () => {
    const controller = new AbortController();

    fetchMock.mockImplementationOnce((_, init) => {
      const signal = init?.signal;

      if (!signal) {
        throw new Error("signal이 전달되지 않았습니다.");
      }

      return new Promise<Response>((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), {
          once: true,
        });
      });
    });

    const request = getJson("/api/frames", controller.signal);

    controller.abort();

    await expect(request).rejects.toBe(controller.signal.reason);

    expect(fetchMock.mock.calls[0][1]?.signal).toBe(controller.signal);
  });
});
