import type { Metadata } from "next";

import LoginForms from "@/components/login-forms";

export const metadata: Metadata = { title: "Login", robots: { index: false, follow: true } };

export default function LoginPage() {
  return <LoginForms />;
}
