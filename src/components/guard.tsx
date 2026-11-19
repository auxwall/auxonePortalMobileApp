import React from "react";
import { Redirect } from "expo-router";
import { usePortal } from "../core/state";
import { can, isAdmin } from "../core/types";
import { ErrorBox, Screen } from "./ui";
export function Guard({
  area,
  admin = false,
  children,
}: {
  area?: string;
  admin?: boolean;
  children: React.ReactNode;
}) {
  const { user } = usePortal();
  if (!user) return <Redirect href="/" />;
  if ((area && !can(user, area)) || (admin && !isAdmin(user)))
    return (
      <Screen title="Access">
        <ErrorBox error="This area is not available for your account." />
      </Screen>
    );
  // Remount protected screens across account/role changes, including inactive
  // stack entries, so a different account never inherits another user's data.
  return (
    <React.Fragment key={`${user.id}:${user.role}:${user.base_role ?? ""}`}>
      {children}
    </React.Fragment>
  );
}
