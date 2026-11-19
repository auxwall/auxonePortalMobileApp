import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { Workspace, probeWorkspace } from "./connection";
import { getValue, setValue } from "../services/storage";
import { transport } from "../services/transport";
import { setBusinessPreferences } from "./domain";
import { demoWorkspace } from "./workspace-demo";
type Connection = {
  workspace: Workspace | null;
  loading: boolean;
  error: string;
  setCompany: (s: Workspace) => Promise<void>;
  update: (s: Workspace) => Promise<void>;
  disconnect: () => Promise<void>;
  probe: (url: string) => Promise<Workspace>;
};
const Context = createContext<Connection | null>(null);
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw Error("Workspace provider missing.");
  return value;
}
export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const identity = useRef("");
  const update = useCallback(async (s: Workspace) => {
    const incoming = s.workspace_id + "|" + s.portal_url;
    if (identity.current && identity.current !== incoming)
      throw new Error(
        "The company address or identity changed. Disconnect and review its new connection before signing in.",
      );
    identity.current = incoming;
    const session_key = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      s.portal_url + "\0" + s.workspace_id,
    );
    setBusinessPreferences(s.timezone, s.currency);
    setWorkspace({ ...s, session_key });
  }, []);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        if (process.env.EXPO_PUBLIC_DEMO === "1") {
          if (active) await update(demoWorkspace);
          return;
        }
        const raw = await getValue("aw.connection");
        const saved = raw ? JSON.parse(raw) : null;
        const target = saved?.url || Constants.expoConfig?.extra?.portalUrl;
        if (target) {
          const s = await probeWorkspace(target, transport);
          if (saved?.id && saved.id !== s.workspace_id)
            throw Error(
              "This portal was replaced. Reconnect and review its company before signing in.",
            );
          if (active) await update(s);
        }
      } catch (e) {
        if (active) setError((e as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [update]);
  const setCompany = async (s: Workspace) => {
    await setValue(
      "aw.connection",
      JSON.stringify({ url: s.portal_url, id: s.workspace_id }),
    );
    await update(s);
    setError("");
  };
  const disconnect = async () => {
    await setValue("aw.connection", null);
    identity.current = "";
    setWorkspace(null);
    setError("");
  };
  return (
    <Context.Provider
      value={{
        workspace,
        loading,
        error,
        setCompany,
        update,
        disconnect,
        probe: (url) => probeWorkspace(url, transport),
      }}
    >
      {children}
    </Context.Provider>
  );
}
