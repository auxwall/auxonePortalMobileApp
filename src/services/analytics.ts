import Constants, { ExecutionEnvironment } from "expo-constants";
import { getValue, setValue } from "./storage";
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto";
import type { Workspace } from "../core/connection";
import type { Row } from "../core/types";
import { isWordPressPortal } from "../core/portal-url";

const isExpoGo =
  Constants.appOwnership === "expo" ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

function getFirebaseAnalytics() {
  if (isExpoGo) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("@react-native-firebase/analytics");
  } catch {
    return null;
  }
}

const key = "auxone.usage.opted-in.v1";
export const readUsageChoice = async () => (await getValue(key)) === "1";
export const saveUsageChoice = (choice: boolean) =>
  setValue(key, choice ? "1" : "0");
let tail = Promise.resolve(),
  generation = 0,
  previous = "";
export function setUsageAccount(
  workspace?: Workspace | null,
  user?: Row | null,
) {
  const current = ++generation;
  const operation = tail.then(async () => {
    if (current !== generation) return;
    const fa = getFirebaseAnalytics();
    if (!fa) return;
    const a = fa.getAnalytics();
    const opted = user && workspace && (await readUsageChoice());
    if (!opted) {
      previous = "";
      await fa.setAnalyticsCollectionEnabled(a, false);
      await fa.setUserProperties(a, {
        company_ref: null,
        portal_type: null,
        account_type: null,
      });
      await fa.setConsent(a, {
        analytics_storage: false,
        ad_storage: false,
        ad_user_data: false,
        ad_personalization: false,
      });
      return;
    }
    const wp = isWordPressPortal(new URL(workspace.portal_url)),
      portal_type = wp ? "wordpress" : "standalone";
    const id = wp ? workspace.workspace_id : workspace.portal_url;
    if (wp && !/^[a-f0-9]{64}$/.test(id)) return;
    const hash = await digestStringAsync(
      CryptoDigestAlgorithm.SHA256,
      ["auxone-usage-v1", portal_type, id].join("|"),
    );
    const role = user.base_role ?? user.role;
    const account_type =
      role === "customer" || user.role === "customer"
        ? "customer"
        : role === "employee"
          ? "employee"
          : role === "admin"
            ? "admin"
            : "staff";
    const properties = {
      company_ref: "a1_" + hash.slice(0, 24),
      portal_type,
      account_type,
    };
    const scope = JSON.stringify(properties);
    if (current !== generation || scope === previous) return;
    await fa.setConsent(a, {
      analytics_storage: true,
      ad_storage: false,
      ad_user_data: false,
      ad_personalization: false,
    });
    await fa.setUserId(a, null);
    await fa.setUserProperties(a, properties);
    await fa.setAnalyticsCollectionEnabled(a, true);
    await fa.logEvent(a, "portal_session", properties);
    previous = scope;
  });
  tail = operation.catch(() => {});
  return tail;
}
