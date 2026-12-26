import { randomBytes } from "node:crypto";
import {
  briefSchema,
  checked,
  closed,
  salonPostSchema,
  type Brief,
} from "../../../src/bethesda/rain/studioProtocol.js";
import { generateCase } from "../../../src/rain/collaboration/evaluation.js";
import { rosterSha256 } from "../../../src/rain/collaboration/roster.js";
import { sha256Json } from "../../../src/rain/sha256.js";
import { configured, localChat, salonFormat, salonInstructions } from "./provider.js";
import { Session } from "./session.js";
import plan from "./study-v1.json" with { type: "json" };

const nonce = () => randomBytes(16).toString("hex");
const token = { type: "string", pattern: "^[a-f0-9]{32}$" };
const sessionCommand = (action: string, extra = {}) =>
  closed({ action: { const: action }, key: token, ...extra });
const commands = {
  oneOf: [
    closed({ action: { const: "review" }, brief: briefSchema }),
    sessionCommand("start", {
      prefix: { type: "string", pattern: "^[a-f0-9]{8}$" },
      reviewed: { const: true },
    }),
    sessionCommand("advance", { expected: { type: "integer", minimum: 0, maximum: 7 } }),
    sessionCommand("redirect", { text: { type: "string", maxLength: 280 } }),
    ...["status", "pause", "resume", "end"].map((action) => sessionCommand(action)),
  ],
};
type Command =
  | { action: "review"; brief: Brief }
  | { action: "start"; key: string; prefix: string; reviewed: true }
  | { action: "advance"; key: string; expected: number }
  | { action: "redirect"; key: string; text: string }
  | { action: "status" | "pause" | "resume" | "end"; key: string };
const respond = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });
const refused = (status: number) => respond({ error: "Studio request refused" }, status);

/** Dev/preview only. Disabled by default. One single-use review and one local job.
 * No model names, addresses, limits, transcripts or evidence accepted on continuation. */
export function studioHandler(env: Record<string, string | undefined>, send = fetch) {
  const target = configured(env);
  const subject = generateCase("development", 0, 0x5241494e);
  let pending: { key: string; digest: string; brief: Brief; expires: number } | null =
    null;
  let job: { key: string; session: Session } | null = null;
  let cleanup: ReturnType<typeof setTimeout> | undefined;
  return async (req: Request, meta: { clientKey: string }) => {
    const url = new URL(req.url);
    if (
      !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(meta.clientKey) ||
      !["127.0.0.1", "[::1]", "localhost"].includes(url.hostname) ||
      url.search ||
      req.method !== "POST" ||
      req.headers.get("origin") !== url.origin ||
      req.headers.get("content-type") !== "application/json" ||
      req.headers.get("x-rain-studio") !== "1"
    )
      return refused(403);
    const local = await target;
    if (!local) return refused(503);
    try {
      const body = await req.text();
      if (Buffer.byteLength(body) > 4096) return refused(413);
      const cmd = checked<Command>(JSON.parse(body), commands);
      if (cmd.action === "review") {
        if (job?.session.active()) return refused(409);
        const key = nonce();
        const scope = {
          brief: cmd.brief,
          model: local.model,
          oscillator: subject.system,
          A: subject.omega_a,
          B: subject.omega_b,
          roster: rosterSha256(),
          policy: sha256Json(
            cmd.brief.mode === "salon"
              ? { plan, salonInstructions, salonFormat, salonPostSchema }
              : plan,
          ),
          key,
        };
        const digest = sha256Json(scope);
        pending = { key, digest, brief: cmd.brief, expires: performance.now() + 120000 };
        clearTimeout(cleanup);
        cleanup = setTimeout(() => {
          pending = null;
          job = null;
        }, 120000);
        cleanup.unref();
        return respond({ scope, digest });
      }
      if (cmd.action === "start") {
        const p = pending;
        if (
          !p ||
          p.key !== cmd.key ||
          p.expires <= performance.now() ||
          !p.digest.startsWith(cmd.prefix) ||
          job?.session.active()
        )
          return refused(403);
        pending = null;
        job = {
          key: cmd.key,
          session: new Session({
            id: nonce(),
            authorization: p.digest,
            brief: p.brief,
            subject,
            driver: {
              generation: "model",
              model: local.model,
              ask: localChat(local, send),
            },
          }),
        };
        clearTimeout(cleanup);
        cleanup = setTimeout(
          () => {
            job = null;
          },
          (p.brief.seconds + 900) * 1000,
        );
        cleanup.unref();
      }
      if (!job || job.key !== cmd.key) return refused(403);
      const s = job.session;
      if (cmd.action === "advance") {
        try {
          await s.advance(cmd.expected);
        } catch (error) {
          // The operator may have been reading when the clock ran out.
          // Preserve the terminal receipt. Other invalid turns remain errors.
          const last = s.snapshot();
          if (last.phase === "expired") return respond(last);
          throw error;
        }
      } else if (cmd.action === "redirect") s.control(cmd.action, cmd.text);
      else if (cmd.action !== "status" && cmd.action !== "start") s.control(cmd.action);
      return respond(s.snapshot());
    } catch {
      return refused(400);
    }
  };
}
