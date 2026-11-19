import { Guard } from "../components/guard";
import { CalendarLinksScreen } from "../screens/calendar";
export default function Links() {
  return (
    <Guard area="calendar">
      <CalendarLinksScreen />
    </Guard>
  );
}
