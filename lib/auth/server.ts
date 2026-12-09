/**
 * The active auth provider, server side. To switch providers, add lib/auth/providers/<name>/
 * implementing ServerAuthProvider and AuthUI, then change this line and the one in ui.ts.
 */
import { clerkServer } from "./providers/clerk/server";
import type { ServerAuthProvider } from "./types";

export const authServer: ServerAuthProvider = clerkServer;
