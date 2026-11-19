import { useEffect } from "react";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PortalProvider } from "../core/state";
import { WorkspaceProvider, useWorkspace } from "../core/workspace";
import { ConnectionScreen } from "../screens/connect";
import { requestInitialPermission } from "../services/push";
function Connected() {
  const { workspace } = useWorkspace();
  if (!workspace) return <ConnectionScreen />;
  return (
    <PortalProvider key={workspace.workspace_id + workspace.portal_url}>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          contentStyle: { backgroundColor: "#F5F6FA" },
        }}
      />
    </PortalProvider>
  );
}
export default function RootLayout() {
  useEffect(() => {
    void requestInitialPermission();
  }, []);
  return (
    <SafeAreaProvider>
      <WorkspaceProvider>
        <Connected />
      </WorkspaceProvider>
    </SafeAreaProvider>
  );
}
