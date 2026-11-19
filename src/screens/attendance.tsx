import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { usePortal, useResource, notify } from "../core/state";
import { Row, str, num, list, isAdmin, isEmployee } from "../core/types";
import { dubaiDay, periodRange, localTime } from "../core/domain";
import { siteLocation, saveFile } from "../services/device";
import {
  Button,
  Caption,
  Card,
  Chip,
  C,
  DateField,
  Empty,
  ErrorBox,
  Heading,
  Loading,
  Pager,
  Person,
  S,
  Screen,
  Select,
  Txt,
  external,
} from "../components/ui";
export function CheckIn({
  data,
  meta,
  changed,
}: {
  data: Row;
  meta: Row;
  changed: () => void;
}) {
  const { api, user } = usePortal();
  const [project, setProject] = useState("0"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const active = list(data.rows).find(
    (v) =>
      (v.user_id === undefined || num(v.user_id) === num(user?.id)) &&
      v.check_in &&
      !v.check_out,
  );
  const record = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const location = await siteLocation();
      await api.call("api.php", active ? "attendance_out" : "attendance_in", {
        body: { project_id: num(project), ...location },
      });
      changed();
      notify(active ? "Checked out with GPS." : "Checked in with GPS.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Heading>Site check-in</Heading>
      {active ? (
        <>
          <Chip value="On site" />
          <Caption
            label="Current work"
            value={active.project_name ?? "Without project"}
          />
          <Caption
            label="Checked in · company time"
            value={localTime(active.check_in)}
          />
        </>
      ) : (
        <Select
          label="Project (optional)"
          value={project}
          options={[
            { value: "0", label: "Without project" },
            ...list(meta.project_options ?? meta.projects)
              .filter((p) => p.status !== "completed")
              .map((p) => ({
                value: p.id,
                label:
                  str(p.name) +
                  (p.client_company ? ` (${p.client_company})` : ""),
              })),
          ]}
          onChange={setProject}
        />
      )}
      {error && <ErrorBox error={error} />}
      <Button
        label={
          busy
            ? "Getting GPS…"
            : active
              ? "Check out with GPS"
              : "Check in with GPS"
        }
        onPress={() => void record()}
        disabled={busy}
        icon="locate-outline"
      />
      <Txt muted>
        Location is requested only when you tap check in or check out.
      </Txt>
    </Card>
  );
}
function Visit({ visit: v }: { visit: Row }) {
  return (
    <Card>
      <Person
        person={{ ...v, id: v.user_id ?? v.id, name: v.employee ?? v.name }}
      />
      <Txt>
        {str(v.project_name, "Without project")}
        {v.client_company ? ` · ${v.client_company}` : ""}
      </Txt>
      <Chip value={v.check_in && !v.check_out ? "On site" : "Off site"} />
      <Caption label="Check in · company time" value={localTime(v.check_in)} />
      {v.check_out && (
        <Caption
          label="Check out · company time"
          value={localTime(v.check_out)}
        />
      )}{" "}
      {(v.latitude ?? v.checkin_latitude) && (
        <Button
          secondary
          label="Open recorded location"
          onPress={() =>
            void external(
              `https://www.google.com/maps/search/?api=1&query=${v.latitude ?? v.checkin_latitude},${v.longitude ?? v.checkin_longitude}`,
            )
          }
        />
      )}
    </Card>
  );
}
export function AttendanceScreen({ initial = {} }: { initial?: Row }) {
  const ctx = usePortal();
  const [mode, setMode] = useState(initial.mode ?? "day"),
    [date, setDate] = useState(dubaiDay()),
    [from, setFrom] = useState(dubaiDay()),
    [employee, setEmployee] = useState(""),
    [order, setOrder] = useState("date"),
    [page, setPage] = useState(1);
  const dates =
    mode === "custom" ? { from, to: date } : periodRange(date, mode);
  const load = async () => {
    const params = { ...dates, user_id: employee, order, page };
    const r =
      mode === "live"
        ? await ctx.api.call("api.php", "overview_attendance", {
            params: { page },
          })
        : isAdmin(ctx.user)
          ? await ctx.api.call("api_v21.php", "attendance_days", { params })
          : await ctx.api.call("api_v22.php", "employee_attendance", {
              params: { date, period: mode, page },
            });
    const jobs: Promise<void>[] = [];
    if (isEmployee(ctx.user)) {
      jobs.push(
        ctx.api.call("api.php", "meta").then((v) => {
          r.meta = v;
        }),
      );
      jobs.push(
        ctx.api.call("api.php", "overview_attendance").then((v) => {
          r.live = v;
        }),
      );
    }
    if (isAdmin(ctx.user))
      jobs.push(
        ctx.api
          .call("api_v21.php", "workforce", {
            params: { period: "day", date: dubaiDay() },
          })
          .then((v) => {
            r.workforce = v;
          }),
      );
    else if (isEmployee(ctx.user))
      for (const period of ["day", "week", "month"])
        jobs.push(
          ctx.api
            .call("api_v22.php", "employee_attendance", {
              params: { period, date: dubaiDay() },
            })
            .then((v) => {
              r["hours_" + period] = v.worked_hours;
            }),
        );
    await Promise.all(jobs);
    return r;
  };
  const res = useResource(
    load,
    JSON.stringify([mode, date, from, employee, order, page]),
  );
  const r = res.data;
  const exportReport = async (type: string) => {
    try {
      const bytes = await ctx.api.bytes("api_v21.php", "attendance_" + type, {
        ...dates,
        user_id: employee,
        order,
      });
      await saveFile(
        bytes,
        `AuxOne_Attendance_${dates.from}_${dates.to}.${type}`,
        type === "pdf" ? "application/pdf" : "text/csv",
      );
    } catch (e) {
      notify((e as Error).message);
    }
  };
  return (
    <Screen
      title="Site attendance"
      onRefresh={res.reload}
      refreshing={res.refreshing}
    >
      {r && isEmployee(ctx.user) && (
        <CheckIn data={r.live ?? r} meta={r.meta ?? {}} changed={res.reload} />
      )}
      <View style={S.row}>
        {[
          "day",
          "week",
          "month",
          "live",
          ...(isAdmin(ctx.user) ? ["custom"] : []),
        ].map((p) => (
          <Button
            key={p}
            secondary={mode !== p}
            label={
              (
                {
                  day: "Daily",
                  week: "Weekly",
                  month: "Monthly",
                  live: "Live site",
                  custom: "Custom dates",
                } as Row
              )[p]
            }
            onPress={() => {
              setMode(p);
              setPage(1);
            }}
          />
        ))}
      </View>
      {res.error && <ErrorBox error={res.error} retry={res.reload} />}{" "}
      {res.loading && !r && <Loading />}
      {r && (
        <>
          {mode !== "live" && (
            <Card>
              <Heading>Attendance report</Heading>
              <DateField
                label={
                  mode === "custom"
                    ? "To date · YYYY-MM-DD"
                    : "Report date · YYYY-MM-DD"
                }
                value={date}
                onChange={(v) => {
                  setDate(v);
                  setPage(1);
                }}
              />
              {mode === "custom" && (
                <DateField
                  label="From date · YYYY-MM-DD"
                  value={from}
                  onChange={setFrom}
                />
              )}
              <Txt muted>
                {dates.from} → {dates.to} · company time time
              </Txt>
              {isAdmin(ctx.user) && (
                <>
                  <Select
                    label="Employee"
                    value={employee}
                    options={[
                      { value: "", label: "All employees" },
                      ...list(r.employees).map((p) => ({
                        value: p.id,
                        label: str(p.name),
                      })),
                    ]}
                    onChange={(v) => {
                      setEmployee(v);
                      setPage(1);
                    }}
                  />
                  <Select
                    label="Report order"
                    value={order}
                    options={[
                      { value: "date", label: "Date-wise" },
                      { value: "employee", label: "Employee-wise" },
                    ]}
                    onChange={setOrder}
                  />
                </>
              )}
              <Heading>
                {str(r.worked_time, `${num(r.worked_hours).toFixed(2)} h`)}
              </Heading>
              <Txt muted>Total worked within the selected dates</Txt>
              {isAdmin(ctx.user) && (
                <View style={S.row}>
                  {["pdf", "csv"].map((type) => (
                    <Button
                      secondary
                      key={type}
                      label={`Export ${type.toUpperCase()}`}
                      icon="download-outline"
                      onPress={() => void exportReport(type)}
                    />
                  ))}
                </View>
              )}
            </Card>
          )}
          {!list(r.rows).length && <Empty />}
          {list(r.rows)
            .filter(
              (v) =>
                mode !== "live" ||
                !initial.state ||
                (initial.state === "on"
                  ? v.check_in && !v.check_out
                  : !v.check_in || v.check_out),
            )
            .map((v, i) =>
              mode === "live" || !isAdmin(ctx.user) ? (
                <Visit key={v.id ?? i} visit={v} />
              ) : (
                <Card key={i}>
                  <Person
                    person={{ ...v, id: v.user_id, name: v.name ?? v.employee }}
                  />
                  <Heading>{str(v.date)}</Heading>
                  <View style={S.row}>
                    <Chip value={v.status} />
                    {v.edited && <Chip value="Edited" />}
                  </View>
                  <Caption
                    label="Worked"
                    value={v.worked_time ?? v.total_time ?? v.worked_hours}
                  />
                  {list(v.times).map((t, j) => (
                    <Txt key={j}>
                      {localTime(t.check_in)} →{" "}
                      {t.check_out ? localTime(t.check_out) : "Still on site"}
                    </Txt>
                  ))}
                  <Button
                    secondary
                    label="Times & edit history"
                    onPress={() =>
                      router.push({
                        pathname: "/attendance-day",
                        params: {
                          user: String(v.user_id),
                          date: String(v.date),
                        },
                      })
                    }
                  />
                </Card>
              ),
            )}
          <Pager data={r} page={page} onPage={setPage} />
          <Heading>
            {isAdmin(ctx.user) ? "Employee work hours" : "My work hours"}
          </Heading>
          {isAdmin(ctx.user) ? (
            list(r.workforce?.rows).map((v) => (
              <Card key={v.id}>
                <Person person={v} />
                <View style={S.row}>
                  {[
                    [
                      "Today",
                      v.day_hours,
                      r.workforce?.ranges?.day?.target ?? 9,
                    ],
                    [
                      "This week",
                      v.week_hours,
                      r.workforce?.ranges?.week?.target ?? 48,
                    ],
                    [
                      "This month",
                      v.month_hours,
                      r.workforce?.ranges?.month?.target ?? 234,
                    ],
                  ].map(([label, hours, target]) => (
                    <View
                      key={String(label)}
                      style={{ flex: 1, minWidth: 80, gap: 7 }}
                    >
                      <Txt muted>{label}</Txt>
                      <Txt style={{ fontWeight: "700" }}>
                        {num(hours).toFixed(1)} / {target} h
                      </Txt>
                      <View style={{ height: 5, backgroundColor: C.pale }}>
                        <View
                          style={{
                            height: 5,
                            width: `${Math.min(100, (num(hours) / num(target)) * 100)}%`,
                            backgroundColor: C.gold,
                          }}
                        />
                      </View>
                    </View>
                  ))}
                </View>
                <Chip value={v.check_in ? "On site" : "Off site"} />
              </Card>
            ))
          ) : (
            <Card>
              {["day", "week", "month"].map((p) => (
                <Caption
                  key={p}
                  label={p}
                  value={`${num(r["hours_" + p]).toFixed(1)} h`}
                />
              ))}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
