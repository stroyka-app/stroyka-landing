// A stand-in for the edge function estimate-page of job-costing-app: it speaks the contract at the
// top of that index.ts and keeps estimates in memory. Never the real one, never a database.
//
//   POST /                          the door itself, with X-Estimate-Secret
//   PUT  /control/<code>            a new estimate: {state, version, company, snapshot, chat?, was?, answer?}
//   PATCH /control/<code>           change it from the boss's side; {gone: true} takes the link back
//   POST /control/<code>/next       [how, ...] what happens to the next calls that are not reads:
//                                   "lost" saved, but the answer is 503; "down" 503, nothing saved;
//                                   "late" 503 now, saved only at the next release;
//                                   "slow_down"; "hang" no answer; "hold" or
//                                   "hold:down" waits for the next line. {read: [how, ...]} for reads
//   POST /control/<code>/release    lets every held call go on; with a number, only the first so many
//   GET  /control/<code>            {estimate, calls, headers}: headers are those of every call
import { createServer } from "node:http";

const PORT = Number(process.env.DOOR_PORT ?? 3951);
const SECRET = process.env.ESTIMATE_PAGE_SECRET ?? "test-secret";
const STATUS = { ok: 200, changed: 200, already: 200, bad_input: 400, unauthorized: 401, gone: 404, slow_down: 429, unavailable: 503 };
const estimates = new Map();

const at = () => new Date().toISOString();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// As the door cleans what is written (its logic.ts): no control characters, no marks that turn text.
const CONTROLS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;
const clean = (raw) => raw.toWellFormed().replace(/\r\n?|[\u2028\u2029]/g, "\n").replace(CONTROLS, "").trim();
const canBeSeen = (s) => /[\p{L}\p{N}\p{P}\p{S}]/u.test(s.replace(/\p{Default_Ignorable_Code_Point}/gu, ""));
const WORDS_MAX = 1000;

function viewOf(e) {
  const { state, version, company, snapshot, chat, was, answer } = e;
  return { state, version, company, snapshot, ...(was && e.seen !== version ? { was } : {}), chat, ...(answer ? { answer } : {}) };
}

function save(e, call) {
  const { do: what, version, request } = call;
  if (what === "read") return ["ok", viewOf(e)];
  if (what === "report") {
    e.reports.push(call);
    return ["ok"];
  }
  if (what === "seen") {
    if (version !== e.version) return ["changed", viewOf(e)];
    e.seen = version;
    return ["ok"];
  }
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(request ?? "")) return ["bad_input"];
  const said = clean((what === "ask" ? call.text : call.words) ?? "");
  if ([...said].length > WORDS_MAX || (what === "ask" && !canBeSeen(said))) return ["bad_input"];
  // The same question is the same words about the same line, whatever version the page had.
  const content = what === "ask" ? { what, said, line: call.line } : { ...call, visitor: undefined };
  const before = e.requests.get(request);
  if (before) {
    if (!same(before, content)) return what === "ask" ? ["bad_input"] : ["already", viewOf(e)];
    return ["ok", viewOf(e)];
  }
  if (what === "ask") {
    // A question without a line is taken whatever version it was asked in.
    const line = e.snapshot.work.find((l) => l.id === call.line)?.text;
    if (call.line && !line) return [version === e.version ? "bad_input" : "changed", viewOf(e)];
    e.chat.push({ from: "client", text: said, ...(line ? { line } : {}), at: at() });
  } else {
    if (version !== e.version || e.state === "expired") return ["changed", viewOf(e)];
    if (e.state === "approved" || (what === "decline" && e.state === "declined")) return ["already", viewOf(e)];
    e.state = what === "approve" ? "approved" : "declined";
    e.answer = {
      kind: e.state, at: at(), by_phone: false,
      ...(call.name ? { name: call.name } : {}),
      ...(call.reason ? { reason: call.reason } : {}),
      ...(call.signature ? { signature: call.signature } : {}),
    };
    if (canBeSeen(said)) e.chat.push({ from: "client", text: said, at: at() });
  }
  e.requests.set(request, content);
  return ["ok", viewOf(e)];
}

async function bodyOf(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : undefined;
}

createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body ?? {}));
  };
  const [, area, code, what] = (req.url ?? "/").split("/");
  const body = await bodyOf(req);
  if (area === "control") {
    if (req.method === "PUT") {
      estimates.set(code, { chat: [], seen: 0, requests: new Map(), reports: [], calls: [], headers: [], next: [], nextRead: [], held: [], ...body });
      return send(200);
    }
    const e = estimates.get(code);
    if (!e) return send(code ? 404 : 200);
    if (req.method === "PATCH") Object.assign(e, body);
    if (req.method === "POST" && what === "next") {
      if (Array.isArray(body)) e.next.push(...body);
      else e.nextRead.push(...body.read);
    }
    if (what === "release") e.held.splice(0, body ?? e.held.length).forEach((go) => go());
    return send(200, { held: e.held.length, estimate: viewOf(e), calls: e.calls, headers: e.headers, reports: e.reports, seen: e.seen });
  }
  const reply = (name, view) => send(STATUS[name], { reply: name, ...view });
  if (req.headers["x-estimate-secret"] !== SECRET) return reply("unauthorized");
  const e = estimates.get(body?.code);
  e?.headers.push(req.headers);
  if (!/^[0-9a-f.:]{3,45}$/i.test(body?.visitor ?? "")) return reply("bad_input");
  if (!e || e.gone) {
    e?.calls.push(body);
    return reply("gone", { state: "gone" });
  }
  e.calls.push(body);
  let how = body.do === "read" ? e.nextRead.shift() : body.do === "seen" ? undefined : e.next.shift();
  if (how?.startsWith("hold")) {
    await new Promise((go) => e.held.push(go));
    how = how.split(":")[1];
    if (e.gone) return reply("gone", { state: "gone" });
  }
  if (how === "down") return reply("unavailable");
  if (how === "late") {
    e.held.push(() => save(e, body));
    return reply("unavailable");
  }
  if (how === "bad_input") return reply("bad_input");
  if (how === "changed") return reply("changed", viewOf(e));
  if (how === "slow_down") return reply("slow_down");
  if (how === "hang") return undefined;
  const [name, view] = save(e, body);
  return how === "lost" ? reply("unavailable") : reply(name, view);
}).listen(PORT, "127.0.0.1", () => console.log(`door on ${PORT}`));
