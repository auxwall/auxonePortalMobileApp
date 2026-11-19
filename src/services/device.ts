import * as Location from "expo-location";
import * as Picker from "expo-image-picker";
import * as Document from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Upload } from "../core/types";
import { validateAttachment } from "../core/domain";
export async function siteLocation() {
  const p = await Location.requestForegroundPermissionsAsync();
  if (!p.granted)
    throw new Error(
      "Allow location access to record your site check-in or check-out.",
    );
  if (!(await Location.hasServicesEnabledAsync()))
    throw new Error("Turn on your phone location service.");
  const v = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error("Location timed out. Try again outdoors.")),
        25000,
      ),
    ),
  ]);
  let area = "";
  try {
    const addresses = await Promise.race([
      Location.reverseGeocodeAsync(v.coords),
      new Promise<[]>((resolve) => setTimeout(() => resolve([]), 8000)),
    ]);
    const a = addresses[0];
    if (a)
      area = [
        ...new Set([a.district, a.city, a.region, a.country].filter(Boolean)),
      ].join(", ");
  } catch {}
  return {
    latitude: v.coords.latitude,
    longitude: v.coords.longitude,
    location_area: area,
  };
}
export async function pickAttachment(camera = false): Promise<Upload | null> {
  let result: Upload | null = null;
  if (camera) {
    if (!(await Picker.requestCameraPermissionsAsync()).granted)
      throw new Error("Allow camera access to attach a photo.");
    const p = await Picker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.75,
    });
    if (!p.canceled) {
      const a = p.assets[0];
      result = {
        uri: a.uri,
        name: a.fileName ?? "ticket-photo.jpg",
        mime: a.mimeType ?? "image/jpeg",
        size: a.fileSize ?? new File(a.uri).size,
      };
    }
  } else {
    const p = await Document.getDocumentAsync({
      type: ["image/jpeg", "image/png", "application/pdf"],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (!p.canceled) {
      const a = p.assets[0];
      result = {
        uri: a.uri,
        name: a.name,
        mime: a.mimeType ?? "application/octet-stream",
        size: a.size ?? new File(a.uri).size,
      };
    }
  }
  if (result) validateAttachment(result);
  return result;
}
export async function saveFile(bytes: Uint8Array, name: string, mime: string) {
  const safe = name.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const f = new File(Paths.cache, Date.now() + "-" + safe);
  f.create({ overwrite: true });
  f.write(bytes);
  if (await Sharing.isAvailableAsync())
    await Sharing.shareAsync(f.uri, {
      mimeType: mime,
      dialogTitle: "Save or share " + safe,
    });
  else throw new Error("File sharing is not available on this device.");
}

export async function pickCompanyLogo(): Promise<string | null> {
  const result = await Document.getDocumentAsync({
    type: ["image/png", "image/jpeg"],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const a = result.assets[0],
    file = new File(a.uri),
    mime = a.mimeType ?? "";
  if (!["image/png", "image/jpeg"].includes(mime) || file.size > 1048576)
    throw new Error("Choose a PNG or JPG logo up to 1 MB.");
  return "data:" + mime + ";base64," + (await file.base64());
}
