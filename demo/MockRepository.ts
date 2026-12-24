import {
  attachmentName,
  Report,
  ReportPage,
} from "../src/webparts/board/model";
import {
  Cursor,
  SearchPage,
  chunk,
  Hit,
  Signal,
  SignalPage,
  validSignal,
  Forum,
} from "../src/webparts/board/model";
import { Snapshot } from "../src/webparts/board/activity";
import {
  BoardData,
  Entry,
  Kind,
  Repository,
  clean,
  pageOf,
  Page,
} from "../src/webparts/board/model";
const forums = [
  ["Community", "Welcome & introductions", "Meet the people behind the posts."],
  [
    "Community",
    "Around the office",
    "Events, meetups and everyday conversation.",
  ],
  [
    "Knowledge exchange",
    "Microsoft 365",
    "Ask questions about Teams, SharePoint and automation.",
  ],
  [
    "Knowledge exchange",
    "Tips & tutorials",
    "Share a shortcut or walk someone through a solution.",
  ],
  ["Knowledge exchange", "Ideas & feedback", "Help shape our community."],
].map(([category, title, description], i) => ({
  category,
  title,
  description,
  id: i + 1,
}));
type Database = Record<Kind, Entry[]> & {
  extra?: Forum[];
  reactions?: Signal[];
  controls?: Signal[];
};
const key = "spfxbb.demo.v1";
function seed(): Database {
  const topics: Entry[] = [];
  const posts: Entry[] = [];
  const names = ["Sam Lee", "Mia Klein", "Alex Green", "Robin Park"];
  function add(kind: Kind, parent: number, title: string, body: string): void {
    const rows = kind === "topics" ? topics : posts;
    const id = rows.length + 1;
    const created = new Date(
      Date.now() - (30 - id - (kind === "posts" ? 16 : 0)) * 3600000,
    ).toISOString();
    rows.push({
      id,
      title,
      body,
      created,
      modified: created,
      parent,
      author: names[id % 4],
      owner: 2 + (id % 4),
      version: "1",
    });
  }
  for (const channel of [
    "Finance",
    "Design",
    "Service",
    "Marketing",
    "Operations",
    "HR",
    "Sales",
    "Research",
    "Support",
    "Product",
    "Engineering",
  ]) {
    add(
      "topics",
      1,
      "Meet the " + channel + " team",
      "Welcome to " +
        channel +
        "! What would you like to learn about our work?",
    );
  }
  add(
    "topics",
    1,
    "Introduce yourself here",
    "Where are you based and what are you working on this week?",
  );
  add(
    "posts",
    12,
    "",
    "Hi from Copenhagen! I’m working on making our onboarding easier to follow.",
  );
  add(
    "topics",
    2,
    "Lunch club on Thursday",
    "We are meeting in the courtyard at noon. Everyone is welcome!",
  );
  add(
    "topics",
    3,
    "How do you organize shared documents?",
    "Our team is moving away from nested folders. What has worked well for you?",
  );
  add(
    "posts",
    14,
    "",
    "We use a project column and save a filtered view for each team.",
  );
  add(
    "topics",
    4,
    "Quick tip for sharing a Teams message",
    "Open the message menu and choose Copy link. Recipients still need access to the conversation.",
  );
  return { topics, posts };
}
export class MockRepository implements Repository {
  public get scope(): string {
    return this.reader ? "demo-reader" : "demo-member";
  }
  public async snapshot(): Promise<Snapshot> {
    return { ...this.read(), partial: false };
  }
  public constructor(
    private reader = false,
    private admin = false,
  ) {}
  private read(): Database {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
    const db = seed();
    localStorage.setItem(key, JSON.stringify(db));
    return db;
  }
  public async open(): Promise<BoardData> {
    return {
      forums: forums.concat(this.read().extra || []),
      admin: this.admin && !this.reader,
      user: 1,
      name: "Jamie Morgan",
      write: !this.reader,
      edit: !this.reader,
    };
  }
  public async page(kind: Kind, parent: number, after?: number): Promise<Page> {
    const desc = kind === "topics";
    const rows = this.read()[kind].filter(
      (e) =>
        e.parent === parent && (!after || (desc ? e.id < after : e.id > after)),
    );
    return pageOf(desc ? rows.reverse() : rows);
  }
  public async topic(id: number): Promise<Entry> {
    const row = this.read().topics.find((x) => x.id === id);
    if (!row) throw new Error("404");
    return row;
  }
  public async create(
    kind: Kind,
    parent: number,
    body: string,
    title?: string,
  ): Promise<number> {
    if (this.reader) throw new Error("403");
    const db = this.read();
    if (
      !(kind === "topics" ? forums.concat(db.extra || []) : db.topics).some(
        (x) => x.id === parent,
      )
    )
      throw new Error("404");
    const id = db[kind].length + 1;
    const now = new Date().toISOString();
    db[kind].push({
      parent,
      id,
      body: clean(body),
      title: kind === "topics" ? clean(title || "", 180) : "",
      owner: 1,
      author: "Jamie Morgan",
      created: now,
      modified: now,
      version: "1",
    });
    localStorage.setItem(key, JSON.stringify(db));
    return id;
  }
  public async update(kind: Kind, item: Entry, body: string): Promise<void> {
    const db = this.read();
    const row = db[kind].find((x) => x.id === item.id);
    if (this.reader || !row || row.owner !== 1) throw new Error("403");
    if (item.version !== row.version) throw new Error("412");
    row.body = clean(body);
    row.modified = new Date().toISOString();
    row.version = String(Number(row.version) + 1);
    localStorage.setItem(key, JSON.stringify(db));
  }
  public async topics(ids: number[]): Promise<Entry[]> {
    return this.read().topics.filter((x) => ids.indexOf(x.id) >= 0);
  }
  public async scan(cursor?: Cursor): Promise<SearchPage> {
    const db = this.read();
    const read = (kind: Kind): Entry[] =>
      db[kind]
        .filter((x) => !cursor || x.id < cursor[kind])
        .reverse()
        .slice(0, chunk + 1);
    const topics = read("topics"),
      posts = read("posts");
    const hits: Hit[] = topics.slice(0, chunk).map((topic) => ({ topic }));
    posts.slice(0, chunk).forEach((reply) => {
      const topic = db.topics.find((x) => x.id === reply.parent);
      if (topic) hits.push({ topic, reply });
    });
    const next = {
      topics: topics.length > chunk ? topics[chunk - 1].id : 0,
      posts: posts.length > chunk ? posts[chunk - 1].id : 0,
    };
    return { hits, next: next.topics || next.posts ? next : undefined };
  }
  public async signals(topic: number, control: boolean): Promise<SignalPage> {
    const rows = (this.read()[control ? "controls" : "reactions"] || [])
      .filter((r) => !topic || r.topic === topic)
      .reverse();
    return { rows: rows.slice(0, 500), partial: rows.length > 500 };
  }
  public async signal(
    topic: number,
    target: string,
    value: string,
    previous?: Signal,
  ): Promise<void> {
    const control = target === "pin" || target === "answer";
    if (this.reader || (control && !this.admin)) throw new Error("403");
    validSignal(control, target, value);
    const db = this.read(),
      field = control ? "controls" : "reactions",
      rows = db[field] || [];
    if (previous) {
      const row = rows.find((x) => x.id === previous.id);
      if (
        !row ||
        row.user !== 1 ||
        row.topic !== topic ||
        row.target !== target
      )
        throw new Error("403");
      if (row.version !== previous.version) throw new Error("412");
      row.version = String(Number(row.version) + 1);
      row.value = value;
    } else
      rows.push({
        topic,
        id: rows.length + 1,
        user: 1,
        target,
        value,
        version: "1",
      });
    db[field] = rows;
    localStorage.setItem(key, JSON.stringify(db));
  }
  public async addForum(
    category: string,
    title: string,
    description: string,
  ): Promise<void> {
    if (this.reader || !this.admin) throw new Error("403");
    const db = this.read();
    db.extra = db.extra || [];
    db.extra.push({
      id: forums.length + db.extra.length + 1,
      category: clean(category, 80),
      title: clean(title, 120),
      description: clean(description, 500),
    });
    localStorage.setItem(key, JSON.stringify(db));
  }
  private tickets(): Report[] {
    return JSON.parse(localStorage.getItem("spfxbb.demo.reports") || "[]");
  }
  public async report(
    topic: number,
    reply: number,
    reason: string,
  ): Promise<void> {
    if (this.reader) throw new Error("403");
    const rows = this.tickets();
    rows.unshift({
      id: rows.length + 1,
      topic,
      reply,
      reason: clean(reason, 500),
      author: "Jamie Morgan",
      created: new Date().toISOString(),
      version: "1",
      closed: false,
    });
    localStorage.setItem("spfxbb.demo.reports", JSON.stringify(rows));
  }
  public async reports(before?: number): Promise<ReportPage> {
    if (!this.admin || this.reader) throw new Error("403");
    const rows = this.tickets().filter((x) => !before || x.id < before);
    return {
      rows: rows.slice(0, 20),
      next: rows.length > 20 ? rows[19].id : undefined,
    };
  }
  public async resolve(report: Report): Promise<void> {
    if (!this.admin || this.reader) throw new Error("403");
    const rows = this.tickets(),
      r = rows.find((x) => x.id === report.id);
    if (!r || r.version !== report.version) throw new Error("412");
    r.closed = true;
    r.version = String(Number(r.version) + 1);
    localStorage.setItem("spfxbb.demo.reports", JSON.stringify(rows));
  }
  private file(name: string, value?: File): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("spfxbb.demo.files", 1);
      open.onerror = () => reject(open.error);
      open.onupgradeneeded = () => open.result.createObjectStore("files");
      open.onsuccess = () => {
        const db = open.result,
          tx = db.transaction("files", value ? "readwrite" : "readonly");
        const store = tx.objectStore("files");
        const request = value ? store.add(value, name) : store.get(name);
        tx.oncomplete = () => {
          db.close();
          if (value || request.result) resolve(value || request.result);
          else reject(new Error("Missing file"));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  }
  public async upload(file: File): Promise<string> {
    if (this.reader) throw new Error("403");
    const name = await attachmentName(file);
    await this.file(name, file);
    return "https://spfxbb.invalid/" + name;
  }
  public async download(name: string): Promise<Blob> {
    return this.file(name);
  }
}
