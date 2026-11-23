"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import Loader from "@/components/loader";
import SignInForm from "@/components/sign-in-form";
import SignUpForm from "@/components/sign-up-form";
import { authClient } from "@/lib/auth-client";
import { afterLogin } from "@/lib/login-redirect";
import { replaceParams } from "@/lib/url-params";

/** Sign in first: most people who press "Login" already have an account. */
export default function LoginForms({ signUp = false }: { signUp?: boolean }) {
  const [showSignIn, setShowSignInState] = useState(!signUp);
  // `?mode=signup` in the URL, so a link can open the sign-up form and a refresh keeps it.
  const setShowSignIn = (next: boolean) => {
    setShowSignInState(next);
    replaceParams({ mode: next ? null : "signup" });
  };
  const router = useRouter();
  const { data: session } = authClient.useSession();
  // Already signed in (an old tab, a bookmarked /login): go where the login would have led.
  useEffect(() => {
    if (session) router.replace(afterLogin());
  }, [session, router]);

  if (session) return <Loader />;
  return showSignIn ? (
    <SignInForm onSwitchToSignUp={() => setShowSignIn(false)} />
  ) : (
    <SignUpForm onSwitchToSignIn={() => setShowSignIn(true)} />
  );
}
