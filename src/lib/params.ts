/**
 * Validated URL query parameters.
 *
 * Every parameter this application reads is attacker-controlled: a link can
 * be handed to anyone, and the app is a public demo with no login. Nothing
 * here is privileged — the parameters pick a quality tier or place a camera —
 * but unchecked numbers still reach a renderer, a physics world and a spawn
 * placer, where `?quality=1e9`, `?at=1e308,0` or `?near=-0` turn into hangs,
 * NaN-poisoned matrices and a black screen.
 *
 * So all parsing goes through this module, and it obeys three rules:
 *
 * 1. **Reject before clamp.** A malformed value falls back to the default
 *    rather than being coerced (`Number("")` is 0, which is exactly the sort
 *    of accidental "valid" input that places a player at the origin).
 * 2. **Bound every number.** Finite, in range, and clamped to limits derived
 *    from the model itself where one exists.
 * 3. **Never throw.** A bad parameter must degrade to the default, because
 *    the alternative is a blank page for a reviewer who mistyped a link.
 *
 * Developer and capture parameters (`?near=`, `?stage=`, `?ao=`) keep working
 * exactly as documented in AGENTS.md — they are bounded, not removed.
 */

import { SITE_SIZE } from "./layout";

/** Longest raw parameter value considered at all. */
const MAX_VALUE_LENGTH = 64;

/** Ids are model slugs: lowercase, digits, hyphens. */
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** Dates are ISO calendar dates and nothing else. */
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The text of a parameter value, bounded. TanStack Router parses search values
 * as JSON before a route's `validateSearch` sees them, so `?distance=500`
 * arrives as the number 500, `?includeUnknown=true` as a boolean and
 * `?distance=1e309` as Infinity. Every rule here is written against the text a
 * visitor typed, so a parsed number or boolean is read back as its text and
 * judged by the same rule — `Infinity` still fails `finiteNumber`. Rejecting
 * them outright once made the router fall back to the raw value instead.
 */
function boundedString(value: unknown): string | null {
  const text =
    typeof value === "number" || typeof value === "boolean" ? String(value) : value;
  if (typeof text !== "string" || text.length > MAX_VALUE_LENGTH) return null;
  return text;
}

