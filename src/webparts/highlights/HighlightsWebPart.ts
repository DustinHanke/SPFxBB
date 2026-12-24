import { ThemeProvider } from "@microsoft/sp-component-base";
import { SPHttpClient } from "@microsoft/sp-http";
import { IPropertyPaneConfiguration, PropertyPaneDropdown, PropertyPaneSlider, PropertyPaneTextField } from "@microsoft/sp-property-pane";
import { BaseClientSideWebPart } from "@microsoft/sp-webpart-base";
import * as React from "react";
import { createRoot, Root } from "react-dom/client";
import { SharePointRepository } from "../board/SharePointRepository";
import { Highlights } from "./Highlights";
import { boardPage } from "./highlightModel";

interface Properties { page: string; mode: string; count: number; forumId: string }
export default class HighlightsWebPart extends BaseClientSideWebPart<Properties> {
  private root?: Root;
  private repo?: SharePointRepository;
  private themes?: ThemeProvider;
  private dark?: boolean;
  protected async onInit(): Promise<void> {
    await super.onInit();
    this.themes = this.context.serviceScope.consume(ThemeProvider.serviceKey);
    this.themes.themeChangedEvent.add(this, this.syncTheme);
  }
  private syncTheme(): void { if (this.root) this.render(); }
  protected onThemeChanged(theme: { isInverted?: boolean } | undefined): void {
    this.dark = theme?.isInverted;
    this.syncTheme();
  }
  public render(): void {
    const { pageContext, spHttpClient } = this.context;
    if (!this.root) this.root = createRoot(this.domElement);
    if (!this.repo) this.repo = new SharePointRepository(spHttpClient, pageContext.web.absoluteUrl, SPHttpClient.configurations.v1);
    this.root.render(React.createElement(Highlights, {
      repo: this.repo, web: pageContext.web.absoluteUrl,
      page: this.properties.page || "", mode: this.properties.mode, count: this.properties.count, forumId: Number(this.properties.forumId || 0),
      german: /^de/i.test(pageContext.cultureInfo.currentUICultureName),
      theme: this.themes?.tryGetThemeV2(), dark: this.dark,
    }));
  }
  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    const de = /^de/i.test(this.context.pageContext.cultureInfo.currentUICultureName);
    const t = (en: string, german: string): string => de ? german : en;
    return { pages: [{ groups: [{ groupName: "SPFxBB Highlights", groupFields: [
      PropertyPaneTextField("page", { label: t("Forum page URL (same web)", "Forumsseite (dieselbe Website)"),
        onGetErrorMessage: (value) => boardPage(value, this.context.pageContext.web.absoluteUrl) ? "" :
          t("Enter a Site Pages .aspx URL in this web, without a query or fragment.", "Eine .aspx-Seite derselben Website ohne Query oder Fragment angeben.") }),
      PropertyPaneDropdown("mode", { label: t("View", "Ansicht"), options: [
        {key:"latest", text:t("Latest discussions","Aktuelle Diskussionen")},
        {key:"active", text:t("Most discussed recently","Zuletzt meistdiskutiert")},
        {key:"questions", text:t("Questions without an accepted answer","Fragen ohne akzeptierte Lösung")},
        {key:"knowledge", text:t("Guides and solution candidates","Anleitungen und Lösungskandidaten")},
      ]}),
      PropertyPaneTextField("forumId", {label:t("Forum ID (0 = all)","Foren-ID (0 = alle)"), onGetErrorMessage:value=>/^(0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value)) ? "" : t("Enter a nonnegative forum ID.","Nichtnegative Foren-ID eingeben.")}),
      PropertyPaneSlider("count", { label: t("Maximum topics", "Maximale Themenzahl"), min:1, max:20, step:1, showValue:true }),
    ] }] }] };
  }
  protected onDispose(): void {
    this.themes?.themeChangedEvent.remove(this, this.syncTheme);
    this.root?.unmount();
  }
}
