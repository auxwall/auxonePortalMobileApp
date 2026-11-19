import React, { useState } from "react";
import { View, Pressable } from "react-native";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { usePortal, useResource, confirmAction, notify } from "../core/state";
import { Row, str, num, list, entityArea } from "../core/types";
import {
  calendarGrid,
  calendarLink,
  dubaiDay,
  localTime,
} from "../core/domain";
import {
  Button,
  Card,
  C,
  Caption,
  Chip,
  Empty,
  ErrorBox,
  Field,
  Heading,
  Loading,
  S,
  Screen,
  SmallLink,
  Txt,
  external,
} from "../components/ui";
export function CalendarScreen({ initial = {} }: { initial?: Row }) {
  const ctx = usePortal();
  const [month, setMonth] = useState(
      str(initial.from, dubaiDay()).slice(0, 7) + "-01",
    ),
    [day, setDay] = useState<string | null>(null);
  const grid = calendarGrid(month);
  const res = useResource(
    () =>
      ctx.api.call("api_v270.php", "calendar", {
        params: {
          from: [grid[0], str(initial.from, grid[0])].sort()[0],
          to: [grid[41], str(initial.to, grid[41])].sort().at(-1),
          include_completed: "1",
        },
      }),
    JSON.stringify([month, initial]),
  );
  const move = (n: number) => {
    const d = new Date(month + "T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(d.toISOString().slice(0, 10));
    setDay(null);
  };
  const items = list(res.data?.items).filter(
    (e) =>
      (!initial.from || e.date >= initial.from) &&
      (!initial.to || e.date <= initial.to) &&
      (!initial.kind ||
        initial.kind !== "billing" ||
        ["bill", "amc", "payment"].includes(e.kind)),
  );
  const shown = day ? items.filter((e) => e.date === day) : items;
  return (
    <Screen title="Calendar" onRefresh={res.reload} refreshing={res.refreshing}>
      <Card>
        <View style={[S.row, { justifyContent: "space-between" }]}>
          <Button
            secondary
            label="Previous month"
            icon="chevron-back"
            onPress={() => move(-1)}
          />
          <Heading>
            {new Intl.DateTimeFormat("en", {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            }).format(new Date(month + "T00:00:00Z"))}
          </Heading>
          <Button
            secondary
            label="Next month"
            icon="chevron-forward"
            onPress={() => move(1)}
          />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <Txt
              key={i}
              muted
              style={{ width: "14.285%", textAlign: "center", padding: 8 }}
            >
              {d}
            </Txt>
          ))}
          {grid.map((date) => (
            <Pressable
              key={date}
              accessibilityRole="button"
              accessibilityLabel={`Calendar ${date}`}
              onPress={() => setDay(date)}
              style={{
                width: "14.285%",
                minHeight: 46,
                padding: 7,
                alignItems: "center",
                backgroundColor: day === date ? C.pale : undefined,
                borderWidth: date === dubaiDay() ? 1 : 0,
                borderColor: C.gold,
                borderRadius: 10,
              }}
            >
              <Txt
                style={{
                  color:
                    date.slice(0, 7) === month.slice(0, 7) ? C.ink : C.muted,
                  fontWeight: day === date ? "800" : "500",
                }}
              >
                {Number(date.slice(-2))}
              </Txt>
              <View
                style={{
                  height: 4,
                  width: 4,
                  borderRadius: 3,
                  backgroundColor: items.some((e) => e.date === date)
                    ? C.gold
                    : "transparent",
                }}
              />
            </Pressable>
          ))}
        </View>
        {day && (
          <SmallLink onPress={() => setDay(null)}>Show all dates</SmallLink>
        )}
      </Card>
      <Button
        label="Add reminder"
        icon="add"
        onPress={() => ctx.form("calendar", { event_date: day ?? dubaiDay() })}
      />
      <Button
        secondary
        label="Connect phone calendar"
        icon="calendar-outline"
        onPress={() => router.push("/calendar-links")}
      />
      {res.error && <ErrorBox error={res.error} retry={res.reload} />}{" "}
      {res.loading && !res.data && <Loading />}
      {!shown.length && (
        <Empty
          text={day ? `No entries for ${day}.` : "No entries in this month."}
        />
      )}{" "}
      {shown.map((e, i) => (
        <Card
          key={e.key ?? i}
          onPress={() =>
            ctx.open(
              entityArea(e.source) ?? "calendar",
              num(e.source_id ?? e.id),
            )
          }
        >
          <Heading>{str(e.title)}</Heading>
          <View style={S.row}>
            <Chip value={e.kind} />
            <Chip value={e.status} />
          </View>
          <Caption
            label="Date · company time"
            value={e.date + (e.all_day ? " · All day" : ` · ${e.time}`)}
          />
          <Txt>{str(e.note, "")}</Txt>
        </Card>
      ))}
    </Screen>
  );
}
export function CalendarLinksScreen() {
  const { api } = usePortal();
  const res = useResource(
    () => api.call("api_v270.php", "links"),
    "calendar-links",
    false,
  );
  const [label, setLabel] = useState("My phone calendar"),
    [secret, setSecret] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const create = async () => {
    if (busy || !label.trim()) return;
    setBusy(true);
    try {
      const r = await api.call("api_v270.php", "link_create", {
        body: { label: label.trim() },
      });
      setSecret(calendarLink(api.base, str(r.token, "")));
      await res.reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const revoke = async (v: Row) => {
    if (
      !(await confirmAction(
        "Disconnect this calendar?",
        "Cached or imported events may remain on the phone.",
      ))
    )
      return;
    try {
      await api.call("api_v270.php", "link_revoke", {
        body: { id: num(v.id) },
      });
      setSecret("");
      await res.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Screen
      title="Connect phone calendar"
      onRefresh={res.reload}
      refreshing={res.refreshing}
    >
      <Card>
        <Heading>Calendar subscription</Heading>
        <Txt>Subscribe to see later portal changes in your phone calendar.</Txt>
        <Field label="Connection name" value={label} onChangeText={setLabel} />
        <Button
          label="Create calendar link"
          onPress={() => void create()}
          disabled={busy}
        />
        {secret && (
          <>
            <Txt muted>
              This private link is shown only now. Anyone with it can read this
              calendar.
            </Txt>
            <Txt selectable>{secret}</Txt>
            <Button
              secondary
              label="Copy calendar link"
              onPress={() => {
                void Clipboard.setStringAsync(secret).then(() =>
                  notify("Calendar link copied."),
                );
              }}
            />
            <Button
              secondary
              label="Open subscription in calendar"
              onPress={() =>
                void external(secret.replace(/^https:/, "webcal:")).catch(() =>
                  notify("Copy the link and use the setup steps below."),
                )
              }
            />
          </>
        )}
      </Card>
      <Card>
        <Heading>Samsung / Android</Heading>
        <Txt>
          On a computer, open Google Calendar with the same Google account as
          your phone. Choose Other calendars → + → From URL and paste the link.
          Then enable that calendar in Samsung Calendar → Manage calendars.
        </Txt>
        <Heading>iPhone</Heading>
        <Txt>
          Open Apple Calendar → Calendars → Add Calendar → Add Subscription
          Calendar. Paste the copied link and subscribe.
        </Txt>
        <Txt muted>
          Calendar services choose their refresh timing. Edit company events in
          your company portal. Importing an ICS file creates a fixed copy.
        </Txt>
      </Card>
      {(res.error || error) && (
        <ErrorBox error={res.error || error} retry={res.reload} />
      )}{" "}
      {list(res.data?.rows).map((v) => (
        <Card key={v.id}>
          <Heading>{str(v.label)}</Heading>
          <Chip value={v.status} />
          <Caption label="Last fetched" value={localTime(v.last_fetched_at)} />
          <Caption label="Last event count" value={v.last_event_count} />
          {v.status === "active" && (
            <Button danger label="Disconnect" onPress={() => void revoke(v)} />
          )}
        </Card>
      ))}
    </Screen>
  );
}
