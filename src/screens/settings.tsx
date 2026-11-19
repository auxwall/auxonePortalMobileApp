import React, { useState } from "react";
import { useWorkspace } from "../core/workspace";
import { CompanySettings } from "./company-settings";
import { Linking } from "react-native";
import { usePortal, notify } from "../core/state";
import { VERSION, can, isAdmin } from "../core/types";
import {
  Button,
  Card,
  Caption,
  Heading,
  Person,
  Screen,
  Txt,
  external,
} from "../components/ui";
export function SettingsScreen() {
  const ctx = usePortal();
  const { workspace, disconnect } = useWorkspace();
  const [company, setCompany] = useState(false);
  return (
    <Screen title="Settings">
      <Card>
        <Person person={ctx.user ?? {}} />
        <Caption label="Department" value={ctx.user?.department} />
        <Caption label="Email" value={ctx.user?.email} />
        <Caption label="Access" value={ctx.user?.role} />
        <Txt muted>
          App v{VERSION} · {workspace?.timezone}
        </Txt>
      </Card>
      <Card>
        <Heading>Phone notifications</Heading>
        <Txt>
          Receive assignments, mentions, work updates and support alerts.
        </Txt>
        <Txt>{ctx.alerts.status}</Txt>
        <Button
          label={ctx.alerts.busy ? "Checking alerts…" : "Enable phone alerts"}
          disabled={ctx.alerts.busy}
          onPress={() => void ctx.alerts.start(true)}
          icon="notifications-outline"
        />
        <Button
          secondary
          label="Turn off phone alerts"
          disabled={ctx.alerts.busy}
          onPress={() => void ctx.alerts.stop(true)}
        />
        <Button
          secondary
          label="Phone sound & notification settings"
          onPress={() => void Linking.openSettings()}
        />
        {isAdmin(ctx.user) && can(ctx.user, "users") && (
          <Button
            secondary
            label="Company phone notification setup"
            onPress={() => void external(ctx.api.base + "mobile-setup.php")}
          />
        )}
        <Txt muted>
          Sound and lock-screen details follow your phone notification settings.
          Test a new alert after installing this build.
        </Txt>
      </Card>
      <Button
        secondary
        label="Change password"
        onPress={() => ctx.form("password")}
      />
      <Button
        secondary
        label="Full screen"
        onPress={() => ctx.setFullScreen(true)}
      />
      <Button
        secondary
        label="Open web portal"
        onPress={() => void external(ctx.api.base.toString())}
      />
      {!!workspace?.privacy_url && (
        <Button
          secondary
          label="Privacy policy"
          onPress={() => void external(workspace.privacy_url)}
        />
      )}
      <Card>
        <Heading>{workspace?.portal_name}</Heading>
        <Txt>{workspace?.company_name}</Txt>
        <Txt muted>
          This app connects directly to your company’s independent installation.
          GPS is requested only for check-in and check-out.
        </Txt>
      </Card>
      <Card>
        <Heading>Company connection</Heading>
        <Txt selectable>{workspace?.portal_url}</Txt>
        <Button
          secondary
          label="Connect another company"
          onPress={() => {
            void (async () => {
              try {
                await ctx.signOut();
                await disconnect();
              } catch (error) {
                notify((error as Error).message);
              }
            })();
          }}
        />
      </Card>
      {!!ctx.user?.company_admin && (
        <>
          <Button
            secondary
            label={
              company ? "Close company settings" : "Customize company settings"
            }
            onPress={() => setCompany((v) => !v)}
          />
          {company && <CompanySettings />}
        </>
      )}
      <Button
        danger
        label="Sign out"
        onPress={() => void ctx.signOut().catch((e) => notify(e.message))}
      />
    </Screen>
  );
}
