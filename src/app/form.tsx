import { useLocalSearchParams } from "expo-router";
import { Guard } from "../components/guard";
import { FeatureFormScreen } from "../screens/forms";
export default function Form() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return (
    <Guard>
      <FeatureFormScreen token={token} />
    </Guard>
  );
}
