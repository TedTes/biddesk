/** The active auth provider, UI side. Keep in step with server.ts. */
import { clerkUI } from "./providers/clerk/ui";
import type { AuthUI } from "./types";

export const { Provider: AuthProvider, UserMenu, SignInView, SignUpView }: AuthUI = clerkUI;
