import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "이메일은 254자 이내로 입력해 주세요.")
  .pipe(z.email("올바른 이메일 주소를 입력해주세요."));

const password = z
  .string()
  .normalize("NFC")
  .refine((value) => !/\p{Cs}/u.test(value), "올바른 문자를 입력해주세요.");

function hasLength(value: string, min: number, max: number) {
  const length = Array.from(value).length;

  return length >= min && length <= max;
}

export const signupSchema = z.strictObject({
  email,

  displayName: z
    .string()
    .trim()
    .normalize("NFC")
    .refine(
      (value) => hasLength(value, 2, 20),
      "표시명은 2~20자로 입력해주세요.",
    )
    .refine(
      (value) => !/[\p{Cc}\p{Cs}]/u.test(value),
      "표시명에 사용할 수 없는 문자입니다.",
    ),

  password: password
    .refine(
      (value) => hasLength(value, 15, 128),
      "비밀번호는 15~128자로 입력해주세요.",
    )
    .refine(
      (value) => /\S/u.test(value),
      "공백만으로 비밀번호를 만들 수 없습니다.",
    ),
});

export const loginSchema = z.strictObject({
  email,

  password: password.refine(
    (value) => hasLength(value, 1, 128),
    "비밀번호를 1~128자로 입력해주세요.",
  ),
});

export const authResponseSchema = z.object({
  user: z.object({
    id: z.uuid(),
    email: z.email(),
    displayName: z.string(),
    createdAt: z.iso.datetime(),
  }),
});

export const signupFormSchema = signupSchema
  .extend({
    passwordConfirm: password.min(1, "비밀번호를 한 번 더 입력해 주세요."),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    path: ["passwordConfirm"],
    message: "비밀번호가 일치하지 않아요.",
  });

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AuthUser = z.infer<typeof authResponseSchema>["user"];
export type SignupField = keyof z.infer<typeof signupFormSchema>;
