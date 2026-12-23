import { describe, expect, it, vi } from "vitest";
import type { BookmarkView } from "./bookmarks";
import { DEFAULT_EVIDENCE_MODE } from "./evidenceMode";
import { shareLink, shareSearchParams, shareUrl, type ShareTarget } from "./shareView";

function view(overrides: Partial<BookmarkView> = {}): BookmarkView {
  return {
    cameraMode: "orbit",
    cameraPosition: [1150.4, 60.2, 1180.6],
    cameraTarget: [1000, 0, 1400],
    snapshotDate: "2025-09-28",
    comparisonDate: null,
    evidenceMode: DEFAULT_EVIDENCE_MODE,
    selectedId: null,
    measurePoints: [{ x: 12, z: 34, snappedTo: "Runway center" }],
    showUncertainty: false,
    showLens: false,
    environmentMonth: 5,
    night: false,
    qualityTier: 3,
    ...overrides,
  };
}

describe("a shared link", () => {
  it("carries the camera and leaves out the sender's machine and the defaults", () => {
    const params = shareSearchParams(view());
    expect(params["at"]).toBe("1000,1400");
    expect(params["eye"]).toBe("1150,60,1181");
    expect(params).not.toHaveProperty("quality");
    expect(params).not.toHaveProperty("evidence");
    expect(params).not.toHaveProperty("month");
  });

  it("keeps what makes the view different from a plain visit", () => {
    const params = shareSearchParams(
      view({
        selectedId: "hangar-main",
        night: true,
        showLens: true,
        environmentMonth: 0,
      }),
    );
    expect(params).toMatchObject({
      structure: "hangar-main",
      night: "1",
      lens: "1",
      month: "1",
    });
  });

  it("records a camera position only for the orbit camera", () => {
    expect(shareSearchParams(view({ cameraMode: "fps" }))).not.toHaveProperty("eye");
  });

  it("never carries a measurement", () => {
    expect(shareUrl(view(), "https://twin.test")).not.toMatch(/measure|12.*34/);
  });

  it("reads as a person would write it", () => {
    const url = shareUrl(view(), "https://twin.test/");
    expect(url).toMatch(/^https:\/\/twin\.test\/\?/);
    expect(url).toContain("eye=1150,60,1181");
    expect(new URL(url).searchParams.get("at")).toBe("1000,1400");
  });
});

describe("handing the link over", () => {
  const link = { title: "Lop Nur Twin", url: "https://twin.test/" };
  const clipboard = () => ({ writeText: vi.fn(() => Promise.resolve()) });

  it("opens the share sheet on a touch device and the clipboard elsewhere", async () => {
    const target = { share: vi.fn(() => Promise.resolve()), clipboard: clipboard() };
    expect(await shareLink(link, { preferSheet: true, target })).toBe("shared");
    expect(target.clipboard.writeText).not.toHaveBeenCalled();
    expect(await shareLink(link, { preferSheet: false, target })).toBe("copied");
    expect(target.share).toHaveBeenCalledTimes(1);
  });

  it("copies nothing behind a sheet the visitor closed", async () => {
    const abort = Object.assign(new Error("closed"), { name: "AbortError" });
    const target = { share: () => Promise.reject(abort), clipboard: clipboard() };
    expect(await shareLink(link, { preferSheet: true, target })).toBe("dismissed");
    expect(target.clipboard.writeText).not.toHaveBeenCalled();
  });

  it("falls back to the clipboard, and says so when that fails too", async () => {
    const refused = () => Promise.reject(new Error("not allowed"));
    const target: ShareTarget = { share: refused, clipboard: clipboard() };
    expect(await shareLink(link, { preferSheet: true, target })).toBe("copied");
    expect(await shareLink(link, { preferSheet: true, target: {} })).toBe("failed");
    expect(
      await shareLink(link, {
        preferSheet: false,
        target: { clipboard: { writeText: refused } },
      }),
    ).toBe("failed");
  });
});
