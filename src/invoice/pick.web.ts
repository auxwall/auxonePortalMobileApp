import * as Picker from "expo-document-picker";
import { maxInvoiceBytes } from "./draft";
export type LocalInvoice = { base64: string; size: number };
export async function pickInvoice(): Promise<LocalInvoice | null> {
  const result = await Picker.getDocumentAsync({
    type: "application/pdf",
    multiple: false,
    base64: false,
  });
  if (result.canceled) return null;
  const file = result.assets[0].file;
  if (!file || !file.size || file.size > maxInvoiceBytes)
    throw Error("Choose a PDF up to 12 MB.");
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error("Could not open the invoice."));
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.readAsDataURL(file);
  });
  return { base64, size: file.size };
}
