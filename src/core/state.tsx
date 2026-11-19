import { setUsageAccount } from "../services/analytics";
import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { AppState, Alert, Platform } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useWorkspace } from "./workspace";
import { Api, Row, can, entityArea } from "./types";
import { PortalApi } from "./api";
import { scopedStorage } from "../services/storage";
import { transport } from "../services/transport";
import { PhoneAlerts } from "../services/push";
import { demoApi } from "./demo";
type FormSeed = { kind: string; record: Row; project?: number; extra?: Row };
type State = {
  api: Api;
  user: Row | null;
  booting: boolean;
  bootError: string;
  revision: number;
  unread: number;
  syncUnread: (value: number) => void;
  alerts: Pick<PhoneAlerts, "status" | "active" | "busy" | "start" | "stop">;
  fullScreen: boolean;
  setFullScreen: (v: boolean) => void;
  forms: Map<string, FormSeed>;
  closeForm: (token: string) => void;
  refresh: () => void;
  signIn: (e: string, p: string, k: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  open: (kind: string, id: number) => void;
  area: (area: string, filters?: Row) => void;
  form: (kind: string, record?: Row, project?: number, extra?: Row) => void;
  retry: () => void;
};
const Context = createContext<State | null>(null);
export const usePortal = () => {
  const v = useContext(Context);
  if (!v) throw new Error("Portal provider missing.");
  return v;
};
export function notify(message: string) {
  if (Platform.OS === "web") window.alert(message);
  else Alert.alert("Workspace", message);
}
export function confirmAction(
  title: string,
  message: string,
): Promise<boolean> {
  if (Platform.OS === "web")
    return Promise.resolve(window.confirm(title + "\n\n" + message));
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: "Continue", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}
export function PortalProvider({ children }: { children: React.ReactNode }) {
  const { workspace, update: updateWorkspace } = useWorkspace();
  if (!workspace)
    throw new Error("Choose a workspace before opening the portal.");
  const workspaceId = workspace.workspace_id,
    portalUrl = workspace.portal_url,
    sessionKey = workspace.session_key;
  const settingsVersion = useRef(workspace.version);
  useEffect(() => {
    settingsVersion.current = workspace.version;
  }, [workspace.version]);
  const api = useMemo<Api>(
    () =>
      process.env.EXPO_PUBLIC_DEMO === "1"
        ? demoApi()
        : new PortalApi(
            scopedStorage("aw.session." + sessionKey),
            portalUrl,
            transport,
            false,
            workspaceId,
          ),
    [workspaceId, portalUrl, sessionKey],
  );
  const [user, setUser] = useState<Row | null>(null),
    [booting, setBooting] = useState(true),
    [bootError, setBootError] = useState(""),
    [revision, setRevision] = useState(0),
    [unread, setUnread] = useState(0),
    [fullScreen, setFullScreen] = useState(false),
    [, setPushRevision] = useState(0);
  const accountId = user?.id,
    accountRole = user?.role,
    baseRole = user?.base_role;
  useEffect(() => {
    void setUsageAccount(
      workspace,
      accountId
        ? { id: accountId, role: accountRole, base_role: baseRole }
        : null,
    );
    return () => {
      void setUsageAccount();
    };
  }, [workspace, accountId, accountRole, baseRole]);
  const [forms, setForms] = useState(new Map<string, FormSeed>());
  const closeForm = useCallback(
    (token: string) =>
      setForms((prev) => {
        const next = new Map(prev);
        next.delete(token);
        return next;
      }),
    [],
  );
  const foreground = useRef(true),
    polling = useRef(false),
    alive = useRef(true),
    pending = useRef<Row | null>(null),
    lastTap = useRef("");
  const area = useCallback(
    (name: string, filters: Row = {}) => {
      if (can(api.user, name))
        router.replace({
          pathname: "/module",
          params: { area: name, filters: JSON.stringify(filters) },
        });
    },
    [api],
  );
  const open = useCallback(
    (kind: string, id: number) => {
      if (!can(api.user, kind)) {
        notify("This area is not available for your account.");
        return;
      }
      if (kind === "attendance") area("attendance", { mode: "live" });
      else
        router.push({ pathname: "/detail", params: { kind, id: String(id) } });
    },
    [api, area],
  );
  const receive = useCallback(
    (data: Row) => {
      if (data.workspace_id && data.workspace_id !== workspaceId) return;
      const kind = entityArea(String(data.entity)),
        id = Number(data.id ?? data.entity_id);
      if (!kind || !(id > 0)) return;
      const stamp = String(data.audit_id ?? `${kind}:${id}`);
      if (lastTap.current === stamp) return;
      lastTap.current = stamp;
      setTimeout(() => {
        lastTap.current = "";
      }, 1000);
      if (!api.user) {
        pending.current = data;
        return;
      }
      open(kind, id);
    },
    [api, open, workspaceId],
  );
  const [alerts, setAlerts] = useState<PhoneAlerts | null>(null);
  const updateUnread = useCallback(async () => {
    const owner = api.user?.id;
    if (!owner) return;
    try {
      const next = await api.call("api_v21.php", "notifications");
      if (alive.current && api.user?.id === owner)
        setUnread(Number(next.unread ?? 0));
    } catch {
      /* The next foreground refresh can retry. */
    }
  }, [api]);
  useEffect(() => {
    let active = true;
    const service = new PhoneAlerts(
      api,
      receive,
      () => {
        setRevision((v) => v + 1);
        void updateUnread();
      },
      () => setPushRevision((v) => v + 1),
    );
    void Promise.resolve().then(() => {
      if (active) setAlerts(service);
    });
    return () => {
      active = false;
      service.dispose();
    };
  }, [api, receive, updateUnread]);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  const poll = useCallback(async () => {
    if (polling.current || !api.user || !foreground.current) return;
    polling.current = true;
    const before = JSON.stringify([api.user.id, api.user.role, api.user.areas]);
    try {
      await api.me();
      if (api.workspace && api.workspace.version !== settingsVersion.current) {
        settingsVersion.current = api.workspace.version;
        await updateWorkspace(api.workspace as any);
      }
      if (!alive.current) return;
      if (!api.user) {
        setUser(null);
        router.replace("/");
        return;
      }
      setUser({ ...api.user });
      if (
        before !== JSON.stringify([api.user.id, api.user.role, api.user.areas])
      ) {
        setForms(new Map());
        router.replace("/");
      }
      const n = await api.call("api_v21.php", "notifications");
      if (alive.current) {
        setUnread(Number(n.unread ?? 0));
        refresh();
      }
    } catch {
      /* Loaded content and edit drafts remain available. */
    } finally {
      polling.current = false;
    }
  }, [api, refresh, updateWorkspace]);
  const boot = useCallback(async () => {
    setBooting(true);
    setBootError("");
    try {
      await api.restore();
      setUser(api.user ? { ...api.user } : null);
      if (api.user) {
        void alerts?.start(false);
        void updateUnread();
      }
    } catch (e) {
      setBootError(String((e as Error).message ?? e));
    } finally {
      setBooting(false);
    }
  }, [api, alerts, updateUnread]);
  useEffect(() => {
    if (!alerts) return;
    alive.current = true;
    api.setUnauthorizedHandler?.(() => {
      setUser(null);
      setUnread(0);
      setForms(new Map());
      setFullScreen(false);
      router.replace("/");
    });
    void Promise.resolve().then(boot);
    const timer = setInterval(() => void poll(), 60000);
    const listener = AppState.addEventListener("change", (s) => {
      foreground.current = s === "active";
      if (s === "active") {
        void poll();
        void alerts.start(false);
      }
    });
    return () => {
      alive.current = false;
      clearInterval(timer);
      listener.remove();
      alerts.dispose();
    };
  }, [api, alerts, boot, poll]);
  useEffect(() => {
    const owner = api.user?.id;
    if (!owner) return;
    let active = true;
    void api
      .me()
      .then(() => {
        if (active && api.user?.id === owner) setUser({ ...api.user });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [api, workspace.version]);
  const signIn = async (e: string, p: string, k: boolean) => {
    await api.login(e, p, k);
    setUser({ ...api.user });
    void updateUnread();
    refresh();
    void alerts?.start(false);
    const target = pending.current;
    pending.current = null;
    router.replace("/");
    if (target) setTimeout(() => receive(target), 100);
  };
  const signOut = async () => {
    pending.current = null;
    setForms(new Map());
    await alerts?.stop(false);
    await setUsageAccount();
    try {
      await api.logout();
    } finally {
      setUser(null);
      setUnread(0);
      setFullScreen(false);
      router.replace("/");
    }
  };
  const form = (
    kind: string,
    record: Row = {},
    project = 0,
    extra: Row = {},
  ) => {
    const token = Date.now().toString(36) + Math.random().toString(36).slice(2);
    setForms((prev) =>
      new Map(prev).set(token, { kind, record, project, extra }),
    );
    router.push({ pathname: "/form", params: { token } });
  };
  return (
    <Context.Provider
      value={{
        api,
        user,
        booting,
        bootError,
        revision,
        unread,
        syncUnread: setUnread,
        alerts: alerts ?? {
          status: "Starting phone alerts…",
          active: false,
          busy: true,
          start: async () => {},
          stop: async () => {},
        },
        fullScreen,
        setFullScreen,
        forms,
        closeForm,
        refresh,
        signIn,
        signOut,
        open,
        area,
        form,
        retry: () => void boot(),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useResource<T extends Row>(
  load: () => Promise<T>,
  key: string,
  auto = true,
) {
  const { revision } = usePortal();
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  }, [load]);
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [refreshing, setRefreshing] = useState(false);
  const seq = useRef(0),
    mounted = useRef(true);
  const run = useCallback(async (silent = false) => {
    const n = ++seq.current;
    if (!silent) setRefreshing(true);
    try {
      const next = await loader.current();
      if (mounted.current && n === seq.current) {
        setData(next);
        setError("");
      }
    } catch (e) {
      if (mounted.current && n === seq.current)
        setError(String((e as Error).message ?? e));
    } finally {
      if (mounted.current && n === seq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useFocusEffect(
    useCallback(() => {
      void key;
      void Promise.resolve().then(() => run(true));
    }, [key, run]),
  );
  const lastRevision = useRef(revision);
  useEffect(() => {
    if (auto && lastRevision.current !== revision)
      void Promise.resolve().then(() => run(true));
    lastRevision.current = revision;
  }, [revision, auto, run]);
  return { data, error, loading, refreshing, reload: () => run(false) };
}
