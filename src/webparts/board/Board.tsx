import {attachmentLink,insertAttachment} from "./ImageAttachment";
import { PublicationDirectory } from "./Publication";
import { DiscussionStatus } from "./DiscussionStatus";
import { Explore } from "./Explore";
import { Inbox } from "./Inbox";
import { ProfilePage } from "./ProfilePage";
import type { RankDefinition } from "./PublicProfile";
import { ModerationHistory } from "./ModerationHistory";
import { archivedIds } from "./Archive";
import { ReputationToplist } from "./ReputationToplist";
import { ComposeTools } from "./ComposeTools";
import { ChoiceEditor, ChoicePoll, parseChoiceText, pollOptions, pollBody, encodePoll } from "./ChoicePoll";
import { draftStorageKey, readDeviceDraft, writeDeviceDraft, clearDeviceDraft } from "./DeviceDrafts";
import { Announcements, MoveTopic, RenameTopic } from "./Moderation";
import { ForumManager } from "./ForumManager";
import { MyActivity } from "./MyActivity";
import { ThreadBrief } from "./ThreadBrief";
import { AdminDashboard } from "./AdminDashboard";
import { categoryTree, CategoryNode } from "./CategoryTree";
import { Knowledge, Similar, article } from "./Knowledge";
import { BookOpenRegular } from "@fluentui/react-icons";
import { Digest, Share } from "./Digest";
import { CalendarRegular } from "@fluentui/react-icons";
import { People, TopicOptions, topicName, prefix } from "./CommunityHub";
import { PeopleRegular } from "@fluentui/react-icons";
import {
  TextQuoteRegular,
  ChatMultipleFilled,
  ChevronRightRegular,
  SearchRegular,
  SettingsRegular,
  AlertRegular,
  BookmarkRegular,
  PulseRegular,
  EditRegular,
  ArrowReplyRegular,
  CheckmarkCircleRegular,
  ArrowRightRegular,
  AddRegular,
} from "@fluentui/react-icons";
import {
  SearchBox,
  Checkbox,
  Theme,
  FluentProvider,
  webLightTheme,
  webDarkTheme,
  Avatar,
  Badge,
  Button,
  Link,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Card,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbButton,
  BreadcrumbDivider,
  Skeleton,
  SkeletonItem,
  Title2,
  Subtitle2,
} from "@fluentui/react-components";
import { Diagnostics } from "./Diagnostics";
import { PostHistory } from "./PostHistory";
import { Protection } from "./model";
import { explain } from "./errors";
import { Queue, Flag } from "./Reports";
import { FileSource, Upload } from "./Files";
import {
  Search,
  Toggle,
  Personal,
  notifications,
  Pins,
  Setup,
  Context,
} from "./Discover";
import { useCommunity } from "./Community";
import { Author } from "./Author";
import { Editor, Message } from "./Editor";
import { Stats } from "./Overview";
import { Snapshot, marker, remember } from "./activity";
import * as React from "react";

import { BoardData, Entry, Kind, Page, Repository, size } from "./model";
import css from "./Board.module.scss";
const { useState, useEffect } = React;
interface Props {
  repo: Repository;
  demo?: React.ReactNode;
  theme?: Theme;
  dark?: boolean;
  german: boolean;
  shareBase?: string;
  teamsHost?: boolean;
  ranks?:RankDefinition[];
}
interface Screen {
  data: BoardData;
  page: Page;
  topic?: Entry;
}
const home = "#bb";
const link = (forum: number, topic = 0, after = 0): string =>
  home +
  "/" +
  forum +
  (topic || after ? "/" + topic : "") +
  (after ? "/" + after : "");
