import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from "@testing-library/react";

import type { PropsWithChildren } from "react";

import { useSignupController } from "@/features/auth/controllers/useSignupController";

import { signup } from "@/features/auth/models/auth.api";

import type { AuthUser, SignupField } from "@/features/auth/models/auth.schema";

import { ApiError } from "@/lib/api-client";

jest.mock("@/features/auth/models/auth.api", () => ({
  signup: jest.fn(),
}));

const signupMock = jest.mocked(signup);

const user: AuthUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "chanhee@example.com",
  displayName: "가입 완료 사용자",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const password = "a".repeat(15);

const valid = {
  email: "ChanHee@Example.COM",
  displayName: "  김찬희  ",
  password,
  passwordConfirm: password,
};

const fields = [
  { name: "email", type: "email" },
  { name: "displayName", type: "text" },
  { name: "password", type: "password" },
  { name: "passwordConfirm", type: "password" },
] as const;

let client: QueryClient;

beforeEach(() => {
  signupMock.mockReset();

  signupMock.mockRejectedValue(new Error("예상하지 않은 가입 요청"));

  client = new QueryClient({
    defaultOptions: {
      mutations: {
        retry: 1,
        retryDelay: 0,
      },
    },
  });
});

afterEach(() => {
  cleanup();

  client.clear();

  jest.useRealTimers();
});

function Wrapper({ children }: PropsWithChildren) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function setup(overrides: Partial<typeof valid> = {}) {
  const { result } = renderHook(useSignupController, {
    wrapper: Wrapper,
  });

  let submitted: Promise<void>;

  const { getByRole, getByLabelText } = render(
    <form
      aria-label="회원가입"
      noValidate
      onSubmit={(event) => {
        submitted = result.current.handleSubmit(event);
      }}
    >
      {fields.map(({ name, type }) => (
        <input
          key={name}
          name={name}
          aria-label={name}
          type={type}
          onChange={() => result.current.clearError(name)}
        />
      ))}
    </form>,
  );

  const form = getByRole("form");

  const input = (name: SignupField) => getByLabelText(name);

  const send = () => fireEvent.submit(form);

  function change(name: SignupField, value: string) {
    fireEvent.change(input(name), {
      target: { value },
    });
  }

  function fill(values: typeof valid) {
    for (const { name } of fields) {
      change(name, values[name]);
    }
  }

  async function submit() {
    await act(async () => {
      send();

      await submitted;
    });
  }

  fill({
    ...valid,
    ...overrides,
  });

  return {
    result,
    form,
    input,
    change,
    fill,
    send,
    submit,
  };
}

