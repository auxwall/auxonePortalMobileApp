import { Redirect } from "expo-router";
import { usePortal } from "../core/state";
import { can, MENU } from "../core/types";
import { LoginScreen } from "../screens/login";
export default function Index() {
  const { user, booting } = usePortal();
  if (booting || !user) return <LoginScreen />;
  return (
    <Redirect
      href={{
        pathname: "/module",
        params: { area: MENU.find((m) => can(user, m.key))?.key ?? "settings" },
      }}
    />
  );
}
