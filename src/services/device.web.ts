import { Upload } from "../core/types";
export async function siteLocation() {
  throw new Error("GPS attendance is available in the native EAS app.");
}
export async function pickAttachment(): Promise<Upload | null> {
  throw new Error("Attachment capture is available in the native app.");
}
export async function saveFile(bytes: Uint8Array, name: string, mime: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: mime }),
  );
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function pickCompanyLogo(): Promise<string | null> {
  throw new Error(
    "Use Company settings in the web portal to upload a logo from this browser preview.",
  );
}
