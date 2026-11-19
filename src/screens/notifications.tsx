import React, { useEffect } from "react";
import { View, Pressable } from "react-native";
import { usePortal, useResource, notify } from "../core/state";
import { entityArea, list, num, isCustomer } from "../core/types";
import { localTime } from "../core/domain";
import {
  Button,
  Card,
  C,
  Empty,
  ErrorBox,
  Heading,
  Loading,
  S,
  Screen,
  Txt,
} from "../components/ui";
export function NotificationsScreen() {
  const ctx = usePortal();
  const { syncUnread } = ctx;
  const res = useResource(
    () => ctx.api.call("api_v21.php", "notifications"),
    "notifications",
  );
  useEffect(() => {
    if (res.data) syncUnread(num(res.data.unread));
  }, [res.data, syncUnread]);
  const change = async (id: number, read: boolean) => {
    try {
      await ctx.api.call("api_v21.php", "notifications_toggle", {
        body: { id, read },
      });
      await res.reload();
      ctx.refresh();
    } catch (e) {
      notify((e as Error).message);
    }
  };
  const open = async (n: any) => {
    if (!(n.is_read === true || num(n.is_read) === 1))
      await change(num(n.id), true);
    const area = entityArea(n.entity);
    if (area) ctx.open(area, num(n.entity_id));
  };
  return (
    <Screen
      title="Notifications"
      onRefresh={res.reload}
      refreshing={res.refreshing}
    >
      <Button
        secondary
        label="Mark all read"
        icon="checkmark-done"
        onPress={() => {
          void ctx.api
            .call("api_v21.php", "notifications_read", {
              body: { id: num(res.data?.cursor) },
            })
            .then(() => res.reload())
            .then(ctx.refresh)
            .catch((e) => notify(e.message));
        }}
      />
      {res.error && <ErrorBox error={res.error} retry={res.reload} />}{" "}
      {res.loading && !res.data && <Loading />}
      {res.data && !list(res.data.rows).length && (
        <Empty text="You are up to date." />
      )}
      {list(res.data?.rows)
        .filter(
          (n) =>
            !isCustomer(ctx.user) ||
            n.entity === "ticket" ||
            n.entity === "amc",
        )
        .map((n) => {
          const read = n.is_read === true || num(n.is_read) === 1;
          return (
            <Card key={n.id} testID={`notification-${n.id}`}>
              <Pressable
                accessibilityRole="button"
                onPress={() => void open(n)}
              >
                <View style={[S.row, { flexWrap: "nowrap" }]}>
                  {!read && (
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 8,
                        backgroundColor: C.gold,
                      }}
                    />
                  )}
                  <Heading>{n.title}</Heading>
                </View>
                <Txt style={{ marginTop: 9 }}>{n.body}</Txt>
                <Txt muted style={{ marginTop: 8 }}>
                  {localTime(n.created_at)}
                </Txt>
              </Pressable>
              <Button
                secondary
                label={read ? "Mark unread" : "Mark read"}
                onPress={() => void change(num(n.id), !read)}
              />
            </Card>
          );
        })}
    </Screen>
  );
}
