import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import {
  AndroidImportance,
  AndroidNotificationVisibility,
  IosAuthorizationStatus,
} from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import * as Application from "expo-application";
import { Platform } from "react-native";
import { type Api, type Row, VERSION } from "../core/types";

export const isExpoGo = Constants.appOwnership === "expo";

function getFirebase() {
  if (isExpoGo) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const app = require("@react-native-firebase/app");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const messaging = require("@react-native-firebase/messaging");
  return { app, messaging };
}

const CHANNEL = "auxone_alerts_v2",
  bindingKey = "auxone.alerts.owner.v2",
  disabledKey = "auxone.alerts.disabled";
Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const local = n.request.content.data?._auxoneLocal === true;
    return {
      shouldShowBanner: local,
      shouldShowList: local,
      shouldPlaySound: local,
      shouldSetBadge: false,
    };
  },
});
export function registerBackgroundHandler() {
  const fb = getFirebase();
  if (!fb) return;
  try {
    fb.messaging.setBackgroundMessageHandler(
      fb.messaging.getMessaging(),
      async () => {},
    );
  } catch {
    /* Report missing Firebase setup on the device after sign-in. */
  }
}
async function channel() {
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Work & support alerts",
      importance: AndroidImportance.HIGH,
      sound: "default",
      vibrationPattern: [0, 250, 250, 250],
      lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    });
}
let initialPermission: Promise<void> | undefined;
export function requestInitialPermission() {
  return (initialPermission ??= (async () => {
    await channel();
    if (await SecureStore.getItemAsync("auxone.notification.prompted")) return;
    const p = await Notifications.getPermissionsAsync();
    if (p.status === "undetermined")
      await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true },
      });
    await SecureStore.setItemAsync("auxone.notification.prompted", "1");
  })().catch(() => {
    initialPermission = undefined;
  }));
}
async function deviceId() {
  let id = await SecureStore.getItemAsync("auxone.device.id");
  if (!id) {
    id = Array.from(await Crypto.getRandomBytesAsync(32), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    await SecureStore.setItemAsync("auxone.device.id", id);
  }
  return id;
}
async function retireToken() {
  const fb = getFirebase();
  if (!fb) return;
  const messaging = fb.messaging.getMessaging();
  await fb.messaging.setAutoInitEnabled(messaging, false);
  try {
    await fb.messaging.deleteToken(messaging);
  } catch (e) {
    if (
      !/unregistered|no (?:registration )?token|not registered|not.?found/i.test(
        String(e),
      )
    )
      throw e;
  }
}
export class PhoneAlerts {
  status = "Phone alerts reconnect after sign-in.";
  active = false;
  busy = false;
  private subscriptions: (() => void)[] = [];
  private generation = 0;
  private lastBound = 0;
  private registeredOwner = "";
  private queue: Promise<void> = Promise.resolve();
  private stopping = false;
  private disposed = false;
  constructor(
    private api: Api,
    private open: (data: Row) => void,
    private received: () => void,
    private changed: () => void,
  ) {}
  private current(owner: string, generation: number) {
    return (
      !this.disposed &&
      !this.stopping &&
      generation === this.generation &&
      this.owner() === owner
    );
  }
  private owner() {
    return this.api.user
      ? this.api.base.href +
          "|" +
          (this.api.workspace?.workspace_id ?? "") +
          "|" +
          String(this.api.user.id)
      : "";
  }
  private accepts(data: Row) {
    if (!this.active || !this.api.user || this.stopping || this.disposed)
      return false;
    const id = this.api.workspace?.workspace_id;
    return id ? data.workspace_id === id : !data.workspace_id;
  }
  private listen() {
    if (this.subscriptions.length) return;
    const fb = getFirebase();
    if (!fb) return;
    const messaging = fb.messaging.getMessaging();
    const open = (data: Row) => {
      if (this.accepts(data)) this.open(data);
    };
    const taps = Notifications.addNotificationResponseReceivedListener((r) =>
      open(r.notification.request.content.data ?? {}),
    );
    this.subscriptions = [
      () => taps.remove(),
      fb.messaging.onNotificationOpenedApp(messaging, (m: any) =>
        open(m.data ?? {}),
      ),
      fb.messaging.onTokenRefresh(messaging, () => void this.start(false, true)),
      fb.messaging.onMessage(messaging, async (m: any) => {
        const data = m.data ?? {};
        if (!this.accepts(data)) return;
        this.received();
        await Notifications.scheduleNotificationAsync({
          identifier: String(data.audit_id ?? m.messageId ?? Date.now()),
          content: {
            title:
              m.notification?.title ?? String(data.title ?? "Aux One Portal"),
            body:
              m.notification?.body ??
              String(data.body ?? "A portal record was updated."),
            sound: "default",
            data: { ...data, _auxoneLocal: true },
          },
          trigger: Platform.OS === "android" ? { channelId: CHANNEL } : null,
        }).catch(() => {});
      }),
    ];
    void (async () => {
      const first = await fb.messaging.getInitialNotification(messaging);
      if (first) open(first.data ?? {});
      const local = await Notifications.getLastNotificationResponseAsync();
      if (local) {
        open(local.notification.request.content.data ?? {});
        await Notifications.clearLastNotificationResponseAsync();
      }
    })().catch(() => {});
  }
  private async checkSender() {
    const fb = getFirebase();
    if (!fb) return;
    const isAndroid = Platform.OS === "android";
    const packages = isAndroid
      ? [Application.applicationId]
      : [
          this.api.workspace?.android_package,
          "ae.auxone.portal",
          "ae.auxone.portal.workspace.test",
        ];
    let failure: unknown;
    for (const id of new Set(packages.filter(Boolean))) {
      try {
        const c = await this.api.call("mobile_api.php", "config", {
          params: { package: id },
        });
        if (!c.configured || !c.tables_ready) {
          failure = Error(
            c.message ||
              "Ask your administrator to finish phone notification setup.",
          );
          continue;
        }
        const app = fb.app.getApp().options;
        if (
          c.config?.projectId !== app.projectId ||
          (isAndroid && c.config?.appId !== app.appId)
        ) {
          failure = Error(
            "The phone and portal use different Firebase clients.",
          );
          continue;
        }
        return;
      } catch (error) {
        failure = error;
        if (
          isAndroid ||
          [401, 403].includes((error as { status?: number }).status ?? 0)
        )
          throw error;
      }
    }
    throw failure ?? Error("The portal has no matching Firebase client.");
  }
  start(request = false, force = false) {
    if (this.disposed || this.stopping || !this.api.user)
      return Promise.resolve();
    const gen = this.generation,
      owner = this.owner();
    const operation = this.queue.then(async () => {
      if (!this.current(owner, gen)) return;
      this.busy = true;
      this.changed();
      try {
        await initialPermission;
        if (request) await SecureStore.deleteItemAsync(disabledKey);
        if ((await SecureStore.getItemAsync(disabledKey)) === "1") {
          this.status = "Phone alerts are turned off on this device.";
          return;
        }
        await channel();
        const permission = request
          ? await Notifications.requestPermissionsAsync({
              ios: { allowAlert: true, allowBadge: true, allowSound: true },
            })
          : await Notifications.getPermissionsAsync();
        if (
          !permission.granted &&
          permission.ios?.status !== IosAuthorizationStatus.PROVISIONAL
        ) {
          this.active = false;
          this.status =
            "Allow notifications in the phone settings to receive alerts.";
          return;
        }
        if (
          !request &&
          !force &&
          this.active &&
          this.registeredOwner === owner &&
          Date.now() - this.lastBound < 300000
        )
          return;
        const fb = getFirebase();
        if (!fb) {
          this.active = false;
          this.status =
            "Push alerts require a development build. Running in Expo Go.";
          return;
        }
        await this.checkSender();
        if (!this.current(owner, gen)) return;
        const messaging = fb.messaging.getMessaging();
        if (Platform.OS === "ios") {
          await fb.messaging.registerDeviceForRemoteMessages(messaging);
          let apnsToken = await fb.messaging.getAPNSToken(messaging);
          let apnsDiag = "";
          if (!apnsToken) {
            try {
              const expoDeviceToken =
                await Notifications.getDevicePushTokenAsync();
              if (
                typeof expoDeviceToken?.data === "string" &&
                expoDeviceToken.data
              ) {
                await fb.messaging.setAPNSToken(
                  messaging,
                  expoDeviceToken.data,
                  __DEV__ ? "sandbox" : "prod",
                );
                apnsToken = await fb.messaging.getAPNSToken(messaging);
                if (!apnsToken)
                  apnsDiag = "setAPNSToken succeeded but getAPNSToken is null";
              } else {
                apnsDiag = `expoDeviceToken=${String(expoDeviceToken?.data ?? "empty")}`;
              }
            } catch (err) {
              apnsDiag = (err as Error)?.message || String(err);
            }
          }
          if (!apnsToken) {
            try {
              await fb.messaging.unregisterDeviceForRemoteMessages(messaging);
              await fb.messaging.registerDeviceForRemoteMessages(messaging);
            } catch (err) {
              if (!apnsDiag) apnsDiag = (err as Error)?.message || String(err);
            }
          }
          for (let attempt = 0; !apnsToken && attempt < 8; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 500));
            if (!this.current(owner, gen)) return;
            apnsToken = await fb.messaging.getAPNSToken(messaging);
          }
          if (!apnsToken)
            throw Error(
              apnsDiag
                ? `Apple push registration failed: ${apnsDiag}`
                : "Apple push registration is pending. Retry after APNs setup.",
            );
        }
        const old = await SecureStore.getItemAsync(bindingKey);
        if (old !== owner) {
          // An Android upgrade may inherit a token issued to the preceding mobile client.
          if (old !== "detached") await retireToken();
          await SecureStore.setItemAsync(bindingKey, owner);
        }
        await fb.messaging.setAutoInitEnabled(messaging, true);
        const token = await fb.messaging.getToken(messaging),
          device = await deviceId();
        if (!this.current(owner, gen)) return;
        const r = await this.api.call("mobile_api.php", "register", {
          body: {
            device_id: device,
            token,
            platform: Platform.OS,
            app_version: VERSION,
          },
        });
        if (!this.current(owner, gen)) return;
        this.active = true;
        this.lastBound = Date.now();
        this.registeredOwner = owner;
        this.status =
          r.delivery_ready === false
            ? "Phone registered. Your administrator must finish the sender setup."
            : "Phone alerts enabled. Sound follows your phone settings.";
        this.listen();
      } catch (e) {
        this.active = false;
        this.status = (e as Error).message || "Could not register this phone.";
      } finally {
        this.busy = false;
        if (!this.disposed) this.changed();
      }
    });
    this.queue = operation.catch(() => {});
    return operation;
  }
  stop(explicit = false) {
    this.generation++;
    this.stopping = true;
    this.active = false;
    this.subscriptions.splice(0).forEach((f) => f());
    const operation = this.queue.then(async () => {
      this.busy = true;
      this.changed();
      try {
        if (explicit) await SecureStore.setItemAsync(disabledKey, "1");
        const previous = await SecureStore.getItemAsync(bindingKey);
        if (previous && previous !== "detached") {
          if (this.api.user)
            await this.api
              .call("mobile_api.php", "unregister", {
                body: { device_id: await deviceId() },
              })
              .catch(() => {});
          await retireToken();
          await SecureStore.setItemAsync(bindingKey, "detached");
        }
        await Notifications.dismissAllNotificationsAsync();
        await Notifications.clearLastNotificationResponseAsync();
        this.registeredOwner = "";
        this.lastBound = 0;
        this.status = explicit
          ? "Phone alerts are turned off."
          : "Phone alerts will reconnect after sign-in.";
      } catch {
        this.status =
          "Could not disconnect this phone from its previous account. Check your connection and retry.";
        if (!explicit) throw Error(this.status);
      } finally {
        this.stopping = false;
        this.busy = false;
        if (!this.disposed) this.changed();
      }
    });
    this.queue = operation.catch(() => {});
    return operation;
  }
  dispose() {
    this.disposed = true;
    this.generation++;
    this.subscriptions.splice(0).forEach((f) => f());
  }
}
