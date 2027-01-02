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

import { usePathname } from "next/navigation";

import Header from "@/components/Header";

import { fetchMe, logout } from "@/features/auth/models/auth.api";

import type { AuthUser } from "@/features/auth/models/auth.schema";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
}));

jest.mock("@/features/auth/models/auth.api", () => ({
  fetchMe: jest.fn(),
  logout: jest.fn(),
}));

const pathMock = jest.mocked(usePathname);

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
  pathMock.mockReset();

  meMock.mockReset().mockResolvedValue(null);

  logoutMock.mockReset().mockResolvedValue(undefined);

  client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
        staleTime: 30_000,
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
});

function setup(path = "/") {
  pathMock.mockReturnValue(path);

  const { rerender } = render(<Header />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });

  return function setPath(nextPath: string) {
    pathMock.mockReturnValue(nextPath);

    rerender(<Header />);
  };
}

async function guestMenu(path = "/") {
  setup(path);

  const header = screen.getByRole("banner");

  const nav = within(header).getByRole("navigation", {
    name: "주요 메뉴",
  });

  const menu = within(nav);

  await menu.findByRole("link", {
    name: "로그인",
  });

  return menu;
}

describe("Header", () => {
  test.each(["/login", "/signup"])(
    "%s에서는 헤더를 숨기고 헤더에서 인증 조회를 시작하지 않는다",
    (path) => {
      setup(path);

      expect(screen.queryByRole("banner")).not.toBeInTheDocument();

      expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

      expect(meMock).not.toHaveBeenCalled();
    },
  );

  test("주요 메뉴의 로고와 각 링크가 올바른 경로를 가리킨다", async () => {
    const menu = await guestMenu();

    const links = [
      ["Frame Market", "/frames"],
      ["프레임 둘러보기", "/frames"],
      ["사진 편집기", "/"],
      ["로그인", "/login"],
      ["회원가입", "/signup"],
    ] as const;

    for (const [name, href] of links) {
      expect(menu.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  });

  test.each([
    {
      path: "/",
      name: "사진 편집기",
    },
    {
      path: "/frames",
      name: "프레임 둘러보기",
    },
  ])(
    "$path에서는 $name 링크만 현재 페이지로 표시한다",
    async ({ path, name }) => {
      const menu = await guestMenu(path);

      expect(
        menu.getByRole("link", {
          current: "page",
        }),
      ).toHaveAccessibleName(name);
    },
  );

  test("프레임 상세에서는 목록과 편집기 모두 현재 페이지로 표시하지 않는다", async () => {
    const menu = await guestMenu(
      "/frames/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    );

    expect(
      menu.queryByRole("link", {
        current: "page",
      }),
    ).not.toBeInTheDocument();
  });

  test("Tab 키로 로고부터 회원가입까지 순서대로 이동한다", async () => {
    const user = userEvent.setup();

    const menu = await guestMenu();

    for (const name of [
      "Frame Market",
      "프레임 둘러보기",
      "사진 편집기",
      "로그인",
      "회원가입",
    ]) {
      await user.tab();

      expect(menu.getByRole("link", { name })).toHaveFocus();
    }
  });

  test("같은 경로에서는 재조회하지 않고 경로가 바뀌면 새 인증 상태를 반영한다", async () => {
    meMock.mockResolvedValueOnce(null).mockResolvedValueOnce(account);

    const setPath = setup("/");

    await screen.findByRole("link", {
      name: "로그인",
    });

    setPath("/");

    expect(meMock).toHaveBeenCalledTimes(1);

    setPath("/frames");

    expect(await screen.findByText("김찬희님")).toBeVisible();

    expect(meMock).toHaveBeenCalledTimes(2);

    expect(
      screen.queryByRole("link", {
        name: "로그인",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("link", {
        current: "page",
      }),
    ).toHaveAccessibleName("프레임 둘러보기");
  });

  test("경로 변경 전에 시작한 인증 조회가 늦게 끝나도 새 화면을 덮어쓰지 않는다", async () => {
    const pending = Promise.withResolvers<AuthUser | null>();

    meMock.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(null);

    const setPath = setup("/");

    const signal = meMock.mock.calls[0][0];

    expect(signal?.aborted).toBe(false);

    setPath("/frames");

    await screen.findByRole("link", {
      name: "로그인",
    });

    expect(signal?.aborted).toBe(true);

    await act(async () => {
      pending.resolve(account);

      await pending.promise;
    });

    expect(
      screen.getByRole("link", {
        name: "로그인",
      }),
    ).toBeVisible();

    expect(screen.queryByText("김찬희님")).not.toBeInTheDocument();
  });

  test("다른 페이지로 이동하면 이전 로그아웃 오류는 사라지고 로그인 상태는 유지된다", async () => {
    const user = userEvent.setup();

    meMock.mockResolvedValue(account);

    logoutMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const setPath = setup("/");

    await user.click(
      await screen.findByRole("button", {
        name: "로그아웃",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "로그아웃하지 못했어요.",
    );

    setPath("/frames");

    await waitFor(() => {
      expect(meMock).toHaveBeenCalledTimes(3);

      expect(client.isFetching()).toBe(0);
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    expect(screen.getByText("김찬희님")).toBeVisible();

    expect(
      screen.getByRole("button", {
        name: "로그아웃",
      }),
    ).toBeEnabled();

    expect(logoutMock).toHaveBeenCalledTimes(1);
  });
});
