"use client";

import { UserButton, useUser } from "@clerk/nextjs";

/** Avatar menu with the user's name underneath. */
export default function ClerkUserMenu() {
  const { user } = useUser();
  const name = user?.fullName || user?.firstName || user?.primaryEmailAddress?.emailAddress.split("@")[0] || "";
  return (
    <div className="usermenu">
      <UserButton />
      {name && <span className="username">{name}</span>}
    </div>
  );
}
