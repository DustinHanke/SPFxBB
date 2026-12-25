import {ownedImageName,safeImageBlob,maximumAttachmentBytes} from "./ImageAttachment";
import { boundedHistory,historyLimits,HistoryWindow,stopIfCancelled } from "./HistoryWindow";
import { acceptsPublicProfileStore, parsePublicProfile, validPublicProfile, PublicProfileData, PublicProfileRecord } from "./PublicProfile";
import { renamedTopicTitle } from "./model";
import { DirectoryProfileData, normalizeProperty, sameTenantPhoto } from "./DirectoryProfile";
import { acceptsPersonalStore, parsePersonalState, validatePersonalState, PersonalState, PersonalRecord, PersonalMetadata, PersonalField } from "./PersonalState";
import matrix from "./schema-matrix.json";
import { Field, Metadata, Probe, SchemaReport, assess, usable } from "./schema";
import { SearchEnvelope, searchPath, hydrate } from "./SearchIndex";
import { HistoryPage, Protection, SearchResult } from "./model";
import { attachmentName, Report, ReportPage, ReportDisposition } from "./model";
import {
  Cursor,
  SearchPage,
  chunk,
  Hit,
  Signal,
  SignalPage,
  validSignal,
  controlTarget,
} from "./model";
import { Snapshot, limit, Summary } from "./activity";
import type { SPHttpClient } from "@microsoft/sp-http";
import {
  BoardData,
  ForumRevision,
  clean,
  Entry,
  Kind,
  Page,
  pageOf,
  Repository,
  size,
} from "./model";

interface Row {
  Id: number;
  Title: string;
  BBParentId: number;
  BBText: string;
  Author: { Id: number; Title: string };
  Created: string;
  Modified: string;
  "@odata.etag"?: string;
  "odata.etag"?: string;
}
function entry(r: Row, headerETag = ""): Entry {
  return {
    id: r.Id,
    parent: r.BBParentId,
    title: r.Title,
    body: r.BBText,
    author: r.Author.Title,
    owner: r.Author.Id,
    created: r.Created,
    modified: r.Modified,
    version: r["@odata.etag"] || r["odata.etag"] || headerETag,
  };
}
const fields =
  "$select=Id,Title,BBParentId,BBText,Created,Modified,Author/Id,Author/Title&$expand=Author";
const lists = { topics: "BBTopics", posts: "BBPosts" };
function list(title: string): string {
  return "lists/getbytitle('" + title + "')";
}
function key(id: number): number {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid ID");
  return id;
}
export class SharePointRepository implements Repository {
  public get scope(): string {
    return this.url;
  }
  private pendingSnapshot?: Promise<Snapshot>;

  public async snapshot(): Promise<Snapshot> {
    if (this.pendingSnapshot) return this.pendingSnapshot;
    this.pendingSnapshot = this.loadSnapshot();
    try {
      return await this.pendingSnapshot;
    } finally {
      this.pendingSnapshot = undefined;
    }
  }

