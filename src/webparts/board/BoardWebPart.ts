import { parseRanks,defaultRanks } from "./PublicProfile";
import { IPropertyPaneConfiguration, PropertyPaneTextField } from "@microsoft/sp-property-pane";
import { boardPage } from "./BoardUrl";
import { ThemeProvider } from "@microsoft/sp-component-base";
import { SPHttpClient } from "@microsoft/sp-http";
import * as React from "react";
import { createRoot, Root } from "react-dom/client";
import { BaseClientSideWebPart } from "@microsoft/sp-webpart-base";
import { Board } from "./Board";
import { SharePointRepository } from "./SharePointRepository";

export default class BoardWebPart extends BaseClientSideWebPart<{canonicalPage?:string;rankConfig?:string}> {
  private dark?: boolean;
  private themes?: ThemeProvider;
  protected async onInit(): Promise<void> {
    await super.onInit();
    this.themes = this.context.serviceScope.consume(ThemeProvider.serviceKey);
    this.themes.themeChangedEvent.add(this, this.syncTheme);
  }
  private syncTheme(): void {
    if (this.root) this.render();
  }
  protected onThemeChanged(theme: { isInverted?: boolean } | undefined): void {
    this.dark = theme?.isInverted;
    if (this.root) this.render();
  }
  private root?: Root;
  private repo?: SharePointRepository;
  public render(): void {
    const { pageContext, spHttpClient } = this.context;
    if (!this.root) this.root = createRoot(this.domElement);
    const web=pageContext.web?.absoluteUrl;
    const teams=!!this.context.sdks.microsoftTeams;
    if(!web){this.root.render(React.createElement("p",{}, "SPFxBB: SharePoint site context is unavailable. Use a configured team site."));return;}
    const configured=this.properties.canonicalPage?boardPage(this.properties.canonicalPage,web):undefined;
    if (!this.repo || this.repo.scope!==web)
      this.repo = new SharePointRepository(
        spHttpClient,
        web,
        SPHttpClient.configurations.v1,
      );
    this.root.render(
      React.createElement(Board, {
        key:web,
        repo: this.repo,
        shareBase: configured ?? (teams ? "" : undefined),
        teamsHost:teams,
        ranks:parseRanks(this.properties.rankConfig||"")||defaultRanks,
        dark: this.dark,
        theme: this.themes?.tryGetThemeV2(),
        german: /^de/i.test(pageContext.cultureInfo.currentUICultureName),
      }),
    );
  }
  protected getPropertyPaneConfiguration():IPropertyPaneConfiguration {
    const de=/^de/i.test(this.context.pageContext.cultureInfo.currentUICultureName);
    return {pages:[{groups:[{groupName:"SPFxBB",groupFields:[
      PropertyPaneTextField("canonicalPage",{
        label:de?"Forumsseite für Freigabelinks":"Canonical board page for sharing",
        description:de?"Gleiche SharePoint-Website. In Teams für externe Links erforderlich.":"Same SharePoint web. Required for external links in Teams.",
        onGetErrorMessage:value=>!value||boardPage(value,this.context.pageContext.web.absoluteUrl)?"":de?"Gültige Site Pages URL derselben Website eingeben.":"Enter a valid same-web Site Pages URL."
      }),
      PropertyPaneTextField("rankConfig",{
        multiline:true,
        label:de?"Anerkennungsränge (JSON)":"Recognition ranks (JSON)",
        description:de?"Optionale Mindestpunkte und Bezeichnungen; keine Berechtigungen.":"Optional array of minimum points and labels; not permissions.",
        onGetErrorMessage:value=>parseRanks(value||"")?"":de?"Gültiges JSON mit eindeutigen positiven Mindestpunkten und Bezeichnungen eingeben.":"Enter valid JSON with unique positive minima and labels."
      })
    ]}]}]};
  }
  protected onDispose(): void {
    this.themes?.themeChangedEvent.remove(this, this.syncTheme);
    this.root?.unmount();
  }
}
