import { Guard } from "../components/guard";
import { NotificationsScreen } from "../screens/notifications";
export default function Notifications() {
  return (
    <Guard>
      <NotificationsScreen />
    </Guard>
  );
}
