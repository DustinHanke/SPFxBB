import type { Translate } from "./Editor";
export const errors: Record<string, [string, string]> = {
  "history.invalid":["List history returned an invalid page; no extended result was published.","Listenverlauf lieferte eine ungültige Seite; kein erweiterter Bericht veröffentlicht."],
  "history.cancelled":["History scan cancelled.","Verlaufsscan abgebrochen."],
  "profile.config":["Public profile list unavailable or not correctly configured. Ask the site owner to provision the optional list.","Öffentliche Profilliste nicht verfügbar oder falsch eingerichtet. Besitzer um Einrichtung der optionalen Liste bitten."],
  "profile.invalid":["Public profile data is invalid.","Öffentliche Profildaten sind ungültig."],
  "profile.conflict":["Multiple or incomplete profiles. Ask the site owner to inspect the list.","Mehrere oder unvollständige Profile. Besitzer um Prüfung bitten."],
  "personal.config":["Personal sync list is missing or not correctly protected. Ask the site owner to provision it.","Synchronisierungsliste fehlt oder ist nicht korrekt geschützt. Websitebesitzer um Einrichtung bitten."],
  "personal.invalid":["Saved personal state is invalid or too large.","Gespeicherte persönliche Daten sind ungültig oder zu groß."],
  "personal.conflict":["Multiple or incomplete personal records. Ask the site owner to inspect the list.","Mehrere oder unvollständige persönliche Einträge. Websitebesitzer um Prüfung bitten."],
  "schema.unmarked": [
    "No schema version recorded. Check individual features.",
    "Keine Schemaversion hinterlegt. Funktionen einzeln prüfen.",
  ],
  "request.invalid": [
    "Check the type, index and uniqueness of BBRequestId.",
    "Typ, Index und Eindeutigkeit von BBRequestId prüfen.",
  ],
  "permission.reports": [
    "Readers can access reports.",
    "Leser können auf Meldungen zugreifen.",
  ],
  "400": [
    "Invalid input or query. Check the fields.",
    "Ungültige Eingabe oder Abfrage. Bitte Felder prüfen.",
  ],
  "401": ["Please sign in again.", "Bitte erneut anmelden."],
  "409": [
    "A conflicting change was detected. Reload and verify.",
    "Konflikt erkannt. Bitte neu laden und prüfen.",
  ],
  "Invalid length": [
    "Check the required text and length.",
    "Bitte Pflichtfelder und Textlänge prüfen.",
  ],
  "request.mismatch": [
    "This request ID belongs to another submission. No new post was created.",
    "Diese Anfrage-ID gehört zu einem anderen Beitrag. Kein neuer Eintrag erstellt.",
  ],
  "request.unknown": [
    "Submission status unknown. Retry this unchanged draft to verify the result.",
    "Status unklar. Denselben Entwurf unverändert erneut senden, um das Ergebnis zu prüfen.",
  ],
  "schema.unreadable": [
    "Could not verify schema or permissions.",
    "Schema oder Berechtigungen nicht prüfbar.",
  ],
  "schema.unsupported": [
    "Unsupported schema version.",
    "Unbekannte Schemaversion.",
  ],
  "permission.read": [
    "Metadata access denied.",
    "Zugriff auf Metadaten verweigert.",
  ],
  "permission.level": [
    "Unexpected effective permissions.",
    "Unerwartete effektive Rechte.",
  ],
  "permission.items": [
    "Check item-level access.",
    "Elementberechtigungen prüfen.",
  ],
  "list.missing": [
    "List not found or hidden.",
    "Liste fehlt oder ist nicht sichtbar.",
  ],
  "list.type": ["Wrong list template.", "Falsche Listenvorlage."],
  "field.type": ["Incorrect field type.", "Falscher Spaltentyp."],
  "field.missing": ["Required column missing.", "Erforderliche Spalte fehlt."],
  "field.optional": [
    "Column should be required.",
    "Spalte muss ein Pflichtfeld sein.",
  ],
  "field.noindex": ["Index missing.", "Index fehlt."],
  "field.nonunique": [
    "Uniqueness is disabled.",
    "Eindeutigkeit ist deaktiviert.",
  ],
  "request.legacy": [
    "Legacy list. Duplicate protection unavailable.",
    "Bestandsliste. Kein Duplikatschutz.",
  ],
  "history.disabled": ["Versioning is disabled.", "Versionierung deaktiviert."],
  "history.unavailable": [
    "History unavailable or item missing.",
    "Verlauf nicht verfügbar oder Eintrag fehlt.",
  ],
  "search.invalid": [
    "Search returned an unsupported response.",
    "Unerwartete Antwort der Suche.",
  ],
  "search.limit": [
    "Refine your search to continue.",
    "Bitte Suche weiter einschränken.",
  ],
};
export function explain(err: Error, t: Translate): string {
  if (err.message === "Catalog limit")
    return t(
      "The catalog exceeds the limit of 100 forums. Contact the board administrator.",
      "Der Katalog enthält mehr als 100 Foren. Bitte kontaktiere die Forenverwaltung.",
    );
  if (err.message === "Missing ETag")
    return t(
      "SharePoint returned no usable version for this post. Copy your draft and reload before editing.",
      "SharePoint hat keine gültige Version für diesen Beitrag geliefert. Kopiere deinen Entwurf und lade die Seite neu.",
    );
  if (err.message === "412")
    return t(
      "Another edit was saved. Copy your draft and reload.",
      "Neue Version vorhanden. Entwurf kopieren und neu laden.",
    );
  if (err.message === "429" || err.message === "503")
    return t(
      "SharePoint is busy. Please wait before trying again.",
      "SharePoint ist ausgelastet. Bitte vor dem nächsten Versuch kurz warten.",
    );
  if (err.message === "404")
    return t(
      "The forum, list or discussion could not be found.",
      "Forum, Liste oder Diskussion wurde nicht gefunden.",
    );
  if (err.message === "403") return t("Access denied.", "Zugriff verweigert.");
  const code = err.message;
  const pair = errors[code];
  if (Array.isArray(pair)) return t(pair[0], pair[1]);
  return (
    (/^\d{3}$/.test(code) ? code + " · " : "") +
    t(
      "Could not complete the request. Check the connection and board setup.",
      "Anfrage fehlgeschlagen. Verbindung und Einrichtung prüfen.",
    )
  );
}
