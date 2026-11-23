import type { Metadata } from "next";

import LoginForms from "@/components/login-forms";
import { firstParam } from "@/lib/url-params";

export const metadata: Metadata = { title: "Login", robots: { index: false, follow: true } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string | string[] }> }) {
  return <LoginForms signUp={firstParam((await searchParams).mode) === "signup"} />;
}