describe("useSignupController", () => {
  test("처음에는 오류, 가입 결과, 대기 시간이 없다", () => {
    const { result } = renderHook(useSignupController, {
      wrapper: Wrapper,
    });

    expect(result.current).toMatchObject({
      errors: {},
      message: "",
      joinedName: null,
      seconds: 0,
      isPending: false,
    });
  });

  test("첫 오류에 포커스를 두고 수정한 항목의 오류만 지운다", async () => {
    const { result, input, change, submit } = setup({
      email: "bad",
      displayName: "김",
    });

    await submit();

    expect(signupMock).not.toHaveBeenCalled();

    expect(input("email")).toHaveFocus();

    expect(result.current.errors.email?.[0]).toBeTruthy();

    change("email", user.email);

    expect(result.current.errors.email).toBeUndefined();

    expect(result.current.errors.displayName?.[0]).toBeTruthy();
  });

  test("비밀번호가 다르면 확인 칸에 포커스를 둔다", async () => {
    const { result, input, submit } = setup({
      passwordConfirm: "different",
    });

    await submit();

    expect(signupMock).not.toHaveBeenCalled();

    expect(input("passwordConfirm")).toHaveFocus();

    expect(result.current.errors.passwordConfirm).toContain(
      "비밀번호가 일치하지 않아요.",
    );
  });

  test("비밀번호를 수정하면 비밀번호와 확인 칸의 오류를 함께 지운다", async () => {
    const { result, change, submit } = setup({
      password: "short",
    });

    await submit();

    expect(result.current.errors.password?.[0]).toBeTruthy();

    expect(result.current.errors.passwordConfirm?.[0]).toBeTruthy();

    change("password", password);

    expect(result.current.errors.password).toBeUndefined();

    expect(result.current.errors.passwordConfirm).toBeUndefined();
  });

  test("허용하지 않은 항목이 있으면 폼 오류를 표시하고 전송하지 않는다", async () => {
    const { result, form, submit } = setup();

    const extra = document.createElement("input");

    extra.name = "extra";

    form.append(extra);

    await submit();

    expect(signupMock).not.toHaveBeenCalled();

    expect(result.current.message).toBe("입력 항목을 확인해 주세요.");
  });

  test("정규화된 세 필드만 전송하고 성공하면 서버 표시명을 저장하고 폼을 비운다", async () => {
    signupMock.mockResolvedValueOnce(user);

    const { result, input, submit, fill } = setup();

    await submit();

    expect(signupMock.mock.calls[0][0]).toStrictEqual({
      email: user.email,
      displayName: "김찬희",
      password,
    });

    expect(result.current.joinedName).toBe(user.displayName);

    for (const { name } of fields) {
      expect(input(name)).toHaveValue("");
    }

    fill(valid);

    await submit();

    expect(signupMock).toHaveBeenCalledTimes(1);
  });

  test("같은 순간의 연속 제출과 처리 중 재제출을 막는다", async () => {
    const pending = Promise.withResolvers<AuthUser>();

    signupMock.mockReturnValue(pending.promise);

    const { result, send } = setup();

    act(() => {
      send();
      send();
    });

    await waitFor(() => {
      expect(result.current.isPending).toBe(true);
    });

    send();

    expect(signupMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(user);

      await pending.promise;
    });

    await waitFor(() => {
      expect(result.current.joinedName).toBe(user.displayName);
    });

    expect(result.current.isPending).toBe(false);

    expect(signupMock).toHaveBeenCalledTimes(1);
  });

  test("중복 이메일은 이메일 칸에만 표시하고 입력하면 지운다", async () => {
    signupMock.mockRejectedValueOnce(
      new ApiError(409, "중복", "EMAIL_ALREADY_EXISTS"),
    );

    const { result, change, submit } = setup();

    await submit();

    expect(result.current.errors).toEqual({
      email: ["이미 사용 중인 이메일이에요."],
    });

    expect(result.current.message).toBe("");

    change("email", "new@example.com");

    expect(result.current.errors.email).toBeUndefined();
  });

  test("통신 실패 후 입력을 보존하고 사용자가 다시 제출하면 성공한다", async () => {
    signupMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(user);

    const { result, input, submit } = setup();

    await submit();

    expect(signupMock).toHaveBeenCalledTimes(1);

    expect(result.current.joinedName).toBeNull();

    expect(result.current.message).toBe(
      "가입 결과를 확인하지 못했어요. 연결 상태를 확인해 주세요.",
    );

    expect(input("email")).toHaveValue(valid.email);

    await submit();

    expect(signupMock).toHaveBeenCalledTimes(2);

    expect(result.current.message).toBe("");

    expect(result.current.joinedName).toBe(user.displayName);
  });

  test("일반 API 오류는 대기 없이 안내하고 입력 시 메시지를 지운다", async () => {
    signupMock.mockRejectedValueOnce(new ApiError(500, "서버 오류"));

    const { result, change, submit } = setup();

    await submit();

    expect(result.current.message).toBe("서버 오류");

    expect(result.current.seconds).toBe(0);

    change("displayName", "수정한 이름");

    expect(result.current.message).toBe("");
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
    "$status 대기 중에는 재제출을 막고 만료 후 허용한다",
    async ({ status, code, seconds }) => {
      jest.useFakeTimers({ now: 0 });

      const error = new ApiError(
        status,
        "잠시 후 다시 시도해 주세요.",
        code,
        seconds,
      );

      signupMock.mockRejectedValueOnce(error).mockResolvedValueOnce(user);

      const { result, change, submit } = setup();

      await submit();

      expect(result.current.seconds).toBe(seconds);

      change("displayName", "수정한 이름");

      expect(result.current.message).toBe(error.message);

      act(() => {
        jest.advanceTimersByTime(seconds * 1000 - 1);
      });

      await submit();

      expect(signupMock).toHaveBeenCalledTimes(1);

      act(() => {
        jest.advanceTimersByTime(1);
      });

      expect(result.current.seconds).toBe(0);

      await submit();

      expect(signupMock).toHaveBeenCalledTimes(2);

      expect(result.current.joinedName).toBe(user.displayName);
    },
  );
});
