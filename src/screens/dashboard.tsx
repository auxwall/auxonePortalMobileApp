import { useWorkspace } from "../core/workspace";
import React, { useState } from "react";
import { View, Text, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { usePortal, useResource } from "../core/state";
import { Row, str, list, can, isEmployee, num } from "../core/types";
import {
  dashboardCards,
  loadDashboard,
  metricTarget,
  localTime,
} from "../core/domain";
import {
  Caption,
  Card,
  C,
  Empty,
  ErrorBox,
  Heading,
  Icon,
  Loading,
  Pager,
  Person,
  S,
  Screen,
  SmallLink,
  Txt,
  Chip,
} from "../components/ui";
import { EntityCard } from "./cards";
import { CheckIn } from "./attendance";
export function DashboardScreen() {
  const { workspace } = useWorkspace();
  const ctx = usePortal();
  const [pages, setPages] = useState<Row>({});
  const resource = useResource(
    () => loadDashboard(ctx.api, pages),
    JSON.stringify(pages),
  );
  const r = resource.data;
  const { width } = useWindowDimensions();
  const columns = width >= 1050 ? 6 : width >= 650 ? 3 : 2;
  const cards = r ? dashboardCards(ctx.user, r) : [];
  return (
    <Screen
      title="Dashboard"
      onRefresh={resource.reload}
      refreshing={resource.refreshing}
    >
      {resource.loading && !r && <Loading />}
      {resource.error && (
        <ErrorBox error={resource.error} retry={resource.reload} />
      )}{" "}
      {r && (
        <>
          <LinearGradient
            colors={["#FFF8E7", "#FFFFFF", "#F1F3FF"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[S.card, { padding: 23 }]}
          >
            <Txt
              style={{
                fontSize: 10,
                letterSpacing: 1.7,
                color: C.gold,
                fontWeight: "800",
              }}
            >
              {workspace?.company_name}
            </Txt>
            <Text
              style={{
                fontSize: 26,
                lineHeight: 35,
                fontWeight: "800",
                color: C.ink,
              }}
            >
              {workspace?.welcome_title}
            </Text>
            <Txt muted style={{ fontSize: 14, lineHeight: 23 }}>
              {workspace?.welcome_text}
            </Txt>
          </LinearGradient>
          <View
            testID="dashboard-metrics"
            style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}
          >
            {cards.map((c) => (
              <Card
                key={c.key}
                testID={`metric-${c.key}`}
                onPress={() => {
                  const target = metricTarget(c.key, str(r.today));
                  ctx.area(target.area, target.filters);
                }}
                style={{
                  width: `${(100 - (((columns - 1) * 10) / Math.min(width - 36, 1414)) * 100) / columns}%`,
                  minHeight: 104,
                  padding: 14,
                  borderRadius: 20,
                }}
              >
                <View
                  style={[
                    S.row,
                    {
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "nowrap",
                    },
                  ]}
                >
                  <Txt
                    muted
                    style={{ fontSize: 11, fontWeight: "700", flex: 1 }}
                  >
                    {c.label}
                  </Txt>
                  <View
                    style={{
                      padding: 6,
                      borderRadius: 20,
                      backgroundColor: C.pale,
                    }}
                  >
                    <Icon
                      name={
                        c.icon === "arrow-up-right-box-outline"
                          ? "trending-up"
                          : c.icon
                      }
                      size={15}
                    />
                  </View>
                </View>
                <View style={[S.row, { gap: 6 }]}>
                  <Text
                    style={{
                      fontSize: 28,
                      fontWeight: "800",
                      color: c.colour ?? C.ink,
                    }}
                  >
                    {c.value === null || c.value === undefined ? "—" : c.value}
                  </Text>
                  {c.summary && (
                    <Txt muted style={{ fontSize: 9 }}>
                      {c.summary}
                    </Txt>
                  )}
                </View>
              </Card>
            ))}
          </View>
          {isEmployee(ctx.user) && can(ctx.user, "attendance") && (
            <CheckIn
              data={r.attendance ?? {}}
              meta={r}
              changed={resource.reload}
            />
          )}
          {(["tickets", "projects", "tasks", "attendance"] as const)
            .filter((kind) => can(ctx.user, kind))
            .map((kind) => {
              const feed = r[kind] ?? {};
              const rows = list(feed.rows).filter((v) =>
                kind === "tickets"
                  ? v.status !== "closed"
                  : kind === "projects"
                    ? v.status !== "completed"
                    : kind === "tasks"
                      ? !["completed", "closed"].includes(v.status)
                      : true,
              );
              const title = {
                tickets: "Latest support tickets",
                projects: "Project overview",
                tasks: "Open & in-progress tasks",
                attendance: "Employee site attendance",
              }[kind];
              return (
                <View key={kind} style={{ gap: 12, marginTop: 10 }}>
                  <Heading
                    action={
                      <SmallLink onPress={() => ctx.area(kind)}>
                        View all →
                      </SmallLink>
                    }
                  >
                    {title}
                  </Heading>
                  {r[kind + "_error"] && (
                    <ErrorBox
                      error={r[kind + "_error"]}
                      retry={resource.reload}
                    />
                  )}{" "}
                  {!rows.length ? (
                    <Empty />
                  ) : (
                    rows.map((v) =>
                      kind === "attendance" ? (
                        <AttendanceVisit key={v.id ?? v.user_id} visit={v} />
                      ) : (
                        <EntityCard key={v.id} kind={kind} item={v} />
                      ),
                    )
                  )}{" "}
                  {num(feed.pages) > 1 && (
                    <Pager
                      data={feed}
                      page={pages[kind] ?? 1}
                      onPage={(p) => setPages({ ...pages, [kind]: p })}
                    />
                  )}
                </View>
              );
            })}
        </>
      )}
    </Screen>
  );
}
export function AttendanceVisit({ visit: v }: { visit: Row }) {
  const checkOut = v.check_out ?? v.last_check_out;
  return (
    <Card>
      <Person
        person={{ ...v, id: v.user_id ?? v.id, name: v.employee ?? v.name }}
      />
      <Txt>
        {str(v.project_name ?? v.project, "Without project")}
        {v.client_company ? ` · ${v.client_company}` : ""}
      </Txt>
      <Chip value={v.check_in && !checkOut ? "On site" : "Off site"} />
      {v.check_in && (
        <Caption
          label="Check in · company time"
          value={localTime(v.check_in)}
        />
      )}{" "}
      {checkOut && (
        <Caption label="Check out · company time" value={localTime(checkOut)} />
      )}{" "}
      {v.location_area && <Txt muted>{v.location_area}</Txt>}
    </Card>
  );
}
