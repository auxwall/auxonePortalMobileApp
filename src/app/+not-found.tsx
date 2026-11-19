import { router } from "expo-router";
import { usePortal } from "../core/state";
import { Button, Screen, Txt } from "../components/ui";
export default function NotFound() {
  const { user } = usePortal();
  return (
    <Screen title="Page not found">
      <Txt>This link is unavailable.</Txt>
      <Button
        label={user ? "Open portal dashboard" : "Sign in"}
        onPress={() => router.replace("/")}
      />
    </Screen>
  );
}
