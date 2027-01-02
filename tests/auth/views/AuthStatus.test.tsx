import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import { act, cleanup, render, screen } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { fetchMe, logout } from "@/features/auth/models/auth.api";

import type { AuthUser } from "@/features/auth/models/auth.schema";

import AuthStatus from "@/features/auth/views/AuthStatus";

jest.mock("@/features/auth/models/auth.api", () => ({
  fetchMe: jest.fn(),
  logout: jest.fn(),
}));

const meMock = jest.mocked(fetchMe);

const logoutMock = jest.mocked(logout);

const account: AuthUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "chanhee@example.com",
  displayName: "김찬희",
  createdAt: "2026-01-01T00:00:00.000Z",
};

let client: QueryClient;

beforeEach(() => {
  meMock.mockReset().mockResolvedValue(account);

  logoutMock.mockReset().mockResolvedValue(undefined);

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

  focusManager.setFocused(undefined);
});

function setup() {
  const user = userEvent.setup();

  render(
    <QueryClientProvider client={client}>
      <AuthStatus />
    </QueryClientProvider>,
  );

  return user;
}

async function setupMember() {
  const user = setup();

  const button = await screen.findByRole("button", {
    name: "로그아웃",
  });

  return {
    user,
    button,
  };
}

async function expectGuest() {
  const login = await screen.findByRole("link", {
    name: "로그인",
  });

  const signup = screen.getByRole("link", {
    name: "회원가입",
  });

  expect(login).toBeVisible();

  expect(signup).toBeVisible();

  expect(screen.queryByRole("button")).not.toBeInTheDocument();

  expect(screen.queryByText("김찬희님")).not.toBeInTheDocument();

  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  return {
    login,
    signup,
  };
}

function returnToTab() {
  act(() => {
    focusManager.setFocused(false);

    focusManager.setFocused(true);
  });
}

describe("AuthStatus", () => {
  test("첫 조회가 끝나기 전에는 확인 중 안내만 표시한다", async () => {
    const pending = Promise.withResolvers<AuthUser | null>();

    meMock.mockReturnValueOnce(pending.promise);

    setup();

    expect(screen.getByRole("status")).toHaveTextContent("확인 중…");

    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    expect(screen.queryByRole("button")).not.toBeInTheDocument();

    pending.resolve(null);

    await expectGuest();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("비로그인 상태에서 Tab으로 로그인과 회원가입 링크를 탐색한다", async () => {
    meMock.mockResolvedValueOnce(null);

    const user = setup();

    const { login, signup } = await expectGuest();

    expect(login).toHaveAttribute("href", "/login");

    expect(signup).toHaveAttribute("href", "/signup");

    await user.tab();

    expect(login).toHaveFocus();

    await user.tab();

    expect(signup).toHaveFocus();
  });

  test("로그인 상태에서는 표시명과 로그아웃 버튼을 보여준다", async () => {
    const { button } = await setupMember();

    expect(screen.getByText("김찬희님")).toHaveAttribute(
      "title",
      account.displayName,
    );

    expect(button).toBeEnabled();

    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("최초 조회에 실패하면 재확인 버튼으로 로그인 상태를 복구한다", async () => {
    const pending = Promise.withResolvers<AuthUser | null>();

    meMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockReturnValueOnce(pending.promise);

    const user = setup();

    const retry = await screen.findByRole("button", {
      name: "로그인 상태 재확인",
    });

    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    await user.click(retry);

    expect(await screen.findByRole("status")).toHaveTextContent("확인 중…");

    pending.resolve(account);

    expect(
      await screen.findByRole("button", {
        name: "로그아웃",
      }),
    ).toBeEnabled();

    expect(meMock).toHaveBeenCalledTimes(2);

    expect(logoutMock).not.toHaveBeenCalled();
  });

  test("로그아웃 처리 중 중복 클릭을 막고 성공하면 비로그인 메뉴로 전환한다", async () => {
    const pending = Promise.withResolvers<void>();

    logoutMock.mockReturnValueOnce(pending.promise);

    const { user, button } = await setupMember();

    await user.click(button);

    const busy = await screen.findByRole("button", {
      name: "로그아웃 중…",
    });

    expect(busy).toBeDisabled();

    expect(screen.getByText("김찬희님")).toBeVisible();

    await user.click(busy);

    pending.resolve();

    await expectGuest();

    expect(logoutMock).toHaveBeenCalledTimes(1);
  });

  test("로그아웃 실패 후 세션이 유지되면 안내를 표시하고 재시도를 허용한다", async () => {
    const { user, button } = await setupMember();

    logoutMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await user.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "로그아웃하지 못했어요. 다시 시도해 주세요.",
    );

    expect(meMock).toHaveBeenCalledTimes(2);

    expect(screen.getByText("김찬희님")).toBeVisible();

    const retry = await screen.findByRole("button", {
      name: "로그아웃",
    });

    expect(retry).toBeEnabled();

    await user.click(retry);

    await expectGuest();

    expect(logoutMock).toHaveBeenCalledTimes(2);
  });

  test("로그아웃 응답이 없어도 세션 만료가 확인되면 비로그인 메뉴를 표시한다", async () => {
    const { user, button } = await setupMember();

    logoutMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    meMock.mockResolvedValueOnce(null);

    await user.click(button);

    await expectGuest();

    expect(meMock).toHaveBeenCalledTimes(2);

    expect(logoutMock).toHaveBeenCalledTimes(1);
  });

  test("로그아웃과 세션 조회가 모두 실패하면 재확인을 우선하고 중복 클릭을 막는다", async () => {
    const { user, button } = await setupMember();

    const pending = Promise.withResolvers<AuthUser | null>();

    logoutMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    meMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockReturnValueOnce(pending.promise);

    await user.click(button);

    const retry = await screen.findByRole("button", {
      name: "로그인 상태 재확인",
    });

    expect(screen.queryByText("김찬희님")).not.toBeInTheDocument();

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    await user.click(retry);

    const busy = await screen.findByRole("button", {
      name: "확인 중…",
    });

    expect(busy).toBeDisabled();

    await user.click(busy);

    pending.resolve(null);

    await expectGuest();

    expect(meMock).toHaveBeenCalledTimes(3);

    expect(logoutMock).toHaveBeenCalledTimes(1);
  });

  test("탭으로 돌아왔을 때 세션이 만료됐다면 비로그인 메뉴로 바뀐다", async () => {
    await setupMember();

    meMock.mockResolvedValueOnce(null);

    returnToTab();

    await expectGuest();

    expect(meMock).toHaveBeenCalledTimes(2);

    expect(logoutMock).not.toHaveBeenCalled();
  });

  test("탭으로 돌아왔을 때 계정이 바뀌었다면 새 표시명으로 교체한다", async () => {
    await setupMember();

    meMock.mockResolvedValueOnce({
      ...account,
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      email: "b@example.com",
      displayName: "사용자 B",
    });

    returnToTab();

    expect(await screen.findByText("사용자 B님")).toHaveAttribute(
      "title",
      "사용자 B",
    );

    expect(screen.queryByText("김찬희님")).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "로그아웃",
      }),
    ).toBeEnabled();
  });
});