function rawParam(name: string): string | null {
  if (typeof window === "undefined") return null;
  let value: string | null = null;
  try {
    value = new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
  return boundedString(value);
}

/** A finite number, or null. Empty and whitespace-only strings are *not* zero. */
function finiteNumber(raw: string | null): number | null {
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/**
 * `?flag=1` / `?flag=true` — anything else, including a missing parameter, is
 * false. Deliberately strict so a typo cannot silently enable a mode.
 */
export function readFlag(name: string): boolean {
  return parseBooleanValue(rawParam(name)) === true;
}

/**
 * `?flag=1|true` is true, `?flag=0|false` is false; a missing or malformed
 * value is null, so a caller can tell "asked for off" from "said nothing".
 */
export function readBooleanParam(name: string): boolean | null {
  return parseBooleanValue(rawParam(name));
}

/** Whether the parameter is present at all, whatever its value. */
export function hasParam(name: string): boolean {
  return rawParam(name) !== null;
}

/** Parse an explicitly encoded boolean without JavaScript truthiness. */
export function parseBooleanValue(value: unknown): boolean | null {
  const raw = boundedString(value);
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  return null;
}

/**
 * Parse a finite float that must already lie inside the declared range.
 * Unlike the interactive renderer readers, analytical URLs reject out-of-range
 * values instead of clamping them to a different reproducible question.
 */
export function parseBoundedFloatValue(
  value: unknown,
  min: number,
  max: number,
): number | null {
  const parsed = finiteNumber(boundedString(value));
  if (parsed === null || parsed < min || parsed > max) return null;
  return parsed;
}

/**
 * Parse an integer written in plain digits that must already lie inside
 * `[min, max]`. Exponents, fractions and out-of-range values are rejected,
 * never rounded or clamped into a different question.
 */
export function parseBoundedIntValue(
  value: unknown,
  min: number,
  max: number,
): number | null {
  const raw = boundedString(value);
  if (raw === null || !/^-?\d{1,15}$/.test(raw)) return null;
  const parsed = Number(raw);
  return parsed < min || parsed > max ? null : parsed;
}

/** Parse a comma-separated enum set and return it in vocabulary order. */
export function parseCommaEnumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
): readonly T[] | null {
  const raw = boundedString(value);
  if (raw === null) return null;
  if (raw.length === 0) return [];
  const parts = raw.split(",");
  if (
    parts.some(
      (part) => part.length === 0 || !(allowed as readonly string[]).includes(part),
    )
  ) {
    return null;
  }
  const requested = new Set(parts);
  return allowed.filter((member) => requested.has(member));
}

/** An integer parameter, clamped into `[min, max]`. Non-integers are rejected. */
export function readIntParam(name: string, min: number, max: number): number | null {
  const value = finiteNumber(rawParam(name));
  if (value === null || !Number.isInteger(value)) return null;
  return clamp(value, min, max);
}

/** A floating-point parameter, clamped into `[min, max]`. */
export function readFloatParam(name: string, min: number, max: number): number | null {
  const value = finiteNumber(rawParam(name));
  if (value === null) return null;
  return clamp(value, min, max);
}

/** One of a fixed set of strings, or null. */
export function readEnumParam<T extends string>(
  name: string,
  allowed: readonly T[],
): T | null {
  const raw = rawParam(name);
  if (raw === null) return null;
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : null;
}

/** A model id (structure, source, zone). Shape-checked, existence is the caller's job. */
export function readIdParam(name: string): string | null {
  return parseIdValue(rawParam(name));
}

/** A bounded model slug from route search input. Existence is the caller's job. */
export function parseIdValue(value: unknown): string | null {
  const raw = boundedString(value);
  return raw !== null && ID_PATTERN.test(raw) ? raw : null;
}

/**
 * An ISO `YYYY-MM-DD` calendar date. Shape and calendar validity are checked
 * here — `2025-02-30` is rejected rather than rolled forward to March, which is
 * what `new Date()` would do and what would turn a typo into a plausible-looking
 * snapshot date. Whether the date is one the model can actually be snapshotted
 * at is the caller's job.
 */
export function readIsoDateParam(name: string): string | null {
  return parseIsoDateValue(rawParam(name));
}

/** A bounded, real ISO calendar date from route search input. */
export function parseIsoDateValue(value: unknown): string | null {
  const raw = boundedString(value);
  if (raw === null || !ISO_DATE_PATTERN.test(raw)) return null;
  const timestamp = Date.parse(`${raw}T00:00:00Z`);
  if (Number.isNaN(timestamp)) return null;
  return new Date(timestamp).toISOString().slice(0, 10) === raw ? raw : null;
}

/**
 * `?at=<x>,<z>` in local metres, clamped to the modeled site. Both components
 * must be present and finite; `?at=`, `?at=1`, `?at=,` and `?at=1,foo` are all
 * rejected rather than being read as the origin.
 */
export function readSitePointParam(name: string): [number, number] | null {
  const raw = rawParam(name);
  if (raw === null) return null;
  const parts = raw.split(",");
  if (parts.length !== 2) return null;
  const x = finiteNumber(parts[0] ?? null);
  const z = finiteNumber(parts[1] ?? null);
  if (x === null || z === null) return null;
  const limit = SITE_SIZE / 2;
  return [clamp(x, -limit, limit), clamp(z, -limit, limit)];
}

/** The heights `?eye=` may place a camera at: standing, to the whole site in view. */
const EYE_HEIGHT_RANGE = { min: 2, max: 6000 } as const;

/**
 * `?eye=<x>,<y>,<z>`: where a shared view's camera stood, in local metres, with
 * the ground position clamped to the modeled site and the height to a range a
 * camera can use. As with `?at=`, a missing or malformed part rejects the whole.
 */
export function readSiteEyeParam(name: string): [number, number, number] | null {
  const raw = rawParam(name);
  if (raw === null) return null;
  const parts = raw.split(",");
  if (parts.length !== 3) return null;
  const x = finiteNumber(parts[0] ?? null);
  const y = finiteNumber(parts[1] ?? null);
  const z = finiteNumber(parts[2] ?? null);
  if (x === null || y === null || z === null) return null;
  const limit = SITE_SIZE / 2;
  return [
    clamp(x, -limit, limit),
    clamp(y, EYE_HEIGHT_RANGE.min, EYE_HEIGHT_RANGE.max),
    clamp(z, -limit, limit),
  ];
}

/**
 * `?look=<deg>` as a heading, wrapped into `[0, 360)`. Returns null when the
 * parameter is absent or malformed so callers keep their own default heading.
 */
export function readHeadingParam(name: string): number | null {
  const value = finiteNumber(rawParam(name));
  if (value === null) return null;
  return ((value % 360) + 360) % 360;
}

/**
 * `?before=r3` — a recorded model revision, `r` and a positive integer no
 * larger than `count`. Anything else, including a bare number, is null.
 */
export function parseRevisionValue(value: unknown, count: number): number | null {
  const raw = boundedString(value);
  if (raw === null || !/^r[1-9]\d{0,3}$/.test(raw)) return null;
  const revision = Number(raw.slice(1));
  return revision <= count ? revision : null;
}

/**
 * An archived run by its directory, `2026-10-05/glide-jev-even`: a calendar
 * date, then a slug. The shape alone rules out a path that climbs. Whether this
 * build carries a run of that name is the page's to say.
 */
export function parseArchivedRunValue(value: unknown): string | null {
  const [date, name, ...rest] = boundedString(value)?.split("/") ?? [];
  return parseIsoDateValue(date) !== null &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name ?? "") &&
    rest.length === 0
    ? `${date}/${name}`
    : null;
}
