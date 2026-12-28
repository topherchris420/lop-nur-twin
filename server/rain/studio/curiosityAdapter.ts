/**
 * Server composition point only. No route, default provider or network client.
 * Create one adapter per approved run, alongside the core's per-step approval.
 */
import type {
  Adapter,
  Backend,
  Reply,
  Request,
} from "../../../src/rain/curiosity/protocol.js";
import {
  isPerspective,
  type Perspective,
} from "../../../src/rain/meeting/perspectives.js";
import { MODEL_ID, UNSAFE_TEXT } from "../../../src/rain/protocol.js";

export type OperatorGrant = {
  approved: true;
  backend: Backend;
  endpoint: string;
  hosted?: { approved: true; allowedEndpoints: readonly string[] };
  seconds: number;
  calls: number;
  tokens: number;
  costMicros: number;
};

/**
 * Trusted, separately reviewed implementation required. It must enforce the
 * pinned destination (including DNS), tokenizer/template envelope and response
 * byte cap before consuming resources. Single stateless completion, no tools,
 * forwarding, redirects, retries, shared chat state or training. Keep secrets
 * in that implementation. Neither the browser nor a model supplies it.
 */
export type Transport = (
  input: Readonly<
    Pick<Request, "system" | "context" | "maxInputTokens" | "maxOutputTokens"> & {
      endpoint: string;
      model: string;
    }
  >,
  signal: AbortSignal,
) => Promise<Reply & { model: string }>;

function bounded(n: number, max: number, min = 1) {
  return Number.isSafeInteger(n) && n >= min && n <= max;
}

function approvedTarget({ endpoint, backend, hosted }: OperatorGrant) {
  if (typeof endpoint !== "string" || endpoint.length > 512 || !URL.canParse(endpoint))
    return false;
  const url = new URL(endpoint);
  // Exact, canonical targets only. Reject userinfo, queries, fragments,
  // ambiguous escaping, implicit paths and normalized address spellings.
  if (
    url.href !== endpoint ||
    url.origin + url.pathname !== endpoint ||
    !/^\/[a-zA-Z0-9._:/-]*$/.test(url.pathname)
  )
    return false;
  if (backend.kind === "local")
    return (
      url.protocol === "http:" &&
      ["127.0.0.1", "[::1]"].includes(url.hostname) &&
      bounded(Number(url.port), 65535) &&
      !/cloud/i.test(backend.model)
    );
  return (
    backend.kind === "hosted" &&
    hosted?.approved === true &&
    Array.isArray(hosted.allowedEndpoints) &&
    hosted.allowedEndpoints.includes(endpoint) &&
    url.protocol === "https:" &&
    !url.port &&
    /^(?:[a-z0-9][a-z0-9-]{0,62}\.)+[a-z]{2,63}$/.test(url.hostname) &&
    !/\.(?:local|localhost|internal)$/.test(url.hostname)
  );
}

