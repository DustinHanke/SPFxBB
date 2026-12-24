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
    <button
      type="button"
      disabled={!repo?.download || failed}
      onClick={download}
    >
      {children}
      {failed ? " (unavailable)" : ""}
    </button>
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
  return (
    <details className={css.upload}>
      <summary>{t("Attach file", "Datei anhängen")}</summary>
      <small>
        {t(
          "PDF, PNG or JPEG up to 5 MB. Files are saved immediately and remain if you cancel.",
          "PDF, PNG oder JPEG bis 5 MB. Dateien werden sofort gespeichert und bleiben bei Abbruch erhalten.",
        )}
      </small>
      <input
        aria-label={t("Choose attachment", "Anhang auswählen")}
        type="file"
        accept=".pdf,.png,.jpeg,.jpg"
        disabled={busy || body.length > 9000}
        onChange={add}
      />
      {busy && (
        <span role="status">{t("Uploading…", "Wird hochgeladen…")}</span>
      )}
      {error && (
        <span role="alert">
          {t(
            "Could not attach file. Check size, format and access.",
            "Anhang fehlgeschlagen. Größe, Format und Zugriff prüfen.",
          )}
        </span>
      )}
    </details>
  );
}
