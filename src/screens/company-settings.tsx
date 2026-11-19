import React, { useState } from "react";
import { View } from "react-native";
import { usePortal, useResource } from "../core/state";
import { useWorkspace } from "../core/workspace";
import { Workspace } from "../core/connection";
import { Row, MENU } from "../core/types";
import {
  Button,
  Card,
  Checkbox,
  ErrorBox,
  Field,
  Heading,
  Loading,
  Select,
  Txt,
  choices,
} from "../components/ui";
import { pickCompanyLogo } from "../services/device";
export function CompanySettings() {
  const ctx = usePortal(),
    connection = useWorkspace();
  const resource = useResource(
    () => ctx.api.call("workspace_api.php", "settings"),
    "company-settings",
    false,
  );
  return (
    <>
      {resource.loading ? (
        <Loading />
      ) : resource.error ? (
        <ErrorBox error={resource.error} retry={() => void resource.reload()} />
      ) : resource.data?.settings ? (
        <CompanyForm
          key={resource.data.settings.version}
          initial={resource.data.settings}
          reload={() => void resource.reload()}
          apply={async (s) => {
            await connection.update(s as Workspace);
            ctx.refresh();
          }}
        />
      ) : null}
    </>
  );
}
function CompanyForm({
  initial,
  reload,
  apply,
}: {
  initial: Row;
  reload: () => void;
  apply: (s: Row) => Promise<void>;
}) {
  const { api } = usePortal();
  const [draft, setDraft] = useState<Row>(initial),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState("");
  const change = (key: string, value: any) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSaved("");
  };
  const smtp = (key: string, value: any) =>
    setDraft((prev) => ({ ...prev, smtp: { ...prev.smtp, [key]: value } }));
  const fields = (items: [string, string][], multiline = false) =>
    items.map(([key, label]) => (
      <Field
        key={key}
        label={label}
        value={String(draft[key] ?? "")}
        onChangeText={(v) => change(key, v)}
        multiline={multiline}
        autoCapitalize="none"
      />
    ));
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const keys = [
        "company_name",
        "portal_name",
        "tagline",
        "welcome_title",
        "welcome_text",
        "primary_color",
        "density",
        "website_url",
        "privacy_url",
        "support_email",
        "support_phone",
        "address",
        "timezone",
        "currency",
        "services_text",
        "email_footer",
        "staff_emails",
        "customer_registration",
        "modules",
        "android_package",
        "ios_bundle",
        "android_store_url",
        "ios_store_url",
      ];
      const body: Row = { version: draft.version };
      for (const k of keys) body[k] = draft[k];
      for (const k of ["day_target", "week_target", "month_target"])
        body[k] = Number(draft[k]);
      const { password_saved, ...mail } = draft.smtp;
      void password_saved;
      body.smtp = mail;
      if (password) body.smtp.password = password;
      const r = await api.call("workspace_api.php", "save", { body });
      setDraft(r.settings);
      setPassword("");
      await apply(r.workspace);
      setSaved("Company settings saved.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const logo = async () => {
    setBusy(true);
    setError("");
    try {
      const data = await pickCompanyLogo();
      if (!data) return;
      const r = await api.call("workspace_api.php", "logo_upload", {
        body: { version: draft.version, data },
      });
      setDraft(r.settings);
      await apply(r.workspace);
      setSaved("Company logo saved.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 14 }}>
      <Card>
        <Heading>Company and appearance</Heading>
        {fields([
          ["company_name", "Company name"],
          ["portal_name", "Portal name"],
          ["tagline", "Tagline"],
          ["primary_color", "Primary colour (for example #245E79)"],
          ["welcome_title", "Dashboard heading"],
          ["welcome_text", "Dashboard introduction"],
        ])}
        <Select
          label="Spacing"
          value={draft.density}
          options={choices(["comfortable", "compact"])}
          onChange={(v) => change("density", v)}
        />
        <Button
          secondary
          label="Upload company logo"
          disabled={busy}
          onPress={() => void logo()}
        />
        <Txt muted>PNG or JPG, up to 1 MB.</Txt>
      </Card>
      <Card>
        <Heading>Business preferences</Heading>
        {fields([
          ["website_url", "Company website URL"],
          ["privacy_url", "Privacy policy URL"],
          ["support_email", "Support email"],
          ["support_phone", "Support phone"],
          ["address", "Company address"],
          ["timezone", "Timezone (for example Europe/London)"],
          ["currency", "Currency (for example USD)"],
        ])}
        {(["day", "week", "month"] as const).map((k) => (
          <Field
            key={k}
            label={
              k === "day"
                ? "Daily target hours"
                : k === "week"
                  ? "Weekly target hours"
                  : "Monthly target hours"
            }
            value={String(draft[k + "_target"])}
            keyboardType="decimal-pad"
            onChangeText={(v) => change(k + "_target", v)}
          />
        ))}
      </Card>
      <Card>
        <Heading>Services and email content</Heading>
        {fields(
          [
            ["services_text", "Services (Group: service, service)"],
            ["email_footer", "Email footer text"],
          ],
          true,
        )}
        {fields([
          ["staff_emails", "Staff notification emails, separated by commas"],
        ])}
      </Card>
      <Card>
        <Heading>Portal areas</Heading>
        <Txt muted>
          Tickets, user administration and Trash remain available to the company
          administrator. Customers can access only their own linked tickets and
          Tracker records.
        </Txt>
        {MENU.filter(
          (m) => !["tickets", "users", "trash", "settings"].includes(m.key),
        ).map((m) => (
          <Checkbox
            key={m.key}
            label={m.name}
            value={draft.modules.includes(m.key)}
            onChange={(v) =>
              change(
                "modules",
                v
                  ? [...draft.modules, m.key]
                  : draft.modules.filter((x: string) => x !== m.key),
              )
            }
          />
        ))}
        <Checkbox
          label="Allow customer registration"
          value={draft.customer_registration}
          onChange={(v) => change("customer_registration", v)}
        />
      </Card>
      <Card>
        <Heading>Outgoing email (SMTP)</Heading>
        <Checkbox
          label="Enable outgoing email"
          value={draft.smtp.enabled}
          onChange={(v) => smtp("enabled", v)}
        />
        {[
          ["host", "SMTP host"],
          ["username", "SMTP username"],
          ["from_email", "From email"],
          ["from_name", "From name"],
        ].map(([k, label]) => (
          <Field
            key={k}
            label={label}
            value={draft.smtp[k]}
            onChangeText={(v) => smtp(k, v)}
            autoCapitalize="none"
          />
        ))}
        <Select
          label="TLS mode"
          value={draft.smtp.encryption}
          options={[
            { value: "ssl", label: "SSL / 465" },
            { value: "tls", label: "STARTTLS / 587" },
          ]}
          onChange={(v) => {
            setDraft((prev) => ({
              ...prev,
              smtp: {
                ...prev.smtp,
                encryption: v,
                port: v === "ssl" ? 465 : 587,
              },
            }));
          }}
        />
        <Field
          label="New SMTP password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Txt muted>
          {draft.smtp.password_saved
            ? "A password is saved. Leave blank to keep it."
            : "No SMTP password is saved."}
        </Txt>
        <Checkbox
          label="Clear saved SMTP password"
          value={!!draft.smtp.clear_password}
          onChange={(v) => smtp("clear_password", v)}
        />
      </Card>
      <Card>
        <Heading>Your mobile builds</Heading>
        {fields([
          ["android_package", "Android application ID"],
          ["ios_bundle", "iOS bundle ID"],
          ["android_store_url", "Google Play URL"],
          ["ios_store_url", "App Store URL"],
        ])}
        <Txt muted>
          These must match your own app builds and Firebase project. Updating a
          setting does not rebuild or publish the app.
        </Txt>
      </Card>
      {!!error && <ErrorBox error={error} retry={reload} />}{" "}
      {!!saved && <Txt>{saved}</Txt>}
      <Button
        label={busy ? "Saving…" : "Save company settings"}
        disabled={busy}
        onPress={() => void save()}
      />
    </View>
  );
}