export function curiosityAdapter(
  grant: OperatorGrant | null,
  transport?: Transport,
): Adapter | null {
  if (grant == null) return null;
  const { endpoint, seconds, calls, tokens, costMicros } = grant;
  const { kind, provider, model, inputPerMillion, outputPerMillion } = grant.backend;
  if (
    grant.approved !== true ||
    typeof transport !== "function" ||
    typeof provider !== "string" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(provider) ||
    typeof model !== "string" ||
    !MODEL_ID.test(model) ||
    /mock|stand-in|scripted/i.test(model) ||
    !bounded(inputPerMillion, 1_000_000_000, 0) ||
    !bounded(outputPerMillion, 1_000_000_000, 0) ||
    (kind === "hosted" && (!inputPerMillion || !outputPerMillion || !costMicros)) ||
    !bounded(seconds, 600) ||
    !bounded(calls, 16) ||
    !bounded(tokens, 262144) ||
    !bounded(costMicros, 5_000_000, 0) ||
    !approvedTarget(grant)
  )
    throw new Error("Curiosity model grant refused");

  const send = transport;
  const backend = Object.freeze({
    kind,
    provider,
    model,
    inputPerMillion,
    outputPerMillion,
  });
  const deadline = performance.now() + seconds * 1000;
  const ids = new Set<string>();
  const seats = new Set<Perspective>();
  let attempts = 0,
    reserved = 0,
    spent = 0,
    busy = false;
  function open(seat: Perspective, sessionId: string) {
    if (
      !isPerspective(seat) ||
      typeof sessionId !== "string" ||
      !/^[0-9a-f]{32}$/.test(sessionId) ||
      ids.has(sessionId) ||
      seats.has(seat) ||
      performance.now() >= deadline
    )
      throw new Error("Curiosity session refused");
    ids.add(sessionId);
    seats.add(seat);
    async function generate(request: Request, signal: AbortSignal): Promise<Reply> {
      const { system, context, maxInputTokens, maxOutputTokens } = request;
      const left = Math.floor(deadline - performance.now());
      if (
        busy ||
        signal.aborted ||
        left <= 0 ||
        request.sessionId !== sessionId ||
        request.seat !== seat ||
        !bounded(maxInputTokens, 32768) ||
        !bounded(maxOutputTokens, 1536) ||
        typeof system !== "string" ||
        typeof context !== "string" ||
        !system.length ||
        !context.length ||
        system.length + context.length > maxInputTokens ||
        Buffer.byteLength(system) + Buffer.byteLength(context) + 128 > maxInputTokens ||
        UNSAFE_TEXT.test(system) ||
        UNSAFE_TEXT.test(context)
      )
        throw new Error("Curiosity request refused");

      const maximum = maxInputTokens + maxOutputTokens;
      const price = Math.ceil(
        (maxInputTokens * inputPerMillion + maxOutputTokens * outputPerMillion) /
          1_000_000,
      );
      if (attempts >= calls || reserved + maximum > tokens || spent + price > costMicros)
        throw new Error("Curiosity grant exhausted");

      // Reserve the worst case before dispatch, including failures and interruptions.
      attempts++;
      reserved += maximum;
      spent += price;
      busy = true;
      const stop = AbortSignal.any([signal, AbortSignal.timeout(left)]);
      const invoke = async () => {
        try {
          return await send(
            Object.freeze({
              endpoint,
              model,
              system,
              context,
              maxInputTokens,
              maxOutputTokens,
            }),
            stop,
          );
        } finally {
          // Even an uncooperative transport cannot overlap a subsequent call.
          busy = false;
        }
      };
      let abort!: () => void;
      const cancelled = new Promise<never>((_, reject) => {
        abort = () => reject(new Error("Interrupted"));
        stop.addEventListener("abort", abort, { once: true });
      });
      try {
        const reply = await Promise.race([invoke(), cancelled]);
        if (
          stop.aborted ||
          performance.now() >= deadline ||
          Object.getPrototypeOf(reply) !== Object.prototype ||
          reply.model !== model ||
          Object.keys(reply).length !== 4 ||
          !bounded(reply.inputTokens, maxInputTokens) ||
          !bounded(reply.outputTokens, maxOutputTokens) ||
          typeof reply.json !== "string" ||
          !reply.json.length ||
          reply.json.length > 16384 ||
          Buffer.byteLength(reply.json) > 16384
        )
          throw new Error("Rejected");
        // The core journals usage before interpreting even malformed JSON.
        return {
          json: reply.json,
          inputTokens: reply.inputTokens,
          outputTokens: reply.outputTokens,
        };
      } catch {
        // Do not put provider diagnostics, endpoints or credentials in the journal.
        throw new Error("Curiosity completion unavailable");
      } finally {
        stop.removeEventListener("abort", abort);
      }
    }
    return Object.freeze({ generate });
  }
  return Object.freeze({ backend, open });
}
