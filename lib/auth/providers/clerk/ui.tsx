import { ClerkProvider, SignIn, SignUp, UserButton } from "@clerk/nextjs";
import type { ReactNode } from "react";
import { AUTH_ROUTES } from "../../policy";
import type { AuthUI } from "../../types";

export const clerkUI: AuthUI = {
  Provider: ({ children }: { children: ReactNode }) => (
    <ClerkProvider
      signInUrl={AUTH_ROUTES.signIn}
      signUpUrl={AUTH_ROUTES.signUp}
      signInFallbackRedirectUrl={AUTH_ROUTES.afterSignIn}
      signUpFallbackRedirectUrl={AUTH_ROUTES.afterSignIn}
    >
      {children}
    </ClerkProvider>
  ),
  UserMenu: () => <UserButton />,
  SignInView: () => <SignIn />,
  SignUpView: () => <SignUp />,
};
