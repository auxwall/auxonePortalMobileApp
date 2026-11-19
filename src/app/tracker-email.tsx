import { useLocalSearchParams } from "expo-router";
import { Guard } from "../components/guard";
import { TrackerEmailScreen } from "../screens/utility";
export default function Email() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Guard area="tracker" admin>
      <TrackerEmailScreen id={Number(id)} />
    </Guard>
  );
}
