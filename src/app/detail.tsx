import { useLocalSearchParams } from "expo-router";
import { Guard } from "../components/guard";
import { DetailScreen } from "../screens/details";
export default function Detail() {
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  return (
    <Guard area={kind}>
      <DetailScreen key={kind + id} kind={kind} id={Number(id)} />
    </Guard>
  );
}
