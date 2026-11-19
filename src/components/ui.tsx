import React, { useState, useEffect, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useWorkspace } from "../core/workspace";
import { usePortal, notify } from "../core/state";
import { Row, MENU, list, str, num, pretty, can, VERSION } from "../core/types";
import {
  activeMention,
  localTime,
  calendarGrid,
  dubaiDay,
} from "../core/domain";
export const C = {
  bg: "#F5F6FA",
  white: "#FFFFFF",
  ink: "#202B3C",
  muted: "#8190A0",
  gold: "#B88B00",
  pale: "#FAF4E3",
  line: "#E2E7EF",
  green: "#218463",
  blue: "#2C7EAB",
  red: "#B14457",
  orange: "#C07415",
};
export const S = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: C.bg,
  },
  content: {
    padding: 18,
    paddingBottom: 55,
    gap: 14,
    width: "100%",
    maxWidth: 1450,
    alignSelf: "center",
  },
  card: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 22,
    padding: 18,
    gap: 10,
  },
  heading: {
    fontSize: 19,
    fontWeight: "800",
    color: C.ink,
  },
  body: {
    fontSize: 14,
    color: C.ink,
    lineHeight: 21,
  },
  muted: {
    fontSize: 12,
    color: C.muted,
    lineHeight: 18,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  field: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 16,
    backgroundColor: C.white,
    color: C.ink,
    padding: 15,
    fontSize: 15,
    minHeight: 52,
  },
  label: {
    fontSize: 12,
    color: C.muted,
    marginBottom: 6,
  },
  button: {
    minHeight: 46,
    paddingHorizontal: 17,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: C.gold,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    borderWidth: 1,
    borderColor: C.gold,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "700",
    color: C.white,
  },
  error: {
    borderColor: "#E9C2CB",
    backgroundColor: "#FFF4F6",
    borderWidth: 1,
    borderRadius: 15,
    padding: 14,
    gap: 10,
  },
  divider: {
    height: 1,
    backgroundColor: C.line,
    marginVertical: 5,
  },
});
export function Icon({
  name,
  size = 20,
  color = C.ink,
}: {
  name: string;
  size?: number;
  color?: string;
}) {
  return <Ionicons name={name as any} size={size} color={color} />;
}
export function Txt({
  children,
  muted = false,
  style,
  ...rest
}: {
  children: React.ReactNode;
  muted?: boolean;
  style?: any;
  [key: string]: any;
}) {
  const { S } = useAppearance();
  return (
    <Text {...rest} style={[muted ? S.muted : S.body, style]}>
      {children}
    </Text>
  );
}
export function Heading({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const { S } = useAppearance();
  return (
    <View
      style={[
        S.row,
        {
          justifyContent: "space-between",
          marginTop: 5,
        },
      ]}
    >
      <Text
        style={[
          S.heading,
          {
            flexShrink: 1,
          },
        ]}
      >
        {children}
      </Text>
      {action}
    </View>
  );
}
export function Card({
  children,
  onPress,
  testID,
  style,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  testID?: string;
  style?: any;
}) {
  const { S } = useAppearance();
  return onPress ? (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        S.card,
        style,
        pressed && {
          opacity: 0.76,
        },
      ]}
    >
      {children}
    </Pressable>
  ) : (
    <View testID={testID} style={[S.card, style]}>
      {children}
    </View>
  );
}
export function Button({
  label,
  onPress,
  secondary = false,
  danger = false,
  disabled = false,
  icon,
  testID,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  icon?: string;
  testID?: string;
}) {
  const { C, S } = useAppearance();
  const color = danger ? C.red : secondary ? C.gold : C.white;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{
        disabled,
      }}
      accessibilityLabel={label}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        S.button,
        secondary && {
          backgroundColor: C.white,
          borderColor: C.line,
        },
        danger && {
          backgroundColor: "#FFF5F6",
          borderColor: "#EDCCD3",
        },
        (disabled || pressed) && {
          opacity: 0.5,
        },
      ]}
    >
      {icon && <Icon name={icon} color={color} />}
      <Text
        style={[
          S.buttonText,
          {
            color,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function SmallLink({
  children,
  onPress,
}: {
  children: React.ReactNode;
  onPress: () => void;
}) {
  const { C } = useAppearance();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        paddingVertical: 8,
      }}
    >
      <Txt
        style={{
          color: C.gold,
          fontWeight: "700",
        }}
      >
        {children}
      </Txt>
    </Pressable>
  );
}
export function Field({
  label,
  ...props
}: TextInputProps & {
  label: string;
}) {
  const { C, S } = useAppearance();
  return (
    <View>
      <Text style={S.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.muted}
        {...props}
        style={[
          S.field,
          props.multiline && {
            minHeight: 110,
            textAlignVertical: "top",
          },
          props.style,
        ]}
      />
    </View>
  );
}
export function Checkbox({
  label,
  value,
  onChange,
  description,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  description?: string;
}) {
  const { C, S } = useAppearance();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{
        checked: value,
      }}
      onPress={() => onChange(!value)}
      style={[
        S.row,
        {
          paddingVertical: 10,
          flexWrap: "nowrap",
        },
      ]}
    >
      <Icon
        name={value ? "checkbox" : "square-outline"}
        color={value ? C.gold : C.muted}
        size={25}
      />
      <View
        style={{
          flex: 1,
        }}
      >
        <Txt>{label}</Txt>
        {description && <Txt muted>{description}</Txt>}
      </View>
    </Pressable>
  );
}
export function Select({
  label,
  value,
  options,
  onChange,
  empty = "Select",
  disabled = false,
}: {
  label: string;
  value: any;
  options: {
    value: any;
    label: string;
  }[];
  onChange: (v: string) => void;
  empty?: string;
  disabled?: boolean;
}) {
  const { C, S } = useAppearance();
  const [opened, setOpened] = useState(false),
    [q, setQ] = useState("");
  const chosen = options.find((p) => String(p.value) === String(value));
  return (
    <View>
      <Text style={S.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => setOpened(true)}
        style={[
          S.field,
          S.row,
          {
            justifyContent: "space-between",
          },
        ]}
      >
        <Txt
          style={{
            flex: 1,
          }}
        >
          {chosen?.label ?? empty}
        </Txt>
        <Icon name="chevron-down" size={16} />
      </Pressable>
      <Modal
        visible={opened}
        transparent
        animationType="slide"
        onRequestClose={() => setOpened(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#0006",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: C.white,
              padding: 22,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              maxHeight: "80%",
              gap: 15,
            }}
          >
            <Heading
              action={
                <SmallLink onPress={() => setOpened(false)}>Close</SmallLink>
              }
            >
              {label}
            </Heading>
            {options.length > 10 && (
              <Field label="Search options" value={q} onChangeText={setQ} />
            )}
            <ScrollView keyboardShouldPersistTaps="handled">
              {options
                .filter((p) => p.label.toLowerCase().includes(q.toLowerCase()))
                .map((o, i) => (
                  <Pressable
                    key={String(o.value) + "-" + i}
                    accessibilityRole="button"
                    onPress={() => {
                      onChange(String(o.value));
                      setOpened(false);
                      setQ("");
                    }}
                    style={[
                      S.row,
                      {
                        paddingVertical: 15,
                        borderBottomWidth: 1,
                        borderColor: C.line,
                      },
                    ]}
                  >
                    <Icon
                      name={
                        String(o.value) === String(value)
                          ? "radio-button-on"
                          : "radio-button-off"
                      }
                      color={C.gold}
                    />
                    <Txt
                      style={{
                        flex: 1,
                      }}
                    >
                      {o.label}
                    </Txt>
                  </Pressable>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
export const choices = (values: string[]) =>
  values.map((v) => ({
    value: v,
    label: pretty(v),
  }));
export function DateField({
  label,
  value,
  onChange,
  optional = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
}) {
  const { C, S } = useAppearance();
  const [show, setShow] = useState(false),
    [month, setMonth] = useState((value || dubaiDay()).slice(0, 7) + "-01");
  const move = (n: number) => {
    const d = new Date(month + "T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(d.toISOString().slice(0, 10));
  };
  return (
    <View>
      <Text style={S.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          setMonth((value || dubaiDay()).slice(0, 7) + "-01");
          setShow(true);
        }}
        style={[S.field, S.row]}
      >
        <Icon name="calendar-outline" color={C.gold} />
        <Txt>{value || "Choose date"}</Txt>
      </Pressable>
      <Modal visible={show} transparent onRequestClose={() => setShow(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: "#0006",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <Card>
            <Heading
              action={
                <SmallLink onPress={() => setShow(false)}>Close</SmallLink>
              }
            >
              {label}
            </Heading>
            <View
              style={[
                S.row,
                {
                  justifyContent: "space-between",
                },
              ]}
            >
              <Button
                secondary
                label="Previous month"
                onPress={() => move(-1)}
              />
              <Txt>{month.slice(0, 7)}</Txt>
              <Button secondary label="Next month" onPress={() => move(1)} />
            </View>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
              }}
            >
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                <Txt
                  key={"label" + i}
                  muted
                  style={{
                    width: "14.285%",
                    textAlign: "center",
                  }}
                >
                  {d}
                </Txt>
              ))}
              {calendarGrid(month).map((d) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Choose ${d}`}
                  key={d}
                  style={{
                    width: "14.285%",
                    minHeight: 44,
                    padding: 10,
                    alignItems: "center",
                    backgroundColor: d === value ? C.pale : undefined,
                    borderRadius: 10,
                  }}
                  onPress={() => {
                    onChange(d);
                    setShow(false);
                  }}
                >
                  <Txt
                    style={{
                      color:
                        d.slice(0, 7) === month.slice(0, 7) ? C.ink : C.muted,
                    }}
                  >
                    {Number(d.slice(-2))}
                  </Txt>
                </Pressable>
              ))}
            </View>
            {optional && (
              <Button
                secondary
                label="Clear date"
                onPress={() => {
                  onChange("");
                  setShow(false);
                }}
              />
            )}
          </Card>
        </View>
      </Modal>
    </View>
  );
}
export function Chip({ value }: { value: any }) {
  const { C } = useAppearance();
  const raw = str(value, "").toLowerCase();
  const colour = ["urgent", "overdue", "expired", "closed overdue"].includes(
    raw,
  )
    ? C.red
    : ["high"].includes(raw)
      ? C.orange
      : ["open", "completed", "paid", "on site", "active"].includes(raw)
        ? C.green
        : ["waiting", "pending", "due_today", "due soon"].includes(raw)
          ? "#9C761A"
          : ["on_hold", "on hold"].includes(raw)
            ? "#8051A6"
            : C.blue;
  return (
    <View
      style={{
        alignSelf: "flex-start",
        backgroundColor: colour + "12",
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 7,
      }}
    >
      <Text
        style={{
          fontSize: 12,
          color: colour,
          fontWeight: "700",
        }}
      >
        {pretty(value)}
      </Text>
    </View>
  );
}
export function Caption({ label, value }: { label: string; value: any }) {
  return (
    <View
      style={{
        gap: 3,
      }}
    >
      <Txt muted>{label}</Txt>
      <Txt selectable>{str(value)}</Txt>
    </View>
  );
}
export function ErrorBox({
  error,
  retry,
}: {
  error: string;
  retry?: () => void;
}) {
  const { C, S } = useAppearance();
  return (
    <View accessibilityRole="alert" style={S.error}>
      <Txt
        style={{
          color: C.red,
        }}
      >
        {error}
      </Txt>
      {retry && <Button secondary label="Retry" onPress={retry} />}
    </View>
  );
}
export function Loading() {
  const { C } = useAppearance();
  return (
    <View
      style={{
        padding: 40,
        alignItems: "center",
      }}
    >
      <ActivityIndicator size="large" color={C.gold} />
    </View>
  );
}
export function Empty({ text = "No records to show." }: { text?: string }) {
  return (
    <Card>
      <Txt muted>{text}</Txt>
    </Card>
  );
}
export function Person({
  person,
  small = false,
}: {
  person: Row;
  small?: boolean;
}) {
  const { C, S } = useAppearance();
  const { api } = usePortal();
  const [failed, setFailed] = useState(false);
  const id = num(person.id ?? person.user_id ?? person.author_id),
    name = str(
      person.name ?? person.employee ?? person.author ?? person.author_name,
    ),
    v = person.photo_version;
  return (
    <View
      style={[
        S.row,
        {
          flexWrap: "nowrap",
        },
      ]}
    >
      {v && id && !failed ? (
        <Image
          accessibilityLabel={`${name} photo`}
          source={{
            uri: api.endpoint("profile_photo.php", "", {
              id,
              v,
            }),
            headers: api.photoHeaders,
          }}
          onError={() => setFailed(true)}
          style={{
            width: small ? 30 : 42,
            height: small ? 30 : 42,
            borderRadius: 30,
          }}
        />
      ) : (
        <View
          style={{
            width: small ? 30 : 42,
            height: small ? 30 : 42,
            borderRadius: 30,
            backgroundColor: C.pale,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Txt
            style={{
              fontWeight: "700",
              color: C.gold,
            }}
          >
            {name[0]?.toUpperCase() ?? "A"}
          </Txt>
        </View>
      )}
      <Txt
        style={{
          fontWeight: "700",
          flexShrink: 1,
        }}
      >
        {name}
      </Txt>
    </View>
  );
}
export function Team({ people }: { people: Row[] }) {
  const { S } = useAppearance();
  return (
    <View
      style={[
        S.row,
        {
          gap: 6,
          alignItems: "flex-start",
        },
      ]}
    >
      {people.map((p, i) => (
        <View
          key={p.id ?? i}
          style={{
            width: "31%",
            alignItems: "center",
            gap: 6,
            paddingVertical: 7,
          }}
        >
          <TeamPhoto person={p} />
          <Txt
            style={{
              fontSize: 11,
              fontWeight: "700",
              textAlign: "center",
            }}
          >
            {str(p.name)}
          </Txt>
        </View>
      ))}
    </View>
  );
}
function TeamPhoto({ person }: { person: Row }) {
  const { C } = useAppearance();
  const { api } = usePortal();
  const [failed, setFailed] = useState(false);
  return person.photo_version && !failed ? (
    <Image
      source={{
        uri: api.endpoint("profile_photo.php", "", {
          id: person.id,
          v: person.photo_version,
        }),
        headers: api.photoHeaders,
      }}
      onError={() => setFailed(true)}
      style={{
        width: 36,
        height: 36,
        borderRadius: 25,
      }}
    />
  ) : (
    <View
      style={{
        width: 36,
        height: 36,
        borderRadius: 25,
        backgroundColor: C.pale,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Txt
        style={{
          color: C.gold,
        }}
      >
        {str(person.name)[0]}
      </Txt>
    </View>
  );
}
export function PeoplePicker({
  people,
  selected,
  onChange,
  label = "Assigned employees",
}: {
  people: Row[];
  selected: number[];
  onChange: (s: number[]) => void;
  label?: string;
}) {
  const { C, S } = useAppearance();
  const [q, setQ] = useState("");
  return (
    <Card>
      <Heading>{label}</Heading>
      {people.length > 9 && (
        <Field label="Search employees" value={q} onChangeText={setQ} />
      )}
      <View
        style={[
          S.row,
          {
            alignItems: "flex-start",
          },
        ]}
      >
        {people
          .filter((p) =>
            str(p.name, "").toLowerCase().includes(q.toLowerCase()),
          )
          .map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: selected.includes(num(p.id)),
              }}
              accessibilityLabel={str(p.name)}
              onPress={() =>
                onChange(
                  selected.includes(num(p.id))
                    ? selected.filter((v) => v !== num(p.id))
                    : [...selected, num(p.id)].sort((a, b) => a - b),
                )
              }
              style={{
                width: "47%",
                padding: 9,
                borderWidth: 1,
                borderColor: selected.includes(num(p.id)) ? C.gold : C.line,
                borderRadius: 12,
                gap: 5,
              }}
            >
              <Person person={p} small />
              <Icon
                name={
                  selected.includes(num(p.id)) ? "checkbox" : "square-outline"
                }
                color={C.gold}
                size={18}
              />
            </Pressable>
          ))}
      </View>
    </Card>
  );
}
export function Pager({
  data,
  page,
  onPage,
}: {
  data: Row;
  page: number;
  onPage: (p: number) => void;
}) {
  const { S } = useAppearance();
  return (
    <View
      style={[
        S.row,
        {
          justifyContent: "space-between",
          marginVertical: 5,
        },
      ]}
    >
      <Txt muted>
        {num(data.count)} records · Page {num(data.page) || page}/
        {num(data.pages) || 1}
      </Txt>
      <View style={S.row}>
        <Button
          secondary
          label="Previous"
          disabled={page <= 1}
          onPress={() => onPage(page - 1)}
        />
        <Button
          secondary
          label="Next"
          disabled={page >= num(data.pages || 1)}
          onPress={() => onPage(page + 1)}
        />
      </View>
    </View>
  );
}
export function Message({ message }: { message: Row }) {
  const p = {
    ...message,
    id: message.author_id ?? message.user_id,
    name: message.author_name ?? message.author ?? message.name,
  };
  return (
    <Card>
      <Person person={p} small />
      {num(message.private_note) === 1 && <Chip value="Internal note" />}
      <Txt selectable>{str(message.message ?? message.note, "")}</Txt>
      <Txt muted>{localTime(message.created_at)}</Txt>
    </Card>
  );
}
export function MentionField({
  label,
  value,
  onChange,
  entity,
  id,
  selected,
  onSelect,
  privateNote = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  entity: string;
  id: number;
  selected: Row[];
  onSelect: (v: Row[]) => void;
  privateNote?: boolean;
}) {
  const { C } = useAppearance();
  const { api } = usePortal();
  const [cursor, setCursor] = useState(value.length),
    [people, setPeople] = useState<Row[]>([]),
    [error, setError] = useState("");
  const [focused, setFocused] = useState(false);
  const query = activeMention(value, cursor, selected);
  const queryText = query?.query;
  useEffect(() => {
    let active = true;
    if (queryText === undefined || !id || !focused) return;
    const t = setTimeout(() => {
      setPeople([]);
      setError("");
      api
        .call("api_v2716.php", "mention_candidates", {
          params: {
            entity,
            id,
            q: queryText,
            private_note: privateNote ? "1" : "0",
          },
        })
        .then((r) => {
          if (active) setPeople(list(r.rows));
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [api, entity, id, queryText, privateNote, focused]);
  return (
    <View
      style={{
        gap: 7,
      }}
    >
      <Field
        label={label}
        value={value}
        onChangeText={(v) => {
          onChange(v);
          setCursor(v.length);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 180)}
        onSelectionChange={(e) => setCursor(e.nativeEvent.selection.end)}
        multiline
        maxLength={8000}
      />
      <Txt muted>Type @ and choose someone with access to this item.</Txt>
      {error && (
        <Txt
          style={{
            color: C.red,
          }}
        >
          {error}
        </Txt>
      )}
      {query && focused && people.length > 0 && (
        <Card
          style={{
            padding: 8,
          }}
        >
          {people.map((p) => (
            <Pressable
              accessibilityRole="button"
              key={p.id}
              accessibilityLabel={`Mention ${p.name}`}
              onPress={() => {
                if (
                  selected.length >= 20 &&
                  !selected.some((x) => x.id === p.id)
                ) {
                  notify("Choose up to 20 people.");
                  return;
                }
                const insert = "@" + p.name + " ";
                onChange(
                  value.slice(0, query.start) + insert + value.slice(query.end),
                );
                onSelect([...selected.filter((x) => x.id !== p.id), p]);
                setCursor(query.start + insert.length);
                setPeople([]);
              }}
              style={{
                padding: 8,
              }}
            >
              <Person person={p} small />
            </Pressable>
          ))}
        </Card>
      )}
    </View>
  );
}
export async function external(url: string) {
  try {
    if (!/^(https:|webcal:|mailto:)/i.test(url))
      throw new Error("This link type is not supported.");
    await Linking.openURL(url);
  } catch {
    notify("Could not open this link. Copy it or try another installed app.");
  }
}
export function Screen({
  title,
  children,
  refreshing = false,
  onRefresh,
  scroll = true,
}: {
  title: string;
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  scroll?: boolean;
}) {
  const { C, S } = useAppearance();
  const ctx = usePortal();
  const { workspace } = useWorkspace();
  const [menu, setMenu] = useState(false);
  const { width } = useWindowDimensions();
  return (
    <SafeAreaView
      style={S.page}
      edges={ctx.fullScreen ? [] : ["top", "left", "right"]}
    >
      <StatusBar style="dark" hidden={ctx.fullScreen} />
      {!ctx.fullScreen && (
        <View
          style={{
            paddingHorizontal: 18,
            paddingVertical: 15,
            backgroundColor: C.white,
            borderBottomWidth: 1,
            borderColor: C.line,
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            onPress={() => setMenu(true)}
            style={{
              padding: 5,
            }}
          >
            <Icon name="menu" size={27} />
          </Pressable>
          {router.canGoBack() && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => router.back()}
            >
              <Icon name="arrow-back" />
            </Pressable>
          )}
          <View
            style={{
              flex: 1,
              gap: 4,
            }}
          >
            <Text
              style={{
                color: C.ink,
                fontSize: 21,
                fontWeight: "800",
              }}
            >
              {title}
            </Text>
            <Txt muted>
              {str(ctx.user?.name, "")} ·{" "}
              {str(ctx.user?.base_role ?? ctx.user?.role, "")} ·{" "}
              {workspace?.timezone}
            </Txt>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Notifications ${ctx.unread} unread`}
            onPress={() => router.push("/notifications")}
            style={{
              padding: 4,
            }}
          >
            <Icon name="notifications-outline" size={25} />
            {ctx.unread > 0 && (
              <View
                style={{
                  position: "absolute",
                  right: -3,
                  top: -4,
                  backgroundColor: C.red,
                  borderRadius: 12,
                  paddingHorizontal: 5,
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    color: "white",
                  }}
                >
                  {ctx.unread}
                </Text>
              </View>
            )}
          </Pressable>
          {width > 440 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Full screen"
              onPress={() => ctx.setFullScreen(true)}
            >
              <Icon name="expand-outline" />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => ctx.area("settings")}
          >
            <View
              style={{
                width: 34,
                height: 34,
                backgroundColor: C.pale,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Txt
                style={{
                  color: C.gold,
                  fontWeight: "800",
                }}
              >
                {str(ctx.user?.name, "A")[0]}
              </Txt>
            </View>
          </Pressable>
        </View>
      )}
      <KeyboardAvoidingView
        style={{
          flex: 1,
        }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={S.content}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={C.gold}
                />
              ) : undefined
            }
          >
            {process.env.EXPO_PUBLIC_DEMO === "1" && (
              <Txt
                muted
                style={{
                  color: C.orange,
                }}
              >
                DEMO · synthetic data · no live portal access
              </Txt>
            )}
            {children}
            <VendorFooter />
          </ScrollView>
        ) : (
          <View
            style={{
              flex: 1,
            }}
          >
            {children}
            <VendorFooter />
          </View>
        )}
      </KeyboardAvoidingView>
      {ctx.fullScreen && (
        <View
          style={{
            position: "absolute",
            right: 18,
            bottom: 24,
          }}
        >
          <Button
            label="Exit full screen"
            onPress={() => ctx.setFullScreen(false)}
            icon="contract-outline"
          />
        </View>
      )}
      <Modal
        visible={menu}
        transparent
        animationType="fade"
        onRequestClose={() => setMenu(false)}
      >
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            backgroundColor: "#0006",
          }}
        >
          <SafeAreaView
            style={{
              width: Math.min(width * 0.86, 360),
              backgroundColor: C.white,
            }}
          >
            <ScrollView
              contentContainerStyle={{
                padding: 22,
                gap: 13,
              }}
            >
              <CompanyLogo />
              <Txt
                muted
                style={{
                  color: C.gold,
                  letterSpacing: 2,
                  fontWeight: "800",
                }}
              >
                {workspace?.tagline}
              </Txt>
              <Card>
                <Person
                  person={
                    ctx.user ?? {
                      name: workspace?.company_name,
                    }
                  }
                />
                <Txt muted>
                  {str(ctx.user?.job_title, ctx.user?.company ?? "")}
                </Txt>
              </Card>
              {MENU.filter((m) => can(ctx.user, m.key)).map((m) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Menu ${m.name}`}
                  key={m.key}
                  style={[
                    S.row,
                    {
                      paddingVertical: 13,
                    },
                  ]}
                  onPress={() => {
                    setMenu(false);
                    ctx.area(m.key);
                  }}
                >
                  <Icon name={m.icon} color={C.muted} />
                  <Txt
                    style={{
                      fontWeight: "700",
                      fontSize: 16,
                    }}
                  >
                    {m.name}
                  </Txt>
                </Pressable>
              ))}
              <View style={S.divider} />
              <VendorFooter />
              <Txt muted>{workspace?.company_name}</Txt>
              <Txt muted>
                {workspace?.portal_name} · v{VERSION}
              </Txt>
              <Button
                secondary
                label="Sign out"
                onPress={() => {
                  setMenu(false);
                  void ctx
                    .signOut()
                    .catch((e) => Alert.alert("Phone alerts", e.message));
                }}
              />
            </ScrollView>
          </SafeAreaView>
          <Pressable
            accessibilityLabel="Close menu"
            accessibilityRole="button"
            style={{
              flex: 1,
            }}
            onPress={() => setMenu(false)}
          />
        </View>
      </Modal>
    </SafeAreaView>
  );
}
export function useAppearance() {
  const { workspace } = useWorkspace();
  return useMemo(() => {
    const colours = {
      ...C,
      gold: workspace?.primary_color ?? C.gold,
      pale: (workspace?.primary_color ?? C.gold) + "12",
    };
    const compact = workspace?.density === "compact";
    return {
      C: colours,
      S: {
        ...S,
        content: {
          ...S.content,
          padding: compact ? 12 : 18,
          gap: compact ? 10 : 14,
        },
        card: {
          ...S.card,
          padding: compact ? 12 : 18,
          borderRadius: compact ? 16 : 22,
        },
        button: {
          ...S.button,
          backgroundColor: colours.gold,
          borderColor: colours.gold,
        },
      },
    };
  }, [workspace?.primary_color, workspace?.density]);
}
export function CompanyLogo() {
  const { workspace } = useWorkspace();
  return (
    <View
      style={{
        alignItems: "center",
        gap: 7,
      }}
    >
      {workspace?.original_brand ? (
        <Image
          source={require("../../assets/vendor-auxone-logo.png")}
          resizeMode="contain"
          style={{ width: 230, height: 65 }}
          accessibilityLabel="Aux One logo"
        />
      ) : workspace?.logo_version ? (
        <Image
          source={{
            uri: workspace.logo_url,
          }}
          resizeMode="contain"
          style={{
            width: 230,
            height: 65,
          }}
          accessibilityLabel={workspace.company_name}
        />
      ) : (
        <View
          style={{
            backgroundColor: workspace?.primary_color ?? "#244966",
            padding: 15,
            borderRadius: 16,
          }}
        >
          <Text
            style={{
              fontSize: 30,
              color: "white",
              fontWeight: "800",
            }}
          >
            {(workspace?.company_name ?? "W").slice(0, 1)}
          </Text>
        </View>
      )}
      <Txt
        style={{
          fontWeight: "800",
          textAlign: "center",
        }}
      >
        {workspace?.company_name ?? "Your workspace"}
      </Txt>
    </View>
  );
}
export function VendorFooter() {
  return (
    <View
      style={{
        alignItems: "center",
        paddingTop: 24,
        paddingBottom: 20,
        gap: 9,
        borderTopWidth: 1,
        borderColor: "#E2E7EF",
        marginTop: 16,
      }}
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Aux One Information Technology website"
        onPress={() => void external("https://auxone.ae")}
        style={{
          alignItems: "center",
          gap: 9,
        }}
      >
        <Image
          source={require("../../assets/vendor-auxone-logo.png")}
          resizeMode="contain"
          style={{
            width: 155,
            height: 32,
          }}
          accessibilityLabel="Aux One logo"
        />
        <Text
          style={{
            fontSize: 11,
            lineHeight: 16,
            textAlign: "center",
            color: "#8190A0",
          }}
        >
          Powered by Aux One Information Technology L.L.C
        </Text>
      </Pressable>
    </View>
  );
}
