import type { SessionStorage } from "../core/api";
const values = new Map<string, string>();
export const getValue = async (key: string) => values.get(key) ?? null;
export async function setValue(key: string, value: string | null) {
  if (value === null) values.delete(key);
  else values.set(key, value);
}
export const scopedStorage = (key: string): SessionStorage => ({
  read: () => getValue(key),
  write: (v) => setValue(key, v),
});
export const storage = scopedStorage("aw.test.session");
