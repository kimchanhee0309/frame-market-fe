import type { Metadata } from "next";
import SignupView from "@/features/auth/views/SignupView";

export const metadata: Metadata = {
  title: "회원가입 | Frame Market",
};

export default function SignupPage() {
  return <SignupView />;
}
