import type { Metadata } from "next";

import LoginForms from "@/components/login-forms";

export const metadata: Metadata = { title: "Login · NiveshGhar" };

export default function LoginPage() {
  return <LoginForms />;
}
