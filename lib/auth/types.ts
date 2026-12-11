import type { NextMiddleware, NextRequest } from "next/server";
import type { ComponentType, ReactNode } from "react";

/**
 * The contract every auth provider implements. App code depends only on these types
 * (through lib/auth/server and lib/auth/ui), never on a provider SDK.
 */

export interface AuthUser {
  id: string;
  emails: { address: string; verified: boolean }[];
}

/** What the middleware knows about the current request. */
export interface AuthSession {
  userId: string | null;
  /** Fetches the full user; may cost a call to the provider, so call it only when needed. */
  getUser(): Promise<AuthUser | null>;
  /** Response that sends the visitor to sign in and back to returnTo afterwards. */
  signInRedirect(returnTo: string): Response;
}

export type AuthHandler = (session: AuthSession, req: NextRequest) => Promise<Response | void> | Response | void;

/** Server side: wraps the app's access rules in the provider's middleware. */
export interface ServerAuthProvider {
  middleware(handler: AuthHandler): NextMiddleware;
  /** The signed-in user's id in a server component, or null. */
  currentUserId(): Promise<string | null>;
}

/** UI side: the pieces pages render. */
export interface AuthUI {
  /** Wraps the whole app (session context, scripts). */
  Provider: ComponentType<{ children: ReactNode }>;
  /** Account menu with sign-out and the user's name, for signed-in pages. */
  UserMenu: ComponentType;
  SignInView: ComponentType;
  SignUpView: ComponentType;
}
