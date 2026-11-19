import * as Picker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import { maxInvoiceBytes } from "./draft";

export type LocalInvoice = { base64: string; size: number };
export async function pickInvoice(): Promise<LocalInvoice | null> {
  const result = await Picker.getDocumentAsync({
    type: "application/pdf",
    multiple: false,
    copyToCacheDirectory: true,
    base64: false,
  });
  if (result.canceled) return null;
  const picked = result.assets[0],
    file = new File(picked.uri);
  try {
    const size = file.size;
    if (!size || size > maxInvoiceBytes)
      throw Error("Choose a PDF up to 12 MB.");
    const base64 = await file.base64();
    if (base64.length !== Math.ceil(size / 3) * 4)
      throw Error("Could not read the complete invoice.");
    return { size, base64 };
  } finally {
    if (file.uri.startsWith(Paths.cache.uri.replace(/\/?$/, "/"))) {
      try {
        file.delete();
      } catch {
        /* The OS can reclaim its picker cache. */
      }
    }
  }
}
