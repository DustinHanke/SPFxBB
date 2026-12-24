import { AttachRegular } from "@fluentui/react-icons";
import {
  Button,
  MessageBar,
  MessageBarBody,
  Accordion,
  AccordionItem,
  AccordionHeader,
  AccordionPanel,
} from "@fluentui/react-components";
import * as React from "react";
import { Repository } from "./model";
import { Translate } from "./Editor";
import css from "./Board.module.scss";
export const FileSource = React.createContext<Repository | undefined>(
  undefined,
);
export function LocalFile({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}): React.ReactElement {
  const repo = React.useContext(FileSource);
  const [failed, fail] = React.useState(false);
  async function download(): Promise<void> {
    if (!repo?.download) return;
    try {
      const blob = await repo.download(name);
      const url = URL.createObjectURL(
        new Blob([blob], { type: "application/octet-stream" }),
      );
      const link = document.createElement("a");
      link.download = name;
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      fail(true);
    }
  }
  return (
    <Button
      type="button"
      disabled={!repo?.download || failed}
      onClick={download}
    >
      {children}
      {failed ? " (unavailable)" : ""}
    </Button>
  );
}
export function Upload({
  repo,
  t,
  body,
  text,
  busy,
  setBusy,
}: {
  repo: Repository;
  t: Translate;
  body: string;
  text: React.Dispatch<React.SetStateAction<string>>;
  busy: boolean;
  setBusy: (value: boolean) => void;
}): React.ReactElement {
  const [error, fail] = React.useState(false);
  async function add(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    fail(false);
    setBusy(true);
    try {
      const url = await repo.upload(file);
      const label = file.name.replace(/[^\w. -]/g, "_").slice(-80);
      const appended = body + "\n\n[" + label + "](" + url + ")\n";
      if (appended.length > 10000) throw new Error("Too long");
      text(appended);
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  const file = React.useRef<HTMLInputElement>(null);
  return (
    <Accordion collapsible className={css.upload}>
      <AccordionItem value="expand">
        <AccordionHeader>{t("Attach file", "Datei anhängen")}</AccordionHeader>
        <AccordionPanel>
          <small>
            {t(
              "PDF, PNG or JPEG up to 5 MB. Files are saved immediately and remain if you cancel.",
              "PDF, PNG oder JPEG bis 5 MB. Dateien werden sofort gespeichert und bleiben bei Abbruch erhalten.",
            )}
          </small>
          <Button
            type="button"
            icon={<AttachRegular />}
            disabled={busy || body.length > 9000}
            onClick={() => file.current?.click()}
          >
            {t("Choose attachment", "Anhang auswählen")}
          </Button>
          <input
            hidden
            ref={file}
            aria-label={t("Choose attachment", "Anhang auswählen")}
            type="file"
            accept=".pdf,.png,.jpeg,.jpg"
            disabled={busy || body.length > 9000}
            onChange={add}
          />
          {busy && (
            <MessageBar role="status" intent="info">
              <MessageBarBody>
                {t("Uploading…", "Wird hochgeladen…")}
              </MessageBarBody>
            </MessageBar>
          )}
          {error && (
            <MessageBar role="alert" intent="error">
              <MessageBarBody>
                {t(
                  "Could not attach file. Check size, format and access.",
                  "Anhang fehlgeschlagen. Größe, Format und Zugriff prüfen.",
                )}
              </MessageBarBody>
            </MessageBar>
          )}
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  );
}
