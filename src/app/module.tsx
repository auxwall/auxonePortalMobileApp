import { useLocalSearchParams } from "expo-router";
import { Guard } from "../components/guard";
import { MENU, Row } from "../core/types";
import { DashboardScreen } from "../screens/dashboard";
import { ListingScreen } from "../screens/lists";
import { AttendanceScreen } from "../screens/attendance";
import { CalendarScreen } from "../screens/calendar";
import { SettingsScreen } from "../screens/settings";
export default function Module() {
  const p = useLocalSearchParams<{ area: string; filters?: string }>();
  const area = MENU.some((m) => m.key === p.area) ? p.area : "settings";
  let filters: Row = {};
  try {
    const parsed = JSON.parse(p.filters ?? "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
      filters = parsed;
  } catch {}
  return (
    <Guard area={area}>
      {area === "overview" ? (
        <DashboardScreen />
      ) : area === "attendance" ? (
        <AttendanceScreen key={area + p.filters} initial={filters} />
      ) : area === "calendar" ? (
        <CalendarScreen key={area + p.filters} initial={filters} />
      ) : area === "settings" ? (
        <SettingsScreen />
      ) : (
        <ListingScreen key={area + p.filters} area={area} initial={filters} />
      )}
    </Guard>
  );
}
