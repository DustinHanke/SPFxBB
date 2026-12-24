import { SPHttpClient } from "@microsoft/sp-http";
import * as React from "react";
import { createRoot, Root } from "react-dom/client";
import { BaseClientSideWebPart } from "@microsoft/sp-webpart-base";
import { Board } from "./Board";
import { SharePointRepository } from "./SharePointRepository";

export default class BoardWebPart extends BaseClientSideWebPart<{}> {
  private dark?: boolean;
  protected onThemeChanged(theme: { isInverted?: boolean } | undefined): void {
    this.dark = theme?.isInverted;
    if (this.root) this.render();
  }
  private root?: Root;
  private repo?: SharePointRepository;
  public render(): void {
    const { pageContext, spHttpClient } = this.context;
    if (!this.root) this.root = createRoot(this.domElement);
    if (!this.repo)
      this.repo = new SharePointRepository(
        spHttpClient,
        pageContext.web.absoluteUrl,
        SPHttpClient.configurations.v1,
      );
    this.root.render(
      React.createElement(Board, {
        repo: this.repo,
        dark: this.dark,
        german: /^de/i.test(pageContext.cultureInfo.currentUICultureName),
      }),
    );
  }
  protected onDispose(): void {
    this.root?.unmount();
  }
}
