import { auth, clerkClient, clerkMiddleware } from "@clerk/nextjs/server";
import { AUTH_ROUTES } from "../../policy";
import type { AuthSession, AuthUser, ServerAuthProvider } from "../../types";

async function getUser(userId: string): Promise<AuthUser> {
  const u = await (await clerkClient()).users.getUser(userId);
  return {
    id: u.id,
    emails: u.emailAddresses.map((e) => ({ address: e.emailAddress, verified: e.verification?.status === "verified" })),
  };
}

export const clerkServer: ServerAuthProvider = {
  currentUserId: async () => (await auth()).userId,
  middleware: (handler) =>
    clerkMiddleware(async (auth, req) => {
      const a = await auth();
      const session: AuthSession = {
        userId: a.userId,
        getUser: async () => (a.userId ? getUser(a.userId) : null),
        signInRedirect: (returnTo) => a.redirectToSignIn({ returnBackUrl: returnTo }),
      };
      return (await handler(session, req)) ?? undefined;
    }, { signInUrl: AUTH_ROUTES.signIn, signUpUrl: AUTH_ROUTES.signUp }),
};