export function Board(props: Props): React.ReactElement {
  const drafts = React.useRef(
    new Map<string, { title: string; body: string; requestId?: string }>(),
  );
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const change = (): void => setHash(location.hash);
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false,
  );
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;
    const sync = (): void => setSystemDark(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const theme =
    props.theme ?? ((props.dark ?? systemDark) ? webDarkTheme : webLightTheme);
  return (
    <FluentProvider theme={theme} lang={props.german ? "de" : "en"}>
      {hash === "#bb/diagnostics" ? (
        <Diagnostics {...props} />
      ) : (
        <View {...props} key={hash} hash={hash} drafts={drafts.current} />
      )}
    </FluentProvider>
  );
}
function View({
  repo,
  demo,
  dark,
  german,
  shareBase,
  teamsHost,
  ranks,
  hash,
  drafts,
}: Props & {
  hash: string;
  drafts: Map<string, { title: string; body: string; requestId?: string }>;
}): React.ReactElement {
  const t = (en: string, de: string): string => (german ? de : en);
  const route = /^#bb\/(\d+)(?:\/(\d+))?(?:\/(\d+))?$/.exec(hash);
  const person=/^#bb\/person\/([1-9]\d*)$/.exec(hash);
  const profileUser=person&&Number.isSafeInteger(Number(person[1]))?Number(person[1]):0;
  const f = Number(route?.[1] || 0),
    id = Number(route?.[2] || 0),
    after = Number(route?.[3] || 0);
  const [screen, setScreen] = useState<Screen>();
  const [revision, reload] = useState(0);
  const [failure, fail] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError,setUploadError]=useState(false),uploadLock=React.useRef(false);
  const [saving, save] = useState(false);
  const [draft, setDraft] = useState<{ item?: Entry; kind: Kind }>();
  const locked = React.useRef(false);
  const [mode, setMode] = useState<Protection>();
  const [diagnose, allow] = useState(false);
  useEffect(() => {
    let active = true;
    if ((failure && !screen) || screen?.data.admin)
      void repo
        .canDiagnose()
        .then((ok) => {
          if (active) allow(ok);
        })
        .catch(() => {
          if (active) allow(false);
        });
    return () => {
      active = false;
    };
  }, [failure, screen, repo]);
  useEffect(() => {
    let active = true;
    if (draft && !draft.item)
      void repo
        .protection(draft.kind)
        .then((m) => {
          if (active) setMode(m);
        })
        .catch(() => {
          if (active) setMode("unknown");
        });
    return () => {
      active = false;
    };
  }, [draft, repo]);
  const [body, text] = useState("");
  const [title, name] = useState("");
  const [choiceText,chooseOptions]=useState("");
  const customChoices=parseChoiceText(choiceText);
  const pollDraft=!!draft&&draft.kind==="topics"&&prefix(draft.item?.title||title)==="[Poll] ";
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [archivePage,setArchivePage]=useState<import("./model").SignalPage>();
  const [archiveFailed,archiveFail]=useState(false),[showArchived,showArchive]=useState(false);
  const [profile, setProfile] = useState<string>();
  const [, bump] = useState(0);
  const changed = (): void => bump((v) => v + 1);
  const [query, filter] = useState("");
  const stamp = (date: string): string =>
    new Date(date).toLocaleString(german ? "de-DE" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  useEffect(() => {
    if (!draft || (!body && !title)) return;
    const warn = (e: BeforeUnloadEvent): void => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft, !!body, !!title]);
  const message = (err: Error): string => explain(err, t);
  useEffect(() => {
    let active = true;
    async function load(): Promise<void> {
      const data = await repo.open();
      if (f && !data.forums.some((x) => x.id === f)) throw new Error("404");
      const topic = id ? await repo.topic(id) : undefined;
      if (topic && topic.parent !== f) {
        if(!data.forums.some(x=>x.id===topic.parent))throw Error("404");
        if(active)location.hash=link(topic.parent,id,after);
        return;
      }
      const page = f
        ? await repo.page(id ? "posts" : "topics", id || f, after)
        : { entries: [] };
      if (!active) return;
      setScreen({ data, page, topic });
      if(f&&!id){
        setArchivePage(undefined);archiveFail(false);
        void repo.signals(0,true).then(value=>{if(active)setArchivePage(value)}).catch(()=>{if(active)archiveFail(true)});
      }
      if (id) {
        const rows = page.entries;
        remember(
          marker(repo.scope, data.user, id),
          rows.length ? rows[rows.length - 1].id : 0,
        );
      } else {
        repo
          .snapshot()
          .then((result) => {
            if (active) setSnapshot(result);
          })
          .catch(() => {
            if (active) {
              setSnapshot(undefined);
              if (
                hash === "#bb/published" || hash === "#bb/explore" || hash === "#bb/inbox" || hash === "#bb/people" ||
                hash === "#bb/digest" ||
                hash === "#bb/knowledge" || hash === "#bb/mine" || hash === "#bb/reputation" || hash === "#bb/profile" || !!profileUser
              )
                fail(t("Activity unavailable", "Aktivität nicht verfügbar"));
            }
          });
      }
    }
    load().catch((e) => {
      if (active) fail(message(e));
    });
    return () => {
      active = false;
    };
  }, [revision, repo, f, id, after]);
  function refresh(): void {
    setSnapshot(undefined);
    setScreen(undefined);
    fail("");
    reload((v) => v + 1);
  }
  const draftKey = draftStorageKey(repo.scope,screen?.data.user||0,f,id)||"";
  const [persistDraft,keepDraft]=useState(false);
  const [draftStorageFailed,storageFail]=useState(false);
  const deviceDraft=draftKey && screen?.data.write ? readDeviceDraft(draftKey) : undefined;
  useEffect(() => {
    if (draft && !draft.item && draftKey) {
      const old = drafts.get(draftKey);
      if (body || title) {
        const value={body,title,requestId:old?.body===body&&old.title===title?old.requestId:undefined};
        drafts.set(draftKey,value);
        if(persistDraft)storageFail(!writeDeviceDraft(draftKey,value));
        else if(deviceDraft)storageFail(!clearDeviceDraft(draftKey));
      } else {
        drafts.delete(draftKey);
        if(persistDraft)storageFail(!clearDeviceDraft(draftKey));
      }
    }
  }, [draft, drafts, draftKey, body, title, persistDraft]);
  function compose(kind: Kind, item?: Entry): void {
    setMode(undefined);
    setUploadError(false);
    setDraft({ kind, item });
    const saved=!item&&draftKey?readDeviceDraft(draftKey):undefined;
    const previous = !item ? drafts.get(draftKey) || saved : undefined;
    if(previous&&draftKey)drafts.set(draftKey,previous);
    keepDraft(!!saved);storageFail(false);
    const initial=item?.body||previous?.body||"";
    chooseOptions(pollOptions(initial)?.join("\n")||"");
    text(initial);
    name(previous?.title || "");
    fail("");
  }
  async function attach(file:File,selection?:{start:number;end:number}):Promise<void>{
    if(uploadLock.current||saving||!draft||!screen?.data.write)return;
    if(body.length>9000){setUploadError(true);return;}
    uploadLock.current=true;setUploading(true);setUploadError(false);
    try{
      const url=await repo.upload(file),markdown=attachmentLink(file.name,url);
      const visible=pollDraft?pollBody(body):body;
      const inserted=insertAttachment(visible,markdown,selection);
      const next=pollDraft?encodePoll(inserted,customChoices):inserted;
      if(next.length>10000)throw Error("Too long");
      text(next);
    }catch{setUploadError(true);}finally{uploadLock.current=false;setUploading(false);}
  }
  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (
      !draft ||
      saving ||
      uploading ||
      locked.current ||
      (pollDraft && (!!choiceText.trim()&&!customChoices || !pollBody(body).trim())) ||
      (!draft.item &&
        !id &&
        (!topicName(title).trim() || title.length > 180)) ||
      (!draft.item && mode !== "enabled" && mode !== "legacy")
    )
      return;
    locked.current = true;
    save(true);
    fail("");
    try {
      const submittedBody=pollDraft?encodePoll(body,customChoices):body;
      if (draft.item) {
        await repo.update(draft.kind, draft.item, submittedBody);
        setDraft(undefined);
        refresh();
      } else {
        const old = drafts.get(draftKey);
        const requestId =
          (old?.body === body && old.title === title && old.requestId) ||
          crypto.randomUUID();
        const saved={body,title,requestId:mode==="enabled"||old?.requestId?requestId:undefined};
        drafts.set(draftKey,saved);
        if(persistDraft&&draftKey)storageFail(!writeDeviceDraft(draftKey,saved));
        const created = await repo.create(
          draft.kind,
          id || f,
          submittedBody,
          title,
          requestId,
          mode === "enabled" || !!old?.requestId,
        );
        drafts.delete(draftKey);
        if(draftKey)clearDeviceDraft(draftKey);
        const target = id
          ? link(
              f,
              id,
              screen?.page.entries.length === size ? created - 1 : after,
            )
          : link(f, created);
        setDraft(undefined);
        if (target === hash) refresh();
        else location.hash = target;
      }
    } catch (e) {
      fail(message(e as Error));
    } finally {
      locked.current = false;
      save(false);
    }
  }
  const data = screen?.data;
  const ctx: Context | undefined = data ? { data, repo, t, stamp, shareBase, ranks } : undefined;
  const community = useCommunity(ctx, id, revision);
  const pending = ctx ? notifications(ctx, snapshot).length : 0;
  const forum = data?.forums.find((x) => x.id === f);
  const page = screen?.page;
  const archive=archivedIds(archivePage);
  const displayed=page?.entries.filter(row=>!!id||showArchived||!archive.has(row.id))||[];
  const topic = screen?.topic;
  const matches =
    data?.forums.filter(
      (x) =>
        (x.title + " " + x.description + " " + x.category)
          .toLowerCase()
          .indexOf(query.trim().toLowerCase()) >= 0,
    ) || [];
  const categories = categoryTree(matches);
  function summary(forumId: number, topicId?: number): React.ReactNode {
    return snapshot && data ? (
      <Stats
        snapshot={snapshot}
        forum={forumId}
        topic={topicId}
        t={t}
        stamp={stamp}
        scope={repo.scope}
        user={data.user}
      />
    ) : null;
  }
  function category(node: CategoryNode, depth: number): React.ReactElement {
    return <React.Fragment key={node.path}>
      <Subtitle2 as={depth === 0 ? "h3" : depth === 1 ? "h4" : depth === 2 ? "h5" : "h6"} block>
        {depth ? node.path : node.label}
      </Subtitle2>
      {node.forums.map(x => <div className={css.row} key={x.id}>
        <Avatar aria-hidden="true" size={40} shape="square" name={x.title} color="colorful" />
        <div><Link className={css.forumLink} href={link(x.id)}><strong>{x.title}</strong></Link>
          <span>{x.description}</span></div>
        {summary(x.id)}<ChevronRightRegular aria-hidden="true" />
      </div>)}
      {node.children.map(child => category(child, depth + 1))}
    </React.Fragment>;
  }
  function quote(item: Entry): void {
    const old=draft?.kind==="posts"&&!draft.item?body:drafts.get(draftKey)?.body||"";
    if(!draft)compose("posts");
    const excerpt = item.body
      .slice(0, 1200)
      .split("\n")
      .map((line) => "> " + line)
      .join("\n");
    text(
      (old ? old + "\n\n" : "") +
        "> **" +
        item.author +
        "**\n>\n" +
        excerpt +
        (item.body.length > 1200 ? "…" : "") +
        "\n\n",
    );
  }
  function post(item: Entry, kind: Kind): React.ReactElement {
    return (
      <article key={kind + item.id}>
        <Card appearance="outline">
          <header>
            <Avatar
              aria-hidden="true"
              color="colorful"
              name={item.author}
              size={36}
            />
            <Link
              href={"#author-" + item.owner}
              aria-expanded={profile === kind + item.id}
              onClick={(e) => {
                e.preventDefault();
                setProfile(
                  profile === kind + item.id ? undefined : kind + item.id,
                );
              }}
            >
              <strong>{item.author}</strong>
            </Link>
            <time>
              {stamp(item.created)}{" "}
              {item.modified !== item.created
                ? t("· edited", "· bearbeitet")
                : ""}
            </time>
            {data?.write && (!draft || (draft.kind==="posts"&&!draft.item)) && !saving && !uploading && (
              <Button
                appearance="subtle"
                icon={<TextQuoteRegular />}
                onClick={() => quote(item)}
              >
                {t("Quote reply", "Zitieren")}
              </Button>
            )}
            {data?.edit && item.owner === data.user && !draft && (
              <Button
                appearance="subtle"
                icon={<EditRegular />}
                onClick={() => compose(kind, item)}
              >
                {t("Edit", "Bearbeiten")}
              </Button>
            )}
          </header>
          {profile === kind + item.id && (
            <Author item={item} repo={repo} t={t} stamp={stamp} />
          )}
          {kind === "posts" && community.answer === item.id && (
            <Badge
              icon={<CheckmarkCircleRegular />}
              color="success"
              appearance="tint"
              className={css.solution}
            >
              {t("Accepted answer", "Akzeptierte Lösung")}
            </Badge>
          )}
          <Message body={kind==="topics"&&prefix(item.title)==="[Poll] "?pollBody(item.body):item.body} german={german}/>
          <div className={css.postActions}>
            <PostHistory
              key={item.version}
              {...{ repo, item, kind, t, stamp }}
            />
            {community.panel(kind + ":" + item.id)}
            {ctx && data?.write && !draft && (
              <Flag
                ctx={ctx}
                topic={id}
                reply={kind === "topics" ? 0 : item.id}
              />
            )}
            <Link
              className={css.permalink}
              href={link(f, id, kind === "posts" ? item.id - 1 : 0)}
            >
              {t("Permalink", "Direktlink")} · #{item.id}
            </Link>
          </div>
        </Card>
      </article>
    );
  }
  return (
    <FileSource.Provider value={repo}>
      <div
        data-spfxbb="4.1"
        data-theme={dark === undefined ? undefined : dark ? "dark" : "light"}
        className={css.board}
        lang={german ? "de" : "en"}
      >
        <header className={css.top}>
          <Link href={home} className={css.logo}>
            <ChatMultipleFilled fontSize={28} /> SPFxBB
          </Link>
          {ctx && (
            <nav
              className={css.mainNav}
              aria-label={t("Community", "Community")}
            >
              <Link
                aria-current={hash === "#bb/search" ? "page" : undefined}
                href="#bb/search"
              >
                <SearchRegular fontSize={18} />
                {t("Search", "Suche")}
              </Link>
              <Link
                aria-current={hash === "#bb/saved" ? "page" : undefined}
                href="#bb/saved"
              >
                <BookmarkRegular fontSize={18} />
                {t("Saved", "Favoriten")}
              </Link>
              <Link
                aria-current={hash === "#bb/watch" ? "page" : undefined}
                href="#bb/watch"
              >
                <AlertRegular fontSize={18} />
                {t("Following", "Abonnements")}
                {pending > 0 ? " (" + pending + ")" : ""}
              </Link>
              <Link href="#bb/explore" aria-current={hash==="#bb/explore"?"page":undefined}><PulseRegular fontSize={18}/>{t("Explore","Entdecken")}</Link>
              <Link href="#bb/inbox" aria-current={hash==="#bb/inbox"?"page":undefined}><AlertRegular fontSize={18}/>{t("Inbox","Eingang")}</Link>
              <Link
                href="#bb/people"
                aria-current={hash === "#bb/people" || hash === "#bb/reputation" ? "page" : undefined}
              >
                <PeopleRegular />
                {t("People", "Personen")}
              </Link>
              <Link
                href="#bb/digest"
                aria-current={hash === "#bb/digest" ? "page" : undefined}
              >
                <CalendarRegular />
                {t("Digest", "Rückblick")}
              </Link>
              <Link
                href="#bb/knowledge"
                aria-current={hash === "#bb/knowledge" ? "page" : undefined}
              >
                <BookOpenRegular />
                {t("Knowledge", "Wissen")}
              </Link>
              <Link href="#bb/mine" aria-current={hash === "#bb/mine" ? "page" : undefined}>
                <PulseRegular />{t("My activity","Meine Aktivitäten")}
              </Link>
              {data?.admin && (
                <Link
                  aria-current={hash === "#bb/setup" ? "page" : undefined}
                  href="#bb/setup"
                >
                  <SettingsRegular fontSize={18} />
                  {t("Manage", "Verwalten")}
                </Link>
              )}
              {diagnose && (
                <Link href="#bb/diagnostics">
                  <PulseRegular />
                  {t("Diagnostics", "Diagnose")}
                </Link>
              )}
            </nav>
          )}
          {!ctx && diagnose && (
            <Link href="#bb/diagnostics">{t("Diagnostics", "Diagnose")}</Link>
          )}
          {demo}
          {data && (
            <Avatar
              name={data.name}
              title={data.name}
              color="brand"
              size={32}
            />
          )}
        </header>
        {teamsHost&&shareBase===""&&<MessageBar intent="warning"><MessageBarBody>{t("Teams tab: configure a same-site SharePoint board page before sharing external links.","Teams-Registerkarte: Forumsseite derselben SharePoint-Website für externe Links konfigurieren.")}</MessageBarBody></MessageBar>}
        {f > 0 && (
          <Breadcrumb aria-label={t("Breadcrumb", "Pfad")}>
            <BreadcrumbItem>
              <BreadcrumbButton as="a" href={home}>
                {t("Forums", "Foren")}
              </BreadcrumbButton>
            </BreadcrumbItem>
            <BreadcrumbDivider />
            <BreadcrumbItem>
              <BreadcrumbButton as="a" href={link(f)}>
                {forum?.title}
              </BreadcrumbButton>
            </BreadcrumbItem>
            {!!id && (
              <>
                <BreadcrumbDivider />
                <BreadcrumbItem>{t("Topic", "Thema")}</BreadcrumbItem>
              </>
            )}
          </Breadcrumb>
        )}
        {!screen && !failure && (
          <Skeleton aria-label={t("Loading…", "Laden…")}>
            <SkeletonItem size={32} />
            <SkeletonItem size={64} />
            <SkeletonItem size={64} />
          </Skeleton>
        )}
        {ctx&&(hash==="#bb/profile"||profileUser>0)?(
          snapshot?<ProfilePage ctx={ctx} s={snapshot} user={profileUser||ctx.data.user}/>:!failure&&<p role="status">{t("Loading…","Laden…")}</p>
        ) : ctx && hash === "#bb/explore" ? (
          snapshot ? <Explore ctx={ctx} s={snapshot}/> : !failure && <p role="status">{t("Loading…","Laden…")}</p>
        ) : ctx && hash === "#bb/inbox" ? (
          snapshot ? <Inbox ctx={ctx} s={snapshot}/> : !failure && <p role="status">{t("Loading…","Laden…")}</p>
        ) : ctx && hash === "#bb/reputation" ? (
          snapshot ? <ReputationToplist ctx={ctx} s={snapshot}/> : !failure && <p role="status">{t("Loading…", "Laden…")}</p>
        ) : ctx && hash === "#bb/mine" ? (
          snapshot ? <MyActivity ctx={ctx} s={snapshot} /> : !failure && <p role="status">{t("Loading…", "Laden…")}</p>
        ) : ctx && hash === "#bb/published" ? (
          snapshot ? <PublicationDirectory ctx={ctx} s={snapshot} read={summary=>article(repo,summary)}/> : !failure && <p role="status">{t("Loading…","Laden…")}</p>
        ) : ctx && hash === "#bb/knowledge" ? (
          snapshot ? (
            <Knowledge ctx={ctx} s={snapshot} />
          ) : (
            !failure && <p role="status">{t("Loading…", "Laden…")}</p>
          )
        ) : ctx && (hash === "#bb/people" || hash === "#bb/digest") ? (
          snapshot ? (
            hash === "#bb/people" ? (
              <People ctx={ctx} s={snapshot} />
            ) : (
              <Digest ctx={ctx} s={snapshot} />
            )
          ) : (
            <p role="status">
              {t("Waiting for activity data.", "Warte auf Aktivitätsdaten.")}
            </p>
          )
        ) : ctx && hash === "#bb/search" ? (
          <Search {...ctx} />
        ) : ctx && (hash === "#bb/saved" || hash === "#bb/watch") ? (
          <Personal
            ctx={ctx}
            kind={hash === "#bb/saved" ? "saved" : "watch"}
            changed={changed}
            snapshot={snapshot}
          />
        ) : ctx && hash === "#bb/setup" && data?.admin ? (
          <>
            {snapshot && <AdminDashboard ctx={ctx} s={snapshot} />}
            <ModerationHistory ctx={ctx}/>
            <ForumManager ctx={ctx} onSaved={refresh} />
            <Setup ctx={ctx} />
            <Queue ctx={ctx} />
          </>
        ) : (
          screen && (
            <>
              <section className={css.heading}>
                <div>
                  <Title2 as="h2" block>
                    {topic?.title ||
                      forum?.title ||
                      t("Community forums", "Community-Foren")}
                  </Title2>
                  {!topic && (
                    <span>
                      {forum?.description ||
                        t(
                          "Browse discussions by forum.",
                          "Diskussionen nach Forum durchsuchen.",
                        )}
                    </span>
                  )}
                </div>
                {!f ? (
                  <SearchBox
                    aria-label={t("Find a forum", "Forum suchen")}
                    placeholder={t("Find a forum…", "Forum suchen…")}
                    value={query}
                    onChange={(_, data) => filter(data.value)}
                  />
                ) : (
                  data?.write &&
                  !draft && (
                    <Button
                      appearance="primary"
                      icon={id ? <ArrowReplyRegular /> : <AddRegular />}
                      onClick={() => compose(id ? "posts" : "topics")}
                    >
                      {id
                        ? t("Reply", "Antworten")
                        : t("New topic", "Neues Thema")}
                    </Button>
                  )
                )}
              </section>
              {ctx && !!id && (
                <>
                  <div className={css.actions}>
                    <Toggle kind="saved" ctx={ctx} id={id} changed={changed} />
                    <Toggle kind="watch" ctx={ctx} id={id} changed={changed} />
                    {topic && <Share topic={topic} t={t} demo={!!demo} base={shareBase} />}
                    {community.pin}
                    {community.announce}
                    {community.archive}
                    {community.archived&&<Badge appearance="tint">{t("Archived","Archiviert")}</Badge>}
                    {topic&&!draft&&<RenameTopic ctx={ctx} topic={topic} onSaved={refresh}/>}
                    {topic && !draft && <MoveTopic ctx={ctx} topic={topic} />}
                    {community.answer > 0 && (
                      <Link href={link(f, id, community.answer - 1)}>
                        {t("View solution", "Zur Lösung")}
                      </Link>
                    )}
                  </div>
                  {topic && !draft && <DiscussionStatus ctx={ctx} topic={topic}/>}
                  {topic && !draft && <ThreadBrief ctx={ctx} topic={topic} />}
                  {topic && prefix(topic.title) === "[Poll] " && (pollOptions(topic.body) ? <ChoicePoll ctx={ctx} topic={topic} options={pollOptions(topic.body)!}/> : community.poll)}
                  {community.notice}
                </>
              )}
              {ctx && !!f && !id && !after && !draft && (
                <Pins ctx={ctx} forum={f} />
              )}
              {snapshot?.partial && (
                <MessageBar role="status" intent="info">
                  <MessageBarBody>
                    {t(
                      "Recent activity only · counts are minimums for up to 200 topics and 200 replies. Replies to older topics outside this window are excluded.",
                      "Nur letzte Aktivitäten · Mindestzahlen aus bis zu 200 Themen und 200 Antworten. Antworten zu Themen außerhalb dieses Ausschnitts fehlen.",
                    )}
                  </MessageBarBody>
                </MessageBar>
              )}
              {!f && ctx && <Announcements ctx={ctx} />}
              {!f && categories.map(node => (
                <Card appearance="outline" className={css.group} key={node.path}>
                  {category(node, 0)}
                </Card>
              ))}
              {!f && !matches.length && (
                <p>{t("No matching forums.", "Keine passenden Foren.")}</p>
              )}
              {!draft && !!f && (drafts.has(draftKey)||deviceDraft) && data?.write && (
                <Button onClick={() => compose(id ? "posts" : "topics")}>
                  {t("Resume draft", "Entwurf fortsetzen")}
                </Button>
              )}
              {draft && (
                <form onSubmit={submit}>
                  {!draft.item && mode && mode !== "enabled" && (
                    <MessageBar role="status" intent="info">
                      <MessageBarBody>
                        {explain(
                          Error(
                            mode === "legacy"
                              ? "request.legacy"
                              : mode === "denied"
                                ? "permission.read"
                                : mode === "invalid"
                                  ? "request.invalid"
                                  : "schema.unreadable",
                          ),
                          t,
                        )}
                      </MessageBarBody>
                    </MessageBar>
                  )}
                  <Subtitle2 as="h3" block>
                    {draft.item
                      ? t("Edit post", "Beitrag bearbeiten")
                      : id
                        ? t("Your reply", "Deine Antwort")
                        : t("New topic", "Neues Thema")}
                  </Subtitle2>
                  {!draft.item && !id && (
                    <>
                      <TopicOptions title={title} name={value=>{if(prefix(title)==="[Poll] "&&prefix(value)!=="[Poll] "){text(pollBody(body));chooseOptions("");}name(value);}} t={t} />
                      {snapshot && (
                        <Similar
                          title={title}
                          topics={snapshot.topics}
                          forum={f}
                          t={t}
                        />
                      )}
                    </>
                  )}
                  {pollDraft&&<ChoiceEditor value={choiceText} t={t} onChange={value=>{
                    chooseOptions(value);text(old=>encodePoll(old,parseChoiceText(value)));
                  }}/>}
                  <fieldset disabled={saving || uploading}>
                    <Editor
                      t={t}
                      body={pollDraft?pollBody(body):body}
                      text={pollDraft?value=>text(encodePoll(value,customChoices)):text}
                      focus={!!id || !!draft.item}
                      onImagePaste={(file,selection)=>void attach(file,selection)}
                    />
                  </fieldset>
                  <Upload
                    t={t}
                    busy={uploading}
                    error={uploadError}
                    disabled={saving||body.length>9000}
                    onAttach={file=>void attach(file)}
                  />
                  {ctx&&!saving&&!uploading&&<ComposeTools ctx={ctx} append={addition=>text(current=>{
                    const next=pollDraft?encodePoll(pollBody(current)+addition,customChoices):current+addition;
                    return next.length<=10000?next:current;
                  })}/>}
                  {!draft.item&&draftKey&&<>
                    <Checkbox checked={persistDraft} disabled={saving||uploading}
                      label={t("Keep this draft on this device for 7 days","Diesen Entwurf 7 Tage auf diesem Gerät speichern")}
                      onChange={(_,choice)=>{
                        const enabled=choice.checked===true;keepDraft(enabled);
                        if(!enabled)storageFail(!clearDeviceDraft(draftKey));
                      }}/>
                    {persistDraft&&<small>{t("Stored in this browser, not private or synced. Do not use on shared devices with sensitive content.","Im Browser gespeichert, nicht privat oder synchronisiert. Keine vertraulichen Inhalte auf gemeinsam genutzten Geräten.")}</small>}
                    {draftStorageFailed&&<MessageBar intent="warning"><MessageBarBody>{t("Local draft storage is unavailable or could not be cleared. Check browser site data.","Lokaler Entwurfsspeicher nicht verfügbar oder nicht löschbar. Browser-Websitedaten prüfen.")}</MessageBarBody></MessageBar>}
                  </>}
                  <Button
                    appearance="primary"
                    type="submit"
                    disabled={
                      saving ||
                      uploading ||
                      !(pollDraft?pollBody(body):body).trim() ||
                      (pollDraft&&!!choiceText.trim()&&!customChoices) ||
                      (!draft.item &&
                        mode !== "enabled" &&
                        mode !== "legacy") ||
                      (!id &&
                        !draft.item &&
                        (!topicName(title).trim() || title.length > 180))
                    }
                  >
                    {draft.item
                      ? t("Save", "Speichern")
                      : t("Publish", "Veröffentlichen")}
                  </Button>
                  <Button
                    type="button"
                    disabled={saving || uploading}
                    onClick={() => {
                      if (!draft.item) {
                        drafts.delete(draftKey);
                        if(draftKey)clearDeviceDraft(draftKey);
                      }
                      setDraft(undefined);
                      fail("");
                    }}
                  >
                    {t("Cancel", "Abbrechen")}
                  </Button>
                </form>
              )}
            </>
          )
        )}
        {failure && (
          <MessageBar role="alert" intent="error">
            <MessageBarBody>
              {failure}{" "}
              {!draft && (
                <Button onClick={refresh}>
                  {t("Retry", "Erneut versuchen")}
                </Button>
              )}
            </MessageBarBody>
          </MessageBar>
        )}
        {topic && post(topic, "topics")}
        {!!f && page && (
          <section>
            <Subtitle2 as="h3" block>
              {id
                ? t("Replies", "Antworten")
                : t("Topics · newest first", "Themen · neueste zuerst")}
            </Subtitle2>
            {!id&&<div className={css.actions}>
              <Checkbox checked={showArchived} label={t("Include archived discussions","Archivierte Diskussionen einschließen")} onChange={(_,d)=>showArchive(d.checked===true)}/>
              {(archiveFailed||archivePage?.partial)&&<small>{t("Archive status may be incomplete.","Archivstatus möglicherweise unvollständig.")}</small>}
            </div>}
            {displayed.map((item) =>
              id ? (
                post(item, "posts")
              ) : (
                <Link key={item.id} className={css.row} href={link(f, item.id)}>
                  <Avatar
                    aria-hidden="true"
                    color="colorful"
                    name={item.author}
                    size={36}
                  />
                  <div>
                    <strong>{item.title}</strong>
                    {archive.has(item.id)&&<Badge appearance="tint">{t("Archived","Archiviert")}</Badge>}
                    <span>
                      {item.author} · {stamp(item.created)}
                    </span>
                  </div>
                  {summary(f, item.id)}
                  <ChevronRightRegular aria-hidden="true" />
                </Link>
              ),
            )}
            {!displayed.length && (
              <p>
                {id
                  ? t("No replies yet.", "Noch keine Antworten.")
                  : t("No topics in this view.", "Keine Themen in dieser Ansicht.")}
              </p>
            )}
          </section>
        )}
        <footer>
          {after > 0 && (
            <Link href={link(f, id)}>{t("First page", "Erste Seite")}</Link>
          )}
          {page?.next && (
            <Link href={link(f, id, page.next)}>
              {t("Next page", "Weiter")}
              <ArrowRightRegular />
            </Link>
          )}
        </footer>
      </div>
    </FileSource.Provider>
  );
}
