import type { LostCause } from "./witnessFeed";

/**
 * What `/live` tells a visitor when it cannot show the fly as it is now. It
 * names what went wrong and what happens next, and never lets a held picture
 * pass for the present.
 */

/** Said over the picture when there is no observation to draw. */
export function noFlyWords(
  why:
    | { status: "connecting" }
    | { status: "lost"; cause: LostCause }
    | { status: "live" | "stale" | "unavailable"; reason: string | null },
): { title: string; text: string } {
  if (why.status === "connecting")
    return { title: "Connecting", text: "Connecting to ECHO’s server." };
  if (why.status !== "lost")
    return {
      title: "No fly to show",
      text: `ECHO’s server answered without a current reading${why.reason === null ? "" : ` (${why.reason})`}. This page won’t draw a stand-in.`,
    };
  switch (why.cause) {
    case "unreachable":
      return {
        title: "No connection",
        text: "We can’t reach ECHO right now. Trying again. ECHO’s life runs on its own server, so this page can’t show it until we reconnect.",
      };
    case "hidden":
      return {
        title: "Paused",
        text: "This page stopped following ECHO while its tab was hidden. Reconnecting.",
      };
    case "unreadable":
      return {
        title: "No fly to show",
        text: "ECHO’s server sent a reading this page can’t understand. The page may be out of date; reloading it can help.",
      };
  }
}

/** Said beside the last reading when the connection to the server has gone. */
export function lostWords(cause: LostCause): string {
  const held = "What you see is the last reading we received.";
  switch (cause) {
    case "unreachable":
      return `We can’t reach ECHO right now. Trying again. ${held}`;
    case "hidden":
      return `This page stopped following ECHO while its tab was hidden. Reconnecting. ${held}`;
    case "unreadable":
      return `ECHO’s server sent a reading this page can’t understand. ${held}`;
  }
}
