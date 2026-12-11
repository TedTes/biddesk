"use client";

import { UserButton, useUser } from "@clerk/nextjs";
import { useRef } from "react";

const ShieldIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

/**
 * Avatar menu (with a Privacy link next to Manage account and Sign out) and the user's name.
 * The name opens and closes the same menu by pressing Clerk's avatar button. Clerk may also close
 * the menu on its own a moment after a press outside it (the name counts as outside), so when the
 * menu was open we only press the button if it is still open shortly after.
 */
export default function ClerkUserMenu() {
  const { user } = useUser();
  const box = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const trigger = () => box.current?.querySelector<HTMLButtonElement>("button");
  const isOpen = () => trigger()?.getAttribute("aria-expanded") === "true";
  const name = user?.fullName || user?.firstName || user?.primaryEmailAddress?.emailAddress.split("@")[0] || "";
  return (
    <div className="usermenu" ref={box}>
      <UserButton>
        <UserButton.MenuItems>
          <UserButton.Link label="Privacy" labelIcon={<ShieldIcon />} href="/privacy" />
        </UserButton.MenuItems>
      </UserButton>
      {name && (
        <button
          type="button"
          className="username"
          aria-label={`Account menu for ${name}`}
          onPointerDownCapture={() => (wasOpen.current = isOpen())}
          onClick={() => {
            if (!wasOpen.current) return trigger()?.click();
            setTimeout(() => isOpen() && trigger()?.click(), 120);
          }}
        >
          {name}
        </button>
      )}
    </div>
  );
}
