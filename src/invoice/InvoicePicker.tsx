import React, { useEffect, useRef, useState } from "react";
import { Button, Txt } from "../components/ui";
import { confirmAction } from "../core/state";
import Reader from "./Reader";
import { pickInvoice, type LocalInvoice } from "./pick";
import type { InvoiceDraft } from "./draft";

export function InvoicePicker({
  disabled,
  hasItems,
  onBusy,
  onDraft,
  onError,
}: {
  disabled: boolean;
  hasItems: boolean;
  onBusy: (b: boolean) => void;
  onDraft: (draft: InvoiceDraft) => void;
  onError: (s: string) => void;
}) {
  const [document, setDocument] = useState<LocalInvoice | null>(null),
    [reading, setReading] = useState(false);
  const version = useRef(0),
    active = useRef(false);
  useEffect(
    () => () => {
      version.current++;
      active.current = false;
    },
    [],
  );
  const finish = (message?: string) => {
    if (!active.current) return;
    active.current = false;
    version.current++;
    setDocument(null);
    setReading(false);
    onBusy(false);
    if (message) onError(message);
  };
  useEffect(() => {
    if (!document) return;
    const timer = setTimeout(
      () =>
        finish(
          "Reading took too long. Try a smaller PDF or enter the details manually.",
        ),
      75000,
    );
    return () => clearTimeout(timer);
  }, [document]); // eslint-disable-line react-hooks/exhaustive-deps
  const select = async () => {
    if (active.current || disabled) return;
    const generation = ++version.current;
    active.current = true;
    setReading(true);
    onBusy(true);
    onError("");
    try {
      if (
        hasItems &&
        !(await confirmAction(
          "Replace the item list?",
          "The new invoice will replace the current project items.",
        ))
      ) {
        finish();
        return;
      }
      const file = await pickInvoice();
      if (version.current !== generation) return;
      if (file) setDocument(file);
      else finish();
    } catch (error) {
      if (version.current === generation) finish((error as Error).message);
    }
  };
  return (
    <>
      <Button
        secondary
        label={reading ? "Reading invoice…" : "Fill from invoice PDF"}
        disabled={reading || disabled}
        onPress={() => void select()}
      />
      <Txt muted>Read on this device. Review the fields before saving.</Txt>
      {document && (
        <Reader
          document={document}
          done={(d) => {
            if (active.current) {
              onDraft(d);
              finish();
            }
          }}
          fail={finish}
        />
      )}
      {document && (
        <Button secondary label="Cancel reading" onPress={() => finish()} />
      )}
    </>
  );
}
