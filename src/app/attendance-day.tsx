import { useLocalSearchParams } from "expo-router";
import { Guard } from "../components/guard";
import { AttendanceDayScreen } from "../screens/utility";
export default function AttendanceDay() {
  const { user, date } = useLocalSearchParams<{ user: string; date: string }>();
  return (
    <Guard area="attendance">
      <AttendanceDayScreen user={Number(user)} date={date} />
    </Guard>
  );
}
