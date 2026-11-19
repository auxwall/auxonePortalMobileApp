import * as SecureStore from "expo-secure-store";
import type { SessionStorage } from "../core/api";
export const getValue = (key: string) => SecureStore.getItemAsync(key);
export async function setValue(key: string, value: string | null) {
  if (value === null) await SecureStore.deleteItemAsync(key);
  else
    await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
}
export const scopedStorage = (key: string): SessionStorage => ({
  read: () => getValue(key),
  write: (v) => setValue(key, v),
});
// Only retained for transport tests. Independent builds never use the old Aux One session key.
export const storage = scopedStorage("aw.test.session");
