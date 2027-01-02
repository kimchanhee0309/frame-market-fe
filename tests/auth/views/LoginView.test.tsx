import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { fetchMe, login } from "@/features/auth/models/auth.api";

import { authQueryKey } from "@/features/auth/models/auth.cache";

import type { AuthUser } from "@/features/auth/models/auth.schema";

import LoginView from "@/features/auth/views/LoginView";

import { ApiError } from "@/lib/api-client";

const mockRouter = {
  replace: jest.fn(),
};

jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

jest.mock("@/features/auth/models/auth.api", () => ({
  fetchMe: jest.fn(),
  login: jest.fn(),
}));

const meMock = jest.mocked(fetchMe);

const loginMock = jest.mocked(login);

const account: AuthUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "chanhee@example.com",
  displayName: "김찬희",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const password = "a".repeat(15);

let client: QueryClient;

beforeEach(() => {
  mockRouter.replace.mockClear();

  meMock.mockReset().mockResolvedValue(null);

  loginMock.mockReset().mockResolvedValue(account);

  client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });
});

afterEach(() => {
  cleanup();

  client.clear();

  jest.useRealTimers();
});

function setup() {
  const user = userEvent.setup();

  render(
    <QueryClientProvider client={client}>
      <LoginView />
    </QueryClientProvider>,
  );

  return user;
}

async function setupGuest() {
  const user = setup();

  const email = await screen.findByRole("textbox", {
    name: "이메일",
  });

  const pw = screen.getByLabelText("비밀번호");

  const button = screen.getByRole("button", {
    name: "로그인",
  });

  async function fill() {
    await user.type(email, "ChanHee@Example.COM");

    await user.type(pw, password);
  }

  return {
    user,
    email,
    pw,
    button,
    fill,
  };
}

async function expectRedirect() {
  await waitFor(() => {
    expect(mockRouter.replace).toHaveBeenCalledWith("/frames");
  });

  expect(mockRouter.replace).toHaveBeenCalledTimes(1);

  expect(screen.queryByLabelText("이메일")).not.toBeInTheDocument();
}

