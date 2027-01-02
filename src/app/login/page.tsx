import type { Metadata } from "next";

import LoginView from "@/features/auth/views/LoginView";

export const metadata: Metadata = {
  title: "로그인 | Frame Market",
};

export default function LoginPage() {
  return <LoginView />;
}
