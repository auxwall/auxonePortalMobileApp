import { readUsageChoice, saveUsageChoice } from "../services/analytics";
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useWorkspace } from "../core/workspace";
import { usePortal } from "../core/state";
import {
  Button,
  Card,
  Checkbox,
  ErrorBox,
  Field,
  Loading,
  S,
  C,
  Txt,
  SmallLink,
  external,
  CompanyLogo,
  VendorFooter,
} from "../components/ui";
export function LoginScreen() {
  const { workspace, disconnect } = useWorkspace();
  const { signIn, booting, bootError, retry } = usePortal();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [remember, setRemember] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [shareUsage, setShareUsage] = useState(false);
  useEffect(() => {
    let alive = true;
    void readUsageChoice()
      .then((v) => {
        if (alive) setShareUsage(v);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const submit = async () => {
    if (busy) return;
    if (!email.trim() || password.length < 8) {
      setError("Enter your email and password of at least 8 characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await saveUsageChoice(shareUsage);
      await signIn(email, password, remember);
      setPassword("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={S.page}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            padding: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 460,
              alignSelf: "center",
              gap: 20,
            }}
          >
            <CompanyLogo />
            <Card>
              <Text style={{ fontSize: 27, fontWeight: "800", color: C.ink }}>
                {workspace?.portal_name}
              </Text>
              <Txt muted>{workspace?.tagline}</Txt>
              <Txt muted selectable>
                {workspace?.portal_url}
              </Txt>
              {booting ? (
                <Loading />
              ) : (
                <>
                  <Field
                    label="Email / user ID"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="username"
                    textContentType="username"
                  />
                  <Field
                    label="Password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="current-password"
                    textContentType="password"
                    onSubmitEditing={() => void submit()}
                  />
                  <Checkbox
                    label="Keep me signed in"
                    value={remember}
                    onChange={setRemember}
                  />
                  <Checkbox
                    label="Share basic app usage with Aux One"
                    value={shareUsage}
                    onChange={setShareUsage}
                  />
                  {(error || bootError) && (
                    <ErrorBox
                      error={error || bootError}
                      retry={bootError ? retry : undefined}
                    />
                  )}
                  <Button
                    label={busy ? "Signing in…" : "Sign in"}
                    disabled={busy}
                    onPress={() => void submit()}
                    icon="log-in-outline"
                  />
                </>
              )}
              {process.env.EXPO_PUBLIC_DEMO === "1" && (
                <>
                  <Txt muted>Preview only · synthetic accounts</Txt>
                  <View style={S.row}>
                    {["admin", "employee", "customer"].map((role) => (
                      <SmallLink
                        key={role}
                        onPress={() => {
                          setEmail(role + "@example.invalid");
                          setPassword("DemoPass8");
                        }}
                      >
                        {role} demo
                      </SmallLink>
                    ))}
                  </View>
                </>
              )}
            </Card>
            <Button
              secondary
              label="Change company connection"
              onPress={() => void disconnect()}
            />
            {!!workspace?.privacy_url && (
              <SmallLink onPress={() => void external(workspace.privacy_url)}>
                Privacy policy
              </SmallLink>
            )}

            <VendorFooter />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
