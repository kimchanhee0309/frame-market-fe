import type { QueryClient } from "@tanstack/react-query";

import { createTestQueryClient } from "../../helpers/createTestQueryClient";
import { createQueryWrapper } from "../../helpers/createQueryWrapper";

import { act, cleanup, render, screen } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { signup } from "@/features/auth/models/auth.api";

import type { AuthUser } from "@/features/auth/models/auth.schema";

import SignupView from "@/features/auth/views/SignupView";

import { ApiError } from "@/lib/api-client";

jest.mock("@/features/auth/models/auth.api", () => ({
  signup: jest.fn(),
}));

const signupMock = jest.mocked(signup);

const password = "a".repeat(15);

const account: AuthUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "chanhee@example.com",
  displayName: "찬희",
  createdAt: "2026-01-01T00:00:00.000Z",
};

let client: QueryClient;

beforeEach(() => {
  signupMock.mockReset().mockResolvedValue(account);

  client = createTestQueryClient();
});

afterEach(() => {
  cleanup();

  client.clear();

  jest.useRealTimers();
});

function setup() {
  const user = userEvent.setup();

  render(<SignupView />, {
    wrapper: createQueryWrapper(client),
  });

  const email = screen.getByRole("textbox", {
    name: /^이메일/,
  });

  const displayName = screen.getByRole("textbox", {
    name: /^표시명/,
  });

  const passwordInput = screen.getByLabelText(/^비밀번호/, {
    selector: 'input[name="password"]',
  });

  const confirmInput = screen.getByLabelText(/^비밀번호 확인/);

  const button = screen.getByRole("button", {
    name: "회원가입",
  });

  const inputs = [email, displayName, passwordInput, confirmInput];

  async function fill(confirmation = password) {
    await user.type(email, "ChanHee@Example.COM");

    await user.type(displayName, "김찬희");

    await user.type(passwordInput, password);

    await user.type(confirmInput, confirmation);
  }

  return {
    user,
    email,
    displayName,
    passwordInput,
    confirmInput,
    button,
    inputs,
    fill,
  };
}

