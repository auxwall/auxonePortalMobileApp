import React, { useState } from "react";
import { View, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useWorkspace } from "../core/workspace";
import { Workspace } from "../core/connection";
import {
  Button,
  Card,
  Heading,
  Txt,
  Field,
  ErrorBox,
  Loading,
  VendorFooter,
} from "../components/ui";
export function ConnectionScreen() {
  const ctx = useWorkspace();
  const [url, setUrl] = useState(""),
    [preview, setPreview] = useState<Workspace | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [scan, setScan] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const check = async (value = url) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      setPreview(await ctx.probe(value));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F5F6FA" }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 24,
          flexGrow: 1,
          justifyContent: "center",
        }}
      >
        <View
          style={{ maxWidth: 480, width: "100%", alignSelf: "center", gap: 18 }}
        >
          <Heading>Connect your workspace</Heading>
          <Txt muted>
            Enter your company code or website. Review its name and website
            before signing in.
          </Txt>
          {ctx.loading ? (
            <Loading />
          ) : (
            <>
              <Card>
                <Field
                  label="Company code or website"
                  placeholder="Company code or company website"
                  value={url}
                  onChangeText={(v) => {
                    setUrl(v);
                    setPreview(null);
                  }}
                  keyboardType="default"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Button
                  label={busy ? "Checking company…" : "Find company"}
                  disabled={busy}
                  onPress={() => void check()}
                />
                <Button
                  secondary
                  label="Scan connection QR code"
                  onPress={() => {
                    void (async () => {
                      const p = permission?.granted
                        ? permission
                        : await requestPermission();
                      if (p.granted) setScan(true);
                      else
                        setError(
                          "Allow camera access to scan, or enter the address manually.",
                        );
                    })();
                  }}
                />
                {(error || ctx.error) && (
                  <ErrorBox error={error || ctx.error} />
                )}
              </Card>
              {scan && (
                <Card>
                  <CameraView
                    style={{ height: 300 }}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                    onBarcodeScanned={({ data }) => {
                      setScan(false);
                      setUrl(data);
                      void check(data);
                    }}
                  />
                  <Button
                    secondary
                    label="Cancel scanning"
                    onPress={() => setScan(false)}
                  />
                </Card>
              )}
              {preview && (
                <Card>
                  <Heading>{preview.company_name}</Heading>
                  <Txt>{preview.portal_name}</Txt>
                  <Txt selectable>{preview.portal_url}</Txt>
                  <Txt muted>
                    Continue only if you recognize this company and website.
                  </Txt>
                  <Button
                    label="Use this company"
                    onPress={() => void ctx.setCompany(preview)}
                  />
                </Card>
              )}
            </>
          )}
          <VendorFooter />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
