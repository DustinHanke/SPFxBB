import { InlineImage } from "./InlineImage";
import { clipboardImage } from "./ImageAttachment";
import {
  TextBoldRegular,
  TextItalicRegular,
  TextHeader1Regular,
  TextBulletListLtrRegular,
  TextQuoteRegular,
  CodeRegular,
  LinkRegular,
} from "@fluentui/react-icons";
import {
  Link,
  Field,
  Textarea,
  Toolbar,
  ToolbarButton,
} from "@fluentui/react-components";
import { LocalFile } from "./Files";
import * as React from "react";
import Markdown from "react-markdown";
import css from "./Board.module.scss";
export type Translate = (en: string, de: string) => string;
export function Message({ body, german=false }: { body: string; german?:boolean }): React.ReactElement {
  return (
    <div className={css.content}>
      <Markdown
        allowedElements={[
          "p",
          "strong",
          "em",
          "blockquote",
          "ul",
          "ol",
          "li",
          "pre",
          "code",
          "h4",
          "h5",
          "h6",
          "a",
          "br",
          "hr",
        ]}
        unwrapDisallowed
        components={{
          a: ({ href, children }) => {
            const caption=React.Children.toArray(children).filter(v=>typeof v==="string"||typeof v==="number").join("");
            const link=href &&
            /^https:\/\/spfxbb\.invalid\/[0-9a-f]{32}\.(png|jpe?g|pdf)$/.test(
              href,
            ) ? (
              <LocalFile name={href.split("/").pop()!}>{children}</LocalFile>
            ) : href && /^https?:\/\//i.test(href) ? (
              <Link href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </Link>
            ) : (
              <>{children}</>
            );
            return <>{link}{href&&<InlineImage href={href} caption={caption} german={german}/>}</>;
          },
        }}
      >
        {body}
      </Markdown>
    </div>
  );
}
export function Editor({
  t,
  body,
  text,
  focus,
  onImagePaste,
}: {
  t: Translate;
  body: string;
  text: (value: string) => void;
  focus: boolean;
  onImagePaste?:(file:File,selection:{start:number;end:number})=>void;
}): React.ReactElement {
  const area = React.useRef<HTMLTextAreaElement>(null);
  const pending = React.useRef<[number, number]>();
  React.useLayoutEffect(() => {
    if (pending.current && area.current) {
      area.current.focus();
      area.current.setSelectionRange(...pending.current);
      pending.current = undefined;
    }
  }, [body]);
  const [preview, show] = React.useState(false);
  const icons = [
    <TextBoldRegular />,
    <TextItalicRegular />,
    <TextHeader1Regular />,
    <TextBulletListLtrRegular />,
    <TextQuoteRegular />,
    <CodeRegular />,
    <LinkRegular />,
  ];
  const actions = [
    [t("Bold", "Fett"), "**", "**"],
    [t("Italic", "Kursiv"), "*", "*"],
    [t("Heading", "Überschrift"), "#### ", ""],
    [t("List", "Liste"), "- ", ""],
    [t("Quote", "Zitat"), "> ", ""],
    ["Code", "~~~\n", "\n~~~"],
    ["Link", "[", "](https://example.com)"],
  ];
  function insert(label: string, prefix: string, suffix: string): void {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart,
      end = el.selectionEnd;
    const selection = body.slice(start, end) || label;
    const block = /^(#|-|>|~)/.test(prefix);
    const left = body.slice(0, start);
    const before =
      left + (block && left && !left.endsWith("\n") ? "\n\n" : "") + prefix;
    const value =
      before + selection + suffix + (block ? "\n\n" : "") + body.slice(end);
    if (value.length > 10000) return;
    pending.current = [before.length, before.length + selection.length];
    text(value);
  }
  return (
    <>
      <Toolbar
        aria-label={t("Formatting", "Formatierung")}
        className={css.tools}
      >
        {actions.map(([label, prefix, suffix], i) => (
          <ToolbarButton
            type="button"
            disabled={preview}
            title={label}
            aria-label={label}
            key={label}
            onClick={() => insert(label, prefix, suffix)}
            icon={icons[i]}
          />
        ))}
        <ToolbarButton
          type="button"
          onClick={() => show(!preview)}
          aria-pressed={preview}
        >
          {preview ? t("Write", "Schreiben") : t("Preview", "Vorschau")}
        </ToolbarButton>
      </Toolbar>
      {preview ? (
        <Message body={body} german={t("en","de")==="de"}/>
      ) : (
        <Field label={t("Message", "Nachricht")}>
          <Textarea
            ref={area}
            autoFocus={focus}
            required
            maxLength={10000}
            rows={6}
            value={body}
            onChange={(e) => text(e.target.value)}
            onPaste={e=>{const file=clipboardImage(e.clipboardData);if(file&&onImagePaste){e.preventDefault();onImagePaste(file,{start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd});}}}
          />
        </Field>
      )}
      <small className={css.counter}>Markdown · {body.length} / 10,000</small>
    </>
  );
}