describe("LoginView", () => {
  test("인증 조회 중에는 폼을 숨기고 비로그인이 확인되면 표시한다", async () => {
    const pending = Promise.withResolvers<AuthUser | null>();

    meMock.mockReturnValueOnce(pending.promise);

    setup();

    expect(screen.getByRole("status")).toHaveTextContent(
      "로그인 상태를 확인하고 있어요.",
    );

    expect(screen.queryByLabelText("이메일")).not.toBeInTheDocument();

    pending.resolve(null);

    expect(await screen.findByLabelText("이메일")).toBeVisible();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  test("최초 인증 조회 실패 후 다시 시도하면 로그인 폼이 복구된다", async () => {
    const pending = Promise.withResolvers<AuthUser | null>();

    meMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockReturnValueOnce(pending.promise);

    const user = setup();

    const alert = await screen.findByRole("alert");

    expect(alert).toHaveTextContent("로그인 상태를 확인하지");

    expect(screen.queryByLabelText("이메일")).not.toBeInTheDocument();

    await user.click(
      within(alert).getByRole("button", {
        name: "다시 시도",
      }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "로그인 상태를 확인하고 있어요.",
    );

    pending.resolve(null);

    expect(await screen.findByLabelText("이메일")).toBeVisible();

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    expect(meMock).toHaveBeenCalledTimes(2);

    expect(loginMock).not.toHaveBeenCalled();
  });

  test("캐시가 있는 상태에서 인증 재시도 중에는 확인 버튼을 잠근다", async () => {
    client.setQueryData(authQueryKey, account);

    const pending = Promise.withResolvers<AuthUser | null>();

    meMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockReturnValueOnce(pending.promise);

    const user = setup();

    await user.click(
      await screen.findByRole("button", {
        name: "다시 시도",
      }),
    );

    const busy = await screen.findByRole("button", {
      name: "확인 중...",
    });

    expect(busy).toBeDisabled();

    await user.click(busy);

    expect(meMock).toHaveBeenCalledTimes(2);

    expect(mockRouter.replace).not.toHaveBeenCalled();

    pending.resolve(null);

    expect(await screen.findByLabelText("이메일")).toBeVisible();
  });

  test("로그인한 사용자는 폼 없이 상품 목록으로 이동한다", async () => {
    meMock.mockResolvedValueOnce(account);

    setup();

    await expectRedirect();

    expect(loginMock).not.toHaveBeenCalled();
  });

  test("필수 입력란, 자동 완성 속성, 상품 목록과 회원가입 링크를 표시한다", async () => {
    const { email, pw, button } = await setupGuest();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "로그인",
      }),
    ).toBeVisible();

    expect(
      screen.getByRole("link", {
        name: "Frame Market",
      }),
    ).toHaveAttribute("href", "/frames");

    expect(
      screen.getByRole("link", {
        name: "회원가입",
      }),
    ).toHaveAttribute("href", "/signup");

    expect(email).toBeRequired();

    expect(email).toHaveAttribute("type", "email");

    expect(email).toHaveAttribute("autocomplete", "username");

    expect(pw).toBeRequired();

    expect(pw).toHaveAttribute("type", "password");

    expect(pw).toHaveAttribute("autocomplete", "current-password");

    expect(button).toBeEnabled();
  });

  test("빈 폼의 오류를 각 입력칸에 연결하고 첫 오류로 포커스를 옮긴다", async () => {
    const { user, email, pw, button } = await setupGuest();

    await user.click(button);

    expect(screen.getAllByRole("alert")).toHaveLength(2);

    expect(email).toHaveFocus();

    expect(email).toHaveAttribute("aria-invalid", "true");

    expect(email).toHaveAccessibleDescription(
      "올바른 이메일 주소를 입력해주세요.",
    );

    expect(pw).toHaveAttribute("aria-invalid", "true");

    expect(pw).toHaveAccessibleDescription(
      "비밀번호를 1~128자로 입력해주세요.",
    );

    await user.type(email, account.email);

    expect(email).toHaveAttribute("aria-invalid", "false");

    expect(email).not.toHaveAttribute("aria-describedby");

    await user.click(button);

    expect(pw).toHaveFocus();

    expect(loginMock).not.toHaveBeenCalled();
  });

  test("Tab으로 비밀번호 칸에 이동하고 Enter로 로그인한다", async () => {
    const { user, email, pw } = await setupGuest();

    await user.type(email, "ChanHee@Example.COM");

    await user.tab();

    expect(pw).toHaveFocus();

    await user.type(pw, password);

    await user.keyboard("{Enter}");

    await expectRedirect();

    expect(loginMock).toHaveBeenCalledTimes(1);

    expect(loginMock.mock.calls[0][0]).toEqual({
      email: account.email,
      password,
    });
  });

  test("로그인 처리 중 입력과 중복 클릭을 막는다", async () => {
    const pending = Promise.withResolvers<AuthUser>();

    loginMock.mockReturnValueOnce(pending.promise);

    const { user, fill, email, pw, button } = await setupGuest();

    await fill();

    await user.click(button);

    const busy = await screen.findByRole("button", {
      name: "로그인 중...",
    });

    expect(busy).toBeDisabled();

    expect(email).toHaveAttribute("readonly");

    expect(pw).toHaveAttribute("readonly");

    await user.click(busy);

    expect(loginMock).toHaveBeenCalledTimes(1);

    expect(mockRouter.replace).not.toHaveBeenCalled();

    pending.resolve(account);

    await expectRedirect();
  });

  test("401 오류를 표시하고 비밀번호만 수정해 다시 로그인할 수 있다", async () => {
    const error = new ApiError(
      401,
      "로그인 정보가 틀렸어요.",
      "INVALID_CREDENTIALS",
    );

    loginMock.mockRejectedValueOnce(error);

    const { user, fill, pw, button } = await setupGuest();

    await fill();

    await user.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent(error.message);

    expect(mockRouter.replace).not.toHaveBeenCalled();

    await user.clear(pw);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await user.type(pw, "new-password");

    await user.click(button);

    await expectRedirect();

    expect(loginMock).toHaveBeenCalledTimes(2);
  });

  test("통신 오류 후 입력값을 유지하고 재시도를 허용한다", async () => {
    loginMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const { user, fill, email, pw, button } = await setupGuest();

    await fill();

    await user.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "연결 상태를 확인해 주세요.",
    );

    expect(email).toHaveValue("ChanHee@Example.COM");

    expect(pw).not.toHaveAttribute("readonly");

    expect(button).toBeEnabled();

    await user.click(button);

    await expectRedirect();

    expect(loginMock).toHaveBeenCalledTimes(2);
  });

  test.each([
    {
      status: 429,
      code: "AUTH_RATE_LIMITED",
      seconds: 30,
    },
    {
      status: 503,
      code: "AUTH_RATE_LIMIT_UNAVAILABLE",
      seconds: 3,
    },
  ])(
    "$status 대기 시간이 끝나면 로그인 버튼을 다시 활성화한다",
    async ({ status, code, seconds }) => {
      const { user, fill, button } = await setupGuest();

      await fill();

      jest.useFakeTimers({
        doNotFake: ["setTimeout", "clearTimeout"],
      });

      const error = new ApiError(
        status,
        "잠시 후 다시 시도해 주세요.",
        code,
        seconds,
      );

      loginMock.mockRejectedValueOnce(error);

      await user.click(button);

      expect(await screen.findByRole("alert")).toHaveTextContent(error.message);

      expect(button).toHaveAccessibleName(seconds + "초 후 다시 시도");

      expect(button).toBeDisabled();

      act(() => {
        jest.advanceTimersByTime((seconds - 1) * 1000);
      });

      expect(button).toHaveAccessibleName("1초 후 다시 시도");

      await user.click(button);

      expect(loginMock).toHaveBeenCalledTimes(1);

      act(() => {
        jest.advanceTimersByTime(1000);
      });

      expect(button).toHaveAccessibleName("로그인");

      expect(button).toBeEnabled();
    },
  );
});
