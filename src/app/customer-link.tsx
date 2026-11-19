import { useLocalSearchParams } from "expo-router";
import { Guard } from "../components/guard";
import { CustomerLinkScreen } from "../screens/utility";
export default function CustomerLink() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Guard area="users" admin>
      <Guard area="tickets">
        <CustomerLinkScreen id={Number(id)} />
      </Guard>
    </Guard>
  );
}
