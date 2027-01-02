import { z } from "zod";

import {
  authResponseSchema,
  loginSchema,
  signupFormSchema,
  signupSchema,
} from "@/features/auth/models/auth.schema";

const login = {
  email: "chanhee@example.com",
  password: "a".repeat(24),
};

const signup = {
  ...login,
  displayName: "김찬희",
};

const form = {
  ...signup,
  passwordConfirm: signup.password,
};

describe("이메일", () => {
  test("회원가입과 로그인 모두 앞뒤 공백을 제거하고 소문자로 변환한다", () => {
    const email = "  ChanHee@Example.COM  ";

    expect(
      signupSchema.parse({
        ...signup,
        email,
      }).email,
    ).toBe(login.email);

    expect(
      loginSchema.parse({
        ...login,
        email,
      }).email,
    ).toBe(login.email);
  });

  test.each<[number, boolean]>([
    [253, true],
    [254, true],
    [255, false],
  ])("%i자 이메일의 허용 여부는 %s", (length, valid) => {
    const domain = ["a".repeat(63), "b".repeat(63), "c".repeat(60), "com"].join(
      ".",
    );

    const email = "x".repeat(length - domain.length - 1) + "@" + domain;

    expect(email).toHaveLength(length);

    expect(
      signupSchema.safeParse({
        ...signup,
        email,
      }).success,
    ).toBe(valid);

    expect(
      loginSchema.safeParse({
        ...login,
        email,
      }).success,
    ).toBe(valid);
  });

  test.each(["", "   ", "chanhee", "a@@example.com", "a b@example.com"])(
    "잘못된 이메일 %p을 거부한다",
    (email) => {
      expect(
        signupSchema.safeParse({
          ...signup,
          email,
        }).success,
      ).toBe(false);

      expect(
        loginSchema.safeParse({
          ...login,
          email,
        }).success,
      ).toBe(false);
    },
  );
});

describe("표시명", () => {
  test.each<[number, boolean]>([
    [1, false],
    [2, true],
    [3, true],
    [19, true],
    [20, true],
    [21, false],
  ])("%i자 표시명의 허용 여부는 %s", (length, valid) => {
    const displayName = "가".repeat(length);

    expect(
      signupSchema.safeParse({
        ...signup,
        displayName,
      }).success,
    ).toBe(valid);
  });

  test("앞뒤 공백을 제거하고 분해된 한글을 NFC로 정규화한다", () => {
    const displayName = "  김찬희  ".normalize("NFD");

    expect(
      signupSchema.parse({
        ...signup,
        displayName,
      }).displayName,
    ).toBe("김찬희");
  });

  test.each(["   ", " 가 ", "김\n찬희", "김\uD800희", "📷"])(
    "잘못된 표시명 %p을 거부한다",
    (displayName) => {
      expect(
        signupSchema.safeParse({
          ...signup,
          displayName,
        }).success,
      ).toBe(false);
    },
  );

  test("카메라 이모지 20개를 20자로 계산한다", () => {
    const displayName = "📷".repeat(20);

    expect(
      signupSchema.safeParse({
        ...signup,
        displayName,
      }).success,
    ).toBe(true);
  });
});

describe("비밀번호", () => {
  test.each<[number, boolean, boolean]>([
    // 길이, 회원가입 허용, 로그인 허용
    [0, false, false],
    [1, false, true],
    [2, false, true],
    [14, false, true],
    [15, true, true],
    [16, true, true],
    [127, true, true],
    [128, true, true],
    [129, false, false],
  ])(
    "%i자 비밀번호의 가입·로그인 조건을 구분한다",
    (length, signupOk, loginOk) => {
      const password = "a".repeat(length);

      expect(
        signupSchema.safeParse({
          ...signup,
          password,
        }).success,
      ).toBe(signupOk);

      expect(
        loginSchema.safeParse({
          ...login,
          password,
        }).success,
      ).toBe(loginOk);
    },
  );

  test("공백만 15자인 비밀번호로 가입할 수 없다", () => {
    const password = " ".repeat(15);

    expect(
      signupSchema.safeParse({
        ...signup,
        password,
      }).success,
    ).toBe(false);
  });

  test("비밀번호의 앞뒤 공백은 유지한다", () => {
    const password = "  " + login.password + "  ";

    expect(
      signupSchema.parse({
        ...signup,
        password,
      }).password,
    ).toBe(password);

    expect(
      loginSchema.parse({
        ...login,
        password,
      }).password,
    ).toBe(password);
  });

  test.each([123456789, null, undefined, "a".repeat(24) + "\uD800"])(
    "잘못된 비밀번호 입력을 거부한다 (사례 %#)",
    (password) => {
      expect(
        signupSchema.safeParse({
          ...signup,
          password,
        }).success,
      ).toBe(false);

      expect(
        loginSchema.safeParse({
          ...login,
          password,
        }).success,
      ).toBe(false);
    },
  );

  test("NFC 정규화 후 14자인 비밀번호는 가입을 거부한다", () => {
    const password = "가".repeat(14).normalize("NFD");

    expect(
      signupSchema.safeParse({
        ...signup,
        password,
      }).success,
    ).toBe(false);
  });
});

describe("회원가입 폼과 API 입력", () => {
  test("비밀번호와 확인 값은 NFC 정규화 후 비교한다", () => {
    const password = "가".repeat(24);

    const result = signupFormSchema.parse({
      ...signup,
      password,
      passwordConfirm: password.normalize("NFD"),
    });

    expect(result.passwordConfirm).toBe(password);
  });

  test.each(["", "b".repeat(24), undefined])(
    "비밀번호 확인 오류를 passwordConfirm에 연결한다 (사례 %#)",
    (passwordConfirm) => {
      const result = signupFormSchema.safeParse({
        ...form,
        passwordConfirm,
      });

      if (result.success) {
        throw new Error("잘못된 확인 값이 허용됐습니다.");
      }

      const { fieldErrors } = z.flattenError(result.error);

      expect(fieldErrors.passwordConfirm?.length).toBeGreaterThan(0);

      expect(fieldErrors.password).toBeUndefined();
    },
  );

  test("비밀번호 확인 값은 폼에서만 허용한다", () => {
    expect(signupFormSchema.safeParse(form).success).toBe(true);

    expect(signupSchema.safeParse(form).success).toBe(false);
  });

  test("회원가입과 로그인 요청 모두 추가 필드를 거부한다", () => {
    expect(
      signupSchema.safeParse({
        ...signup,
        role: "ADMIN",
      }).success,
    ).toBe(false);

    expect(
      loginSchema.safeParse({
        ...login,
        role: "ADMIN",
      }).success,
    ).toBe(false);
  });
});

describe("인증 API 응답", () => {
  const user = {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    email: signup.email,
    displayName: signup.displayName,
    createdAt: "2026-01-01T00:00:00.000Z",
  };

  test("정상 사용자 정보를 파싱한다", () => {
    expect(authResponseSchema.parse({ user })).toEqual({ user });
  });

  test.each([
    { id: "invalid-id" },
    { email: "invalid-email" },
    { displayName: null },
    { createdAt: "2026-01-01" },
  ])("잘못된 사용자 필드 %p를 거부한다", (invalid) => {
    const result = authResponseSchema.safeParse({
      user: {
        ...user,
        ...invalid,
      },
    });

    expect(result.success).toBe(false);
  });

  test("user가 없는 응답을 거부한다", () => {
    expect(authResponseSchema.safeParse({}).success).toBe(false);
  });
});