describe("SignupView", () => {
  test("가입 폼의 필수 항목과 자동 완성 속성, 상품 목록 링크를 표시한다", () => {
    const { inputs, email, displayName, passwordInput, confirmInput, button } =
      setup();

    expect(
      screen.getByRole("heading", {
        name: "회원가입",
        level: 1,
      }),
    ).toBeVisible();

    expect(
      screen.getByRole("link", {
        name: "Frame Market",
      }),
    ).toHaveAttribute("href", "/frames");

    for (const input of inputs) {
      expect(input).toBeRequired();

      expect(input).toHaveAttribute("aria-invalid", "false");
    }

    expect(email).toHaveAttribute("type", "email");

    expect(email).toHaveAttribute("autocomplete", "email");

    expect(displayName).toHaveAttribute("autocomplete", "nickname");

    for (const input of [passwordInput, confirmInput]) {
      expect(input).toHaveAttribute("type", "password");

      expect(input).toHaveAttribute("autocomplete", "new-password");
    }

    expect(button).toBeEnabled();

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("Tab 키로 이메일부터 제출 버튼까지 순서대로 이동한다", async () => {
    const { user, email, displayName, passwordInput, confirmInput, button } =
      setup();

    await user.click(email);

    for (const next of [displayName, passwordInput, confirmInput, button]) {
      await user.tab();

      expect(next).toHaveFocus();
    }
  });

  test("빈 폼을 제출하면 오류를 입력칸에 연결하고 수정한 항목만 해제한다", async () => {
    const { user, email, inputs, button } = setup();

    await user.click(button);

    expect(signupMock).not.toHaveBeenCalled();

    expect(email).toHaveFocus();

    expect(screen.getAllByRole("alert")).toHaveLength(4);

    for (const input of inputs) {
      expect(input).toHaveAttribute("aria-invalid", "true");

      expect(input).toHaveAccessibleDescription();
    }

    expect(email).toHaveAccessibleDescription(
      "올바른 이메일 주소를 입력해주세요.",
    );

    await user.type(email, account.email);

    expect(email).toHaveAttribute("aria-invalid", "false");

    expect(email).not.toHaveAttribute("aria-describedby");

    expect(screen.getAllByRole("alert")).toHaveLength(3);
  });

  test("비밀번호 불일치 시 확인 칸으로 이동하고 원래 비밀번호를 고치면 오류가 사라진다", async () => {
    const { user, fill, passwordInput, confirmInput, button } = setup();

    await fill(password + "b");

    await user.click(button);

    expect(confirmInput).toHaveFocus();

    expect(confirmInput).toHaveAccessibleDescription(
      "비밀번호가 일치하지 않아요.",
    );

    expect(signupMock).not.toHaveBeenCalled();

    await user.type(passwordInput, "b");

    expect(confirmInput).toHaveAttribute("aria-invalid", "false");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("가입 처리 중 입력을 잠그고 중복 클릭을 막는다", async () => {
    const pending = Promise.withResolvers<AuthUser>();

    signupMock.mockReturnValueOnce(pending.promise);

    const { user, fill, inputs, button } = setup();

    await fill();

    await user.click(button);

    const busy = await screen.findByRole("button", {
      name: "가입 처리 중...",
    });

    expect(busy).toBeDisabled();

    for (const input of inputs) {
      expect(input).toHaveAttribute("readonly");
    }

    await user.click(busy);

    expect(signupMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(account);

      await pending.promise;
    });

    expect(await screen.findByRole("status")).toBeVisible();
  });

  test("Enter로 가입하면 폼 대신 서버 표시명과 로그인 링크를 보여준다", async () => {
    const { user, fill } = setup();

    await fill();

    await user.keyboard("{Enter}");

    const status = await screen.findByRole("status");

    expect(status).toHaveTextContent("가입이 완료됐어요!");

    expect(status).toHaveTextContent("찬희님, 환영해요.");

    expect(
      screen.getByRole("link", {
        name: "로그인하기",
      }),
    ).toHaveAttribute("href", "/login");

    expect(screen.queryByLabelText(/^이메일/)).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", {
        name: "회원가입",
      }),
    ).not.toBeInTheDocument();

    expect(signupMock).toHaveBeenCalledTimes(1);
  });

  test("이메일 중복 오류를 표시하고 이메일만 수정해 다시 가입할 수 있다", async () => {
    signupMock
      .mockRejectedValueOnce(new ApiError(409, "중복", "EMAIL_ALREADY_EXISTS"))
      .mockResolvedValueOnce({
        ...account,
        email: "new@example.com",
      });

    const { user, fill, email, button } = setup();

    await fill();

    await user.click(button);

    const message = "이미 사용 중인 이메일이에요.";

    expect(await screen.findByRole("alert")).toHaveTextContent(message);

    expect(email).toHaveAccessibleDescription(message);

    await user.clear(email);

    await user.type(email, "new@example.com");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await user.click(button);

    expect(await screen.findByRole("status")).toBeVisible();

    expect(signupMock).toHaveBeenCalledTimes(2);

    expect(signupMock.mock.calls[1][0].email).toBe("new@example.com");
  });

  test("네트워크 오류 후 입력값을 유지하고 재시도를 허용한다", async () => {
    signupMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const { user, fill, displayName, button } = setup();

    await fill();

    await user.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "연결 상태를 확인해 주세요.",
    );

    expect(displayName).toHaveValue("김찬희");

    expect(displayName).not.toHaveAttribute("readonly");

    expect(button).toBeEnabled();

    await user.click(button);

    expect(await screen.findByRole("status")).toBeVisible();

    expect(signupMock).toHaveBeenCalledTimes(2);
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
    "$status 대기 중에는 남은 시간을 표시하고 만료되면 버튼을 활성화한다",
    async ({ status, code, seconds }) => {
      const { user, fill, button } = setup();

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

      signupMock.mockRejectedValueOnce(error);

      await user.click(button);

      expect(await screen.findByRole("alert")).toHaveTextContent(error.message);

      expect(button).toHaveAccessibleName(seconds + "초 후 다시 시도");

      expect(button).toBeDisabled();

      act(() => {
        jest.advanceTimersByTime((seconds - 1) * 1000);
      });

      expect(button).toHaveAccessibleName("1초 후 다시 시도");

      await user.click(button);

      expect(signupMock).toHaveBeenCalledTimes(1);

      act(() => {
        jest.advanceTimersByTime(1000);
      });

      expect(button).toHaveAccessibleName("회원가입");

      expect(button).toBeEnabled();
    },
  );
});
