import React, { useState, useEffect } from "react";
import { router } from "expo-router";
import { usePortal, useResource, confirmAction } from "../core/state";
import { Row, str, num, list, isAdmin } from "../core/types";
import { localTime } from "../core/domain";
import {
  Button,
  Caption,
  Card,
  Checkbox,
  Chip,
  Empty,
  ErrorBox,
  Field,
  Heading,
  Loading,
  Pager,
  Screen,
  Select,
  Txt,
} from "../components/ui";
import { ApiError } from "../core/api";
export function CustomerLinkScreen({ id }: { id: number }) {
  const ctx = usePortal();
  const [query, setQuery] = useState(""),
    [q, setQ] = useState(""),
    [selected, setSelected] = useState<Row | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(query), 250);
    return () => clearTimeout(t);
  }, [query]);
  const res = useResource(
    () =>
      ctx.api.call("api_v22.php", "ticket_customer_options", { params: { q } }),
    q,
    false,
  );
  const link = async () => {
    if (busy || !selected) return;
    if (
      !(await confirmAction(
        "Link this existing customer?",
        `${selected.company ?? selected.name} (${selected.email}) will be able to view this ticket and its conversation.`,
      ))
    )
      return;
    setBusy(true);
    try {
      await ctx.api.call("api_v22.php", "ticket_customer_attach", {
        body: { ticket_id: id, customer_id: num(selected.id) },
      });
      ctx.refresh();
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen title="Link existing customer">
      <Field
        label="Search company, contact or email"
        value={query}
        onChangeText={setQuery}
      />
      {(res.error || error) && (
        <ErrorBox error={res.error || error} retry={res.reload} />
      )}{" "}
      {res.loading && !res.data && <Loading />}
      {list(res.data?.customers).map((c) => (
        <Card key={c.id} onPress={() => setSelected(c)}>
          <Checkbox
            label={str(c.company, c.name)}
            value={selected?.id === c.id}
            onChange={() => setSelected(c)}
          />
          <Txt>{str(c.name)}</Txt>
          <Txt>{str(c.email)}</Txt>
        </Card>
      ))}
      <Button
        label="Link customer"
        disabled={busy || !selected}
        onPress={() => void link()}
      />
    </Screen>
  );
}
export function TrackerEmailScreen({ id }: { id: number }) {
  const { api, user } = usePortal();
  const options = useResource(
    () => api.call("api_v270.php", "manual_options", { params: { id } }),
    "mail" + id,
    false,
  );
  const [kind, setKind] = useState("renewal"),
    [note, setNote] = useState(""),
    [preview, setPreview] = useState<Row | null>(null),
    [token, setToken] = useState(""),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState(""),
    [finished, setFinished] = useState(false),
    [checking, setChecking] = useState(false);
  const invalidate = () => {
    setToken("");
    setPreview(null);
    setResult("");
  };
  const prepare = async () => {
    if (busy || finished || checking) return;
    setBusy(true);
    invalidate();
    try {
      const r = await api.call("api_v270.php", "manual_preview", {
        body: { id, kind, note },
      });
      setToken(str(r.request_token, ""));
      setPreview(r.message);
    } catch (e) {
      setResult((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    if (busy || !token || finished) return;
    setBusy(true);
    setChecking(true);
    try {
      const r = await api.call("api_v270.php", "manual_send", {
        body: { id, request_token: token },
      });
      setResult(str(r.message));
      setChecking(r.status === "sending");
      setFinished(
        ["sent", "failed", "uncertain", "cancelled"].includes(r.status),
      );
    } catch (e) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        setChecking(false);
        invalidate();
        setResult(e.message);
      } else
        setResult(
          "Delivery could not be confirmed. Check this same request again before starting another email.",
        );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen title="Send customer email">
      {!isAdmin(user) ? (
        <ErrorBox error="Administrator access required." />
      ) : (
        <>
          {options.error && (
            <ErrorBox error={options.error} retry={options.reload} />
          )}
          <Card>
            <Select
              label="Email type"
              value={kind}
              options={[
                { value: "renewal", label: "Service renewal" },
                { value: "payment", label: "Payment reminder" },
              ]}
              disabled={busy || finished || checking}
              onChange={(v) => {
                setKind(v);
                invalidate();
              }}
            />
            <Field
              label="Optional customer message"
              value={note}
              onChangeText={(v) => {
                setNote(v);
                invalidate();
              }}
              multiline
              maxLength={2000}
              editable={!busy && !finished && !checking}
            />
            <Txt muted>
              Support is copied. Review the recipient and message before
              sending.
            </Txt>
            <Button
              label="Preview email"
              onPress={() => void prepare()}
              disabled={busy || finished || checking}
            />
          </Card>
          {preview && (
            <Card testID="email-preview">
              <Heading>Email preview</Heading>
              <Caption
                label="To"
                value={
                  Array.isArray(preview.to) ? preview.to.join(", ") : preview.to
                }
              />
              <Caption
                label="CC"
                value={
                  Array.isArray(preview.cc) ? preview.cc.join(", ") : preview.cc
                }
              />
              <Caption label="Subject" value={preview.subject} />
              <Txt selectable>{str(preview.text, "")}</Txt>
              <Button
                label={
                  finished
                    ? "Delivery checked"
                    : checking
                      ? "Check same email request"
                      : "Send email now"
                }
                onPress={() => void send()}
                disabled={busy || finished || !token}
              />
            </Card>
          )}
          {result && (
            <Card>
              <Txt selectable>{result}</Txt>
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
export function AttendanceDayScreen({
  user,
  date,
}: {
  user: number;
  date: string;
}) {
  const ctx = usePortal();
  const [page, setPage] = useState(1);
  const res = useResource(
    () =>
      ctx.api.call("api_v21.php", "attendance_day", {
        params: { user_id: user, date, history_page: page },
      }),
    JSON.stringify([user, date, page]),
    false,
  );
  const r = res.data;
  return (
    <Screen
      title="Attendance time history"
      onRefresh={res.reload}
      refreshing={res.refreshing}
    >
      {res.error && <ErrorBox error={res.error} retry={res.reload} />}{" "}
      {r && (
        <>
          <Heading>
            {str(r.employee?.name)} · {date}
          </Heading>
          {list(r.visits).map((v) => (
            <Card key={v.id}>
              <Caption label="Project" value={v.project_name} />
              <Caption
                label="Check in · company time"
                value={v.local_in ?? localTime(v.check_in)}
              />
              <Caption
                label="Check out · company time"
                value={v.local_out ?? localTime(v.check_out)}
              />
              {v.edited && <Chip value="Edited" />}
              {r.can_edit === true && (
                <Button
                  secondary
                  label="Edit recorded times"
                  onPress={() =>
                    ctx.form("attendance-edit", {
                      ...v,
                      check_in: v.local_in,
                      check_out: v.local_out,
                      still_open: !v.check_out,
                    })
                  }
                />
              )}
            </Card>
          ))}
          <Heading>Correction history</Heading>
          {!list(r.history).length && (
            <Empty text="No time corrections recorded." />
          )}
          {list(r.history).map((e) => (
            <Card key={e.id}>
              <Caption label="Edited by" value={e.editor_name} />
              <Caption label="Reason" value={e.reason} />
              <Caption
                label="Before"
                value={`${localTime(e.old_check_in)} → ${localTime(e.old_check_out)}`}
              />
              <Caption
                label="After"
                value={`${localTime(e.new_check_in)} → ${localTime(e.new_check_out)}`}
              />
              <Txt>{localTime(e.created_at)}</Txt>
            </Card>
          ))}
          <Pager
            data={{
              count: r.history_count,
              page: r.history_page,
              pages: r.history_pages,
            }}
            page={page}
            onPage={setPage}
          />
        </>
      )}
    </Screen>
  );
}