  private async loadSnapshot(): Promise<Snapshot> {
    const read = async (
      kind: Kind,
    ): Promise<{ items: Summary[]; partial: boolean }> => {
      const result = await this.request<{
        value: Row[];
        "@odata.nextLink"?: string;
        "odata.nextLink"?: string;
      }>(
        list(lists[kind]) +
          "/items?$select=Id,Title,BBParentId,Created,Author/Id,Author/Title&$expand=Author&$orderby=Id desc&$top=" +
          (limit + 1),
      );
      return {
        partial:
          result.value.length > limit ||
          !!result["@odata.nextLink"] ||
          !!result["odata.nextLink"],
        items: result.value
          .slice(0, limit)
          .reverse()
          .map((r) => ({
            id: r.Id,
            title: r.Title,
            parent: r.BBParentId,
            author: r.Author.Title,
            owner: r.Author.Id,
            created: r.Created,
          })),
      };
    };
    const [topics, posts] = await Promise.all([read("topics"), read("posts")]);
    return {
      topics: topics.items,
      posts: posts.items,
      partial: topics.partial || posts.partial,
    };
  }
  public constructor(
    private client: SPHttpClient,
    private url: string,
    private config: Parameters<SPHttpClient["fetch"]>[1],
  ) {}
  public async historyWindow(signal?:AbortSignal,includeReactions=true):Promise<HistoryWindow>{
    type Envelope={value:Row[];"@odata.nextLink"?:string;"odata.nextLink"?:string};
    const query=(path:string,before:number|undefined,take:number)=>path+
      (before?"&$filter=Id lt "+key(before):"")+"&$orderby=Id desc&$top="+(take+1);
    const more=(x:Envelope)=>!!x["@odata.nextLink"]||!!x["odata.nextLink"];
    const readSummary=(kind:Kind,maximum:number)=>boundedHistory<Summary>(async(before,take)=>{
      const result=await this.request<Envelope>(query(list(lists[kind])+"/items?$select=Id,Title,BBParentId,Created,Author/Id,Author/Title&$expand=Author",before,take));
      return {more:more(result),rows:result.value.map(row=>({id:row.Id,title:row.Title,parent:row.BBParentId,created:row.Created,owner:row.Author?.Id||0,author:row.Author?.Title||"—"}))};
    },maximum,200,signal);
    const readSignals=(control:boolean,maximum:number)=>boundedHistory<Signal>(async(before,take)=>{
      const result=await this.request<Envelope>(query(list(control?"BBControls":"BBReactions")+"/items?$select=Id,Title,BBParentId,BBText,Created,Modified,Author/Id,Author/Title&$expand=Author",before,take));
      return {more:more(result),rows:result.value.map(row=>({id:row.Id,topic:row.BBParentId,target:row.Title,value:row.BBText==="-"?"":row.BBText||"",user:row.Author?.Id||0,author:row.Author?.Title,created:row.Created,modified:row.Modified,version:row["@odata.etag"]||row["odata.etag"]||""}))};
    },maximum,250,signal);
    const [topics,posts]=await Promise.all([readSummary("topics",historyLimits.topics),readSummary("posts",historyLimits.replies)]);
    stopIfCancelled(signal);
    const [controls,reactions]=await Promise.all([readSignals(true,historyLimits.controls),includeReactions?readSignals(false,historyLimits.reactions):Promise.resolve({rows:[],partial:false})]);
    stopIfCancelled(signal);
    return {snapshot:{topics:topics.rows.reverse(),posts:posts.rows.reverse(),partial:topics.partial||posts.partial},controls,reactions};
  }
  private async request<T>(
    path: string,
    data?: object,
    version?: string,
    onRead?: (headers: Headers) => void,
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/json;odata.metadata=minimal",
    };
    if (data) headers["Content-Type"] = "application/json;odata.metadata=none";
    if (version) {
      headers["IF-MATCH"] = version;
      headers["X-HTTP-Method"] = "MERGE";
    }
    for (let attempt = 0; ; attempt++) {
      const result = await this.client.fetch(
        this.url +
          (path.indexOf("/_api/") === 0 ? path : "/_api/web/" + path),
        this.config,
        {
          method: data ? "POST" : "GET",
          headers,
          body: data ? JSON.stringify(data) : undefined,
        },
      );
      if (
        !data &&
        attempt < 2 &&
        (result.status === 429 || result.status === 503)
      ) {
        const delay = Number(result.headers.get("Retry-After") || 2 ** attempt);
        if (Number.isFinite(delay) && delay >= 0 && delay <= 10) {
          await new Promise((resolve) => setTimeout(resolve, delay * 1000));
          continue;
        }
      }
      if (!result.ok) throw new Error(String(result.status));
      onRead?.(result.headers);
      return result.status === 204 ? (undefined as T) : await result.json();
    }
  }
  public async open(): Promise<BoardData> {
    const rights = (name: string): Promise<number> =>
      this.request<{ EffectiveBasePermissions: { Low: string } }>(
        list(name) + "?$select=EffectiveBasePermissions",
      ).then((x) => Number(x.EffectiveBasePermissions.Low));
    const [me, forums, t, p, a] = await Promise.all([
      this.request<{ Id: number; Title: string }>(
        "currentuser?$select=Id,Title",
      ),
      this.request<{
        value: {
          Id: number;
          Title: string;
          BBCategory: string;
          BBText: string;
        }[];
      }>(
        list("BBForums") +
          "/items?$select=Id,Title,BBCategory,BBText&$orderby=Id&$top=101",
      ),
      rights(lists.topics),
      rights(lists.posts),
      rights("BBForums"),
    ]);
    if (forums.value.length > 100) throw new Error("Catalog limit");
    return {
      user: me.Id,
      admin: !!(a & 2),
      name: me.Title,
      write: !!(t & p & 2),
      edit: !!(t & p & 4),
      forums: forums.value.map((r) => ({
        id: r.Id,
        title: r.Title,
        category: r.BBCategory,
        description: r.BBText,
      })),
    };
  }
  public async page(kind: Kind, parent: number, after?: number): Promise<Page> {
    const desc = kind === "topics";
    const cursor = after
      ? " and Id " + (desc ? "lt " : "gt ") + key(after)
      : "";
    const query =
      fields +
      "&$filter=BBParentId eq " +
      key(parent) +
      cursor +
      "&$orderby=Id " +
      (desc ? "desc" : "asc") +
      "&$top=" +
      (size + 1);
    const rows = await this.request<{ value: Row[]; "@odata.nextLink"?: string; "odata.nextLink"?: string }>(
      list(lists[kind]) + "/items?" + query,
    );
    const result=pageOf(rows.value.map(row=>entry(row)));
    if(!result.next&&(rows["@odata.nextLink"]||rows["odata.nextLink"])){
      if(!result.entries.length)throw Error("Invalid page");
      result.next=result.entries[result.entries.length-1].id;
    }
    return result;
  }
  public async topic(id: number): Promise<Entry> {
    // Only the original single-item response can supply an item ETag via HTTP.
    let headerETag = "";
    const row = await this.request<Row>(
      list(lists.topics) + "/items(" + key(id) + ")?" + fields,
      undefined,
      undefined,
      (headers) => {
        headerETag = headers?.get("ETag") || "";
      },
    );
    return entry(row, headerETag);
  }
  public async create(
    kind: Kind,
    parent: number,
    body: string,
    title?: string,
    requestId?: string,
    requireProtection = false,
  ): Promise<number> {
    const payload = {
      Title: kind === "topics" ? clean(title || "", 180) : "Reply",
      BBText: clean(body),
      BBParentId: key(parent),
    };
    const path = list(lists[kind]) + "/items";
    if (requireProtection && !requestId) throw Error("request.invalid");
    if (!requestId)
      return (await this.request<{ Id: number }>(path, payload)).Id;
    if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId))
      throw new Error("400");
    const mode = await this.protection(kind);
    if (mode === "legacy" && !requireProtection)
      return (await this.request<{ Id: number }>(path, payload)).Id;
    if (mode === "denied") throw Error("permission.read");
    if (mode === "invalid") throw Error("request.invalid");
    if (mode !== "enabled") throw new Error("schema.unreadable");
    const me = await this.request<{ Id: number }>("currentuser?$select=Id");
    try {
      const item = await this.request<{ Id: number }>(path, {
        ...payload,
        [matrix.requestField]: requestId,
      });
      return key(item.Id);
    } catch (error) {
      const code = (error as Error).message;
      if (
        /^\d{3}$/.test(code) &&
        !["400", "409", "500", "502", "504"].some((c) => c === code)
      )
        throw error;
      // A status alone cannot prove that a previous submission succeeded.
      let found: { value: Array<Row & Record<string, unknown>> };
      try {
        found = await this.request(
          path +
            "?$select=Id,Title,BBParentId,BBText," +
            matrix.requestField +
            ",Author/Id&$expand=Author&$filter=" +
            matrix.requestField +
            " eq '" +
            requestId +
            "'&$top=2",
        );
      } catch {
        throw new Error("request.unknown");
      }
      if (
        !Array.isArray(found.value) ||
        !Number.isSafeInteger(me.Id) ||
        me.Id < 1
      )
        throw new Error("request.unknown");
      if (!found.value.length) {
        if (code === "400" || code === "409") throw error;
        throw new Error("request.unknown");
      }
      const row = found.value[0];
      if (
        found.value.length !== 1 ||
        row[matrix.requestField] !== requestId ||
        row.Author?.Id !== me.Id ||
        row.BBParentId !== parent ||
        row.Title !== payload.Title ||
        row.BBText !== payload.BBText
      )
        throw new Error("request.mismatch");
      return key(row.Id);
    }
  }
  public async update(kind: Kind, item: Entry, body: string): Promise<void> {
    const version = item.version?.trim();
    if (!version || version === "*") throw new Error("Missing ETag");
    await this.request(
      list(lists[kind]) + "/items(" + key(item.id) + ")",
      { BBText: clean(body) },
      version,
    );
  }
  public async directoryProfile(user:number):Promise<DirectoryProfileData>{
    const person=await this.request<{Id:number;LoginName:string}>("siteusers/getbyid("+key(user)+")?$select=Id,LoginName");
    if(person.Id!==user||typeof person.LoginName!=="string"||!person.LoginName||person.LoginName.length>512)throw Error("404");
    const account=encodeURIComponent("'"+person.LoginName.replace(/'/g,"''")+"'").replace(/'/g,"%27");
    const get=async(property:string):Promise<unknown>=>{
      try{
        const result=await this.request<{value?:unknown;d?:{GetUserProfilePropertyFor?:unknown}}>("/_api/SP.UserProfiles.PeopleManager/GetUserProfilePropertyFor(accountName=@v,propertyName='"+property+"')?@v="+account);
        return result.value??result.d?.GetUserProfilePropertyFor;
      }catch{return undefined;}
    };
    const [department,position,photo]=await Promise.all([get("Department"),get("Title"),get("PictureURL")]);
    return {department:normalizeProperty(department),position:normalizeProperty(position),photo:sameTenantPhoto(photo,this.url)};
  }
  private async profileRead(user:number):Promise<{me:number;write:boolean;record:PublicProfileRecord|null}>{
    key(user);
    const path=list("BBProfiles");
    const [me,meta,fields]=await Promise.all([
      this.request<{Id:number}>("currentuser?$select=Id"),
      this.request<PersonalMetadata>(path+"?$select=BaseTemplate,ReadSecurity,WriteSecurity,EnableVersioning,EffectiveBasePermissions"),
      this.request<{value:PersonalField[]}>(path+"/fields?$select=InternalName,TypeAsString,Indexed,EnforceUniqueValues&$filter=InternalName eq 'Title' or InternalName eq 'BBText'")
    ]);
    if(!Number.isSafeInteger(me.Id)||me.Id<1||!acceptsPublicProfileStore(meta,fields.value))throw Error("profile.config");
    const title="user-"+user,write=(Number(meta.EffectiveBasePermissions.Low)&6)===6;
    type Row={Id:number;Title:string;BBText:string;Author:{Id:number;Title:string};"@odata.etag"?:string;"odata.etag"?:string};
    const select="?$select=Id,Title,BBText,Author/Id,Author/Title&$expand=Author";
    const rows=await this.request<{value:Row[];"@odata.nextLink"?:string;"odata.nextLink"?:string}>(path+"/items"+select+"&$filter=Title eq '"+title+"' and Author/Id eq "+user+"&$top=2");
    if(rows.value.length>1||rows["@odata.nextLink"]||rows["odata.nextLink"])throw Error("profile.conflict");
    if(!rows.value.length)return {me:me.Id,write,record:null};
    const id=key(rows.value[0].Id);
    let version="";
    const item=await this.request<Row>(path+"/items("+id+")"+select,undefined,undefined,h=>{version=h?.get("ETag")||"";});
    if(item.Id!==id||item.Title!==title||item.Author?.Id!==user)throw Error("403");
    const etag=item["@odata.etag"]||item["odata.etag"]||version;
    if(!etag?.trim()||etag.trim()==="*")throw Error("Missing ETag");
    return {me:me.Id,write,record:{id,owner:user,name:item.Author.Title,version:etag,profile:parsePublicProfile(item.BBText)}};
  }
  public async publicProfile(user:number):Promise<PublicProfileRecord|null>{try{return (await this.profileRead(user)).record;}catch(e){if((e as Error).message==="404")throw Error("profile.config");throw e;}}
  public async savePublicProfile(profile:PublicProfileData,previous:PublicProfileRecord|null):Promise<void>{
    const payload=JSON.stringify(validPublicProfile(profile));
    const me=await this.request<{Id:number}>("currentuser?$select=Id");
    const current=await this.profileRead(key(me.Id));
    const {record}=current;
    if(current.me!==me.Id||!current.write||previous&&previous.owner!==me.Id)throw Error("403");
    if(!record&&previous||record&&(!previous||previous.id!==record.id||previous.version!==record.version))throw Error("412");
    if(record)await this.request(list("BBProfiles")+"/items("+record.id+")",{BBText:payload},record.version);
    else await this.request(list("BBProfiles")+"/items",{Title:"user-"+me.Id,BBText:payload});
  }
  private async personalRead():Promise<{user:number;write:boolean;record:PersonalRecord|null}>{
    const path=list("BBPersonal");
    const [me,meta,fields]=await Promise.all([
      this.request<{Id:number}>("currentuser?$select=Id"),
      this.request<PersonalMetadata>(path+"?$select=BaseTemplate,ReadSecurity,WriteSecurity,EnableVersioning,EffectiveBasePermissions"),
      this.request<{value:PersonalField[]}>(path+"/fields?$select=InternalName,TypeAsString,Indexed,EnforceUniqueValues&$filter=InternalName eq 'Title' or InternalName eq 'BBText'")
    ]);
    if(!Number.isSafeInteger(me.Id)||me.Id<1||!acceptsPersonalStore(meta,fields.value))throw Error("personal.config");
    const user=me.Id,write=(Number(meta.EffectiveBasePermissions.Low)&6)===6;
    type Row={Id:number;Title:string;BBText:string;Author:{Id:number};"@odata.etag"?:string;"odata.etag"?:string};
    const select="?$select=Id,Title,BBText,Author/Id&$expand=Author";
    const title="user-"+user;
    const rows=await this.request<{value:Row[];"@odata.nextLink"?:string;"odata.nextLink"?:string}>(path+"/items"+select+"&$filter=Title eq '"+title+"' and Author/Id eq "+user+"&$top=2");
    if(rows.value.length>1||rows["@odata.nextLink"]||rows["odata.nextLink"])throw Error("personal.conflict");
    if(!rows.value.length)return {user,write,record:null};
    const id=key(rows.value[0].Id);
    let version="";
    const item=await this.request<Row>(path+"/items("+id+")"+select,undefined,undefined,h=>{version=h?.get("ETag")||"";});
    if(item.Id!==id||item.Title!==title||item.Author?.Id!==user)throw Error("403");
    const etag=item["@odata.etag"]||item["odata.etag"]||version;
    if(!etag?.trim()||etag.trim()==="*")throw Error("Missing ETag");
    return {user,write,record:{id,owner:user,version:etag,state:parsePersonalState(item.BBText)}};
  }
  public async personalState():Promise<PersonalRecord|null>{return (await this.personalRead()).record;}
  public async savePersonalState(state:PersonalState,previous:PersonalRecord|null):Promise<void>{
    const payload=JSON.stringify(validatePersonalState(state));
    const {user,write,record}=await this.personalRead();
    if(!write)throw Error("403");
    if(!record&&previous||record&&(!previous||previous.owner!==user||previous.id!==record.id||previous.version!==record.version))throw Error("412");
    if(record)await this.request(list("BBPersonal")+"/items("+record.id+")",{BBText:payload},record.version);
    else await this.request(list("BBPersonal")+"/items",{Title:"user-"+user,BBText:payload});
  }
  public async renameTopic(item:Entry,displayTitle:string):Promise<void>{
    const version=item.version?.trim();
    if(!version||version==="*")throw Error("Missing ETag");
    const board=await this.open();
    if(!board.admin&&!(board.edit&&board.user===item.owner))throw Error("403");
    if(!board.forums.some(f=>f.id===item.parent))throw Error("404");
    const title=renamedTopicTitle(item.title,displayTitle);
    await this.request(list(lists.topics)+"/items("+key(item.id)+")",{Title:title},version);
  }
  public async moveTopic(item: Entry, destination: number): Promise<void> {
    const version=item.version?.trim();
    if(!version||version==="*") throw Error("Missing ETag");
    key(item.id);key(destination);
    if(destination===item.parent) return;
    const board=await this.open();
    if(!board.admin)throw Error("403");
    if(!board.forums.some(f=>f.id===destination)||!board.forums.some(f=>f.id===item.parent))throw Error("404");
    await this.request(list(lists.topics)+"/items("+key(item.id)+")",{BBParentId:destination},version);
  }
  public async posts(ids: number[]): Promise<Entry[]> {
    return this.byIds("posts", ids);
  }
  public async topics(ids: number[]): Promise<Entry[]> {
    return this.byIds("topics", ids);
  }
  private async byIds(kind: Kind, ids: number[]): Promise<Entry[]> {
    if (!ids.length) return [];
    if (ids.length > chunk) throw new Error("Batch too large");
    const filter = ids.map((id) => "Id eq " + key(id)).join(" or ");
    const result = await this.request<{ value: Row[] }>(
      list(lists[kind]) +
        "/items?" +
        fields +
        "&$filter=(" +
        filter +
        ")&$top=" +
        chunk,
    );
    return result.value.map((row) => entry(row));
  }
  public async scan(cursor?: Cursor): Promise<SearchPage> {
    const read = async (kind: Kind): Promise<Entry[]> => {
      const before = cursor?.[kind];
      if (before === 0) return [];
      const result = await this.request<{ value: Row[] }>(
        list(lists[kind]) +
          "/items?" +
          fields +
          (before ? "&$filter=Id lt " + key(before) : "") +
          "&$orderby=Id desc&$top=" +
          (chunk + 1),
      );
      return result.value.map((row) => entry(row));
    };
    const [topics, posts] = await Promise.all([read("topics"), read("posts")]);
    const index = new Map<number, Entry>();
    topics.forEach((row) => index.set(row.id, row));
    const missing = Array.from(
      new Set(
        posts
          .slice(0, chunk)
          .map((row) => row.parent)
          .filter((id) => Number.isSafeInteger(id) && id > 0 && !index.has(id)),
      ),
    );
    (await this.topics(missing)).forEach((row) => index.set(row.id, row));
    const hits: Hit[] = topics.slice(0, chunk).map((topic) => ({ topic }));
    posts.slice(0, chunk).forEach((reply) => {
      const topic = index.get(reply.parent);
      if (topic) hits.push({ topic, reply });
    });
    const next = {
      topics: topics.length > chunk ? topics[chunk - 1].id : 0,
      posts: posts.length > chunk ? posts[chunk - 1].id : 0,
    };
    return { hits, next: next.topics || next.posts ? next : undefined };
  }
  public async signals(topic: number, control: boolean): Promise<SignalPage> {
    const rows = await this.request<{ value: Row[]; "@odata.nextLink"?: string; "odata.nextLink"?: string }>(
      list(control ? "BBControls" : "BBReactions") +
        "/items?$select=Id,Title,BBParentId,BBText,Created,Modified,Author/Id,Author/Title&$expand=Author" +
        (topic ? "&$filter=BBParentId eq " + key(topic) : "") +
        "&$orderby=Id desc&$top=501",
    );
    return {
      partial: rows.value.length > 500 || !!rows["@odata.nextLink"] || !!rows["odata.nextLink"],
      rows: rows.value.slice(0, 500).map((row) => ({
        topic: row.BBParentId,
        id: row.Id,
        user: row.Author.Id,
        author: row.Author.Title, created: row.Created, modified: row.Modified,
        target: row.Title,
        value: row.BBText === "-" ? "" : row.BBText || "",
        version: row["@odata.etag"] || row["odata.etag"] || "",
      })),
    };
  }
  public async signal(
    topic: number,
    target: string,
    value: string,
    previous?: Signal,
  ): Promise<void> {
    const control = controlTarget(target);
    validSignal(control, target, value);
    const path = list(control ? "BBControls" : "BBReactions") + "/items";
    if (previous) {
      if (
        !previous.version ||
        previous.version === "*" ||
        previous.target !== target || previous.topic !== topic
      )
        throw new Error("412");
      await this.request(
        path + "(" + key(previous.id) + ")",
        { BBText: value || "-" },
        previous.version,
      );
    } else if (value) {
      await this.request(path, {
        Title: target,
        BBParentId: key(topic),
        BBText: value,
      });
    }
  }
  public async forum(id: number): Promise<ForumRevision> {
    let header = "";
    const row = await this.request<{ Id: number; Title: string; BBCategory: string; BBText: string; "@odata.etag"?: string; "odata.etag"?: string }>(
      list("BBForums") + "/items(" + key(id) + ")?$select=Id,Title,BBCategory,BBText",
      undefined, undefined, headers=>{header=headers?.get("ETag")||"";}
    );
    if(row.Id!==id) throw Error("404");
    return {id:row.Id,title:row.Title,category:row.BBCategory,description:row.BBText,version:row["@odata.etag"]||row["odata.etag"]||header};
  }
  public async updateForum(forum: ForumRevision, category: string, title: string, description: string): Promise<void> {
    if(!forum.version?.trim()||forum.version.trim()==="*") throw Error("Missing ETag");
    await this.request(list("BBForums")+"/items("+key(forum.id)+")",
      {Title:clean(title,120),BBCategory:clean(category,80),BBText:clean(description,500)},forum.version);
  }
  public async addForum(
    category: string,
    title: string,
    description: string,
  ): Promise<void> {
    await this.request(list("BBForums") + "/items", {
      Title: clean(title, 120),
      BBCategory: clean(category, 80),
      BBText: clean(description, 500),
    });
  }
  public async report(
    topic: number,
    reply: number,
    reason: string,
  ): Promise<void> {
    await this.request(list("BBReports") + "/items", {
      Title: "open:" + String(reply ? key(reply) : 0),
      BBParentId: key(topic),
      BBText: clean(reason, 500),
    });
  }
  public async reports(before?: number): Promise<ReportPage> {
    const { value } = await this.request<{ value: Row[] }>(
      list("BBReports") +
        "/items?" +
        fields +
        (before ? "&$filter=Id lt " + key(before) : "") +
        "&$orderby=Id desc&$top=21",
    );
    return {
      rows: value.slice(0, 20).map((row) => {
        const e = entry(row);
        const id = Number(e.title.split(":")[1]);
        return {
          id: e.id,
          topic: e.parent,
          reply: Number.isSafeInteger(id) && id > 0 ? id : 0,
          reason: e.body,
          author: e.author,
          created: e.created,
          version: e.version,
          closed: e.title.indexOf("closed:") === 0,
          disposition: e.title.indexOf("closed:")===0 ? (e.title.split(":")[2]==="dismissed"?"dismissed":e.title.split(":")[2]==="actioned"?"actioned":"reviewed") : undefined,
        };
      }),
      next: value.length > 20 ? value[19].Id : undefined,
    };
  }
  public async resolve(report: Report, disposition:ReportDisposition="reviewed"): Promise<void> {
    if(["reviewed","dismissed","actioned","reopen"].indexOf(disposition)<0)throw Error("Invalid disposition");
    if (!report.version || report.version === "*") throw new Error("412");
    await this.request(
      list("BBReports") + "/items(" + key(report.id) + ")",
      { Title: disposition==="reopen" ? "open:"+report.reply : "closed:" + report.reply + (disposition==="reviewed"?"":":"+disposition) },
      report.version,
    );
  }
  public async upload(file: File): Promise<string> {
    const name = await attachmentName(file);
    const base = this.url.replace(/\/$/, "");
    const response = await this.client.fetch(
      base +
        "/_api/web/lists/getbytitle('BBFiles')/RootFolder/Files/add(url='" +
        name +
        "',overwrite=false)",
      this.config,
      {
        method: "POST",
        headers: {
          Accept: "application/json;odata.metadata=minimal",
          "Content-Type": "application/octet-stream",
        },
        body: await file.arrayBuffer(),
      },
    );
    if (!response.ok) throw new Error(String(response.status));
    const result = await response.json();
    const url = new URL(result.ServerRelativeUrl, base);
    if (
      url.origin !== new URL(base).origin ||
      !url.pathname.endsWith("/" + name)
    )
      throw new Error("Unexpected upload response");
    return url.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  }
  public async previewImage(href:string):Promise<Blob> {
    const name=ownedImageName(href,this.scope);
    if(!name)throw Error("Invalid attachment path");
    // Never fetch the supplied URL. Resolve the name through this web's actual library.
    const path=this.url.replace(/\/$/,"")+"/_api/web/lists/getbytitle('BBFiles')/RootFolder/Files('"+name+"')/$value";
    const response=await this.client.fetch(path,this.config,{method:"GET",headers:{Accept:"image/png,image/jpeg,application/octet-stream"},redirect:"error"});
    if(!response.ok||(response.url&&new URL(response.url).origin!==new URL(this.url).origin))throw Error(String(response.status));
    const bytes=Number(response.headers.get("Content-Length"));
    if(Number.isFinite(bytes)&&bytes>maximumAttachmentBytes)throw Error("Preview too large");
    return safeImageBlob(await response.blob(),name);
  }
  // Site owners can still check a missing BBControls list. Require Manage Permissions on the web.
  public async canDiagnose(): Promise<boolean> {
    const web = await this.request<{
      EffectiveBasePermissions: { Low: string };
    }>("?$select=EffectiveBasePermissions");
    return !!(Number(web.EffectiveBasePermissions.Low) & 33554432);
  }
  private async columns(name: string, requestOnly = false): Promise<Field[]> {
    const columns = await this.request<{ value: Field[] }>(
      list(name) +
        "/fields?$select=InternalName,TypeAsString,Indexed,EnforceUniqueValues,Required&$filter=" +
        (requestOnly
          ? "InternalName eq '" + matrix.requestField + "'"
          : "Hidden eq false") +
        "&$top=200",
    );
    if (
      !Array.isArray(columns.value) ||
      "@odata.nextLink" in columns ||
      "odata.nextLink" in columns
    )
      throw new Error("schema.unreadable");
    return columns.value;
  }
  public async protection(kind: Kind): Promise<Protection> {
    try {
      const fields = await this.columns(lists[kind], true);
      if (!fields.length) return "legacy";
      return usable(matrix, fields[0]) ? "enabled" : "invalid";
    } catch (e) {
      if ((e as Error).message === "403") return "denied";
      return "unknown";
    }
  }
  public async schema(): Promise<SchemaReport> {
    if (!(await this.canDiagnose())) throw new Error("403");
    const marker = await this.request<{ BBSchemaVersion?: string }>(
      "AllProperties",
    )
      .then((x) => x.BBSchemaVersion || "")
      .catch(() => undefined);
    const probes = await Promise.all(
      matrix.lists.map(async (spec): Promise<Probe> => {
        const name = spec.name;
        try {
          const meta = await this.request<Metadata>(
            list(name) +
              "?$select=BaseTemplate,ReadSecurity,WriteSecurity,EnableVersioning,EffectiveBasePermissions",
          );
          const fields = spec.template === 101 ? [] : await this.columns(name);
          return { name, meta, fields };
        } catch (e) {
          return { name, error: (e as Error).message };
        }
      }),
    );
    return assess(matrix, probes, marker);
  }
  public async versions(kind: Kind, id: number): Promise<HistoryPage> {
    type Version = {
      VersionLabel: string;
      Created: string;
      CreatedBy?: { Title: string };
      BBText?: string;
      Title?:string;
      BBParentId?:number;
    };
    try {
      const path=list(lists[kind])+"/items("+key(id)+")/versions?$select=VersionLabel,Created,CreatedBy/Title,BBText";
      type Result={value:Version[];[name:string]:unknown};
      let result:Result;
      try{result=await this.request<Result>(path+",Title,BBParentId&$expand=CreatedBy&$top=51");}
      catch(e){if((e as Error).message!=="400")throw e;result=await this.request<Result>(path+"&$expand=CreatedBy&$top=51");}
      if (
        !Array.isArray(result.value) ||
        result.value.some((x) => typeof x.BBText !== "string")
      )
        throw new Error("history.unavailable");
      return {
        more:
          result.value.length > 50 ||
          !!result["@odata.nextLink"] ||
          !!result["odata.nextLink"],
        rows: result.value.slice(0, 50).map((x) => ({
          modified: x.Created,
          label: x.VersionLabel,
          editor: x.CreatedBy?.Title || "—",
          text: x.BBText!,
          ...(typeof x.Title==="string"?{title:x.Title}:{}),
          ...(Number.isSafeInteger(x.BBParentId)?{parent:x.BBParentId}:{}),
        })),
      };
    } catch (e) {
      if ((e as Error).message === "404")
        throw new Error("history.unavailable");
      throw e;
    }
  }
  public async search(text: string, cursor?: Cursor): Promise<SearchResult> {
    let reason = "direct";
    if (text.trim() && (!cursor || cursor.start !== undefined)) {
      const ids = await Promise.all(
        [lists.topics, lists.posts].map((name) =>
          this.request<{ Id: string }>(list(name) + "?$select=Id").then((x) =>
            x.Id.toLowerCase().replace(/[{}]/g, ""),
          ),
        ),
      );
      const start = cursor?.start || 0;
      const path = searchPath(text, start, ids);
      let response: SearchEnvelope | undefined;
      try {
        response = await this.request<SearchEnvelope>(path);
      } catch (e) {
        reason = (e as Error).message;
        if (reason !== "403" && reason !== "400") throw e;
      }
      if (response)
        return hydrate(response, ids, start, (kind, keys) =>
          this.byIds(kind, keys),
        );
    }
    return {
      ...(await this.scan(cursor?.start === undefined ? cursor : undefined)),
      source: "fallback",
      reason,
    };
  }
}
