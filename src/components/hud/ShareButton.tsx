import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Share2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { inspectClaim, isClaimSubject } from "@/lib/claims";
import { captureTwinView, shareLink, shareUrl } from "@/lib/shareView";
import { isCoarsePointer } from "@/lib/touchInput";
import { cn } from "@/lib/utils";

/** How long the confirmation stays up. */
const NOTICE_MS = 2600;

/** What the shared link is called where it lands: the open record, or the twin. */
function shareTitle(selectedId: string | null): string {
  if (selectedId !== null && isClaimSubject(selectedId)) {
    const claim = inspectClaim(selectedId, null);
    if (claim !== undefined) return `${claim.label} · Lop Nur Twin`;
  }
  return "Lop Nur Twin";
}

/**
 * Shares the view on screen as a link. An icon in the toolbar, or a labelled
 * button where `children` are given. The result is written beside the button
 * and announced, because a clipboard says nothing by itself.
 */
export function ShareButton({
  children,
  className,
  variant = "ghost",
  size = "icon",
}: {
  children?: ReactNode;
  className?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const share = async () => {
    const view = captureTwinView();
    const url = shareUrl(view, window.location.origin);
    const outcome = await shareLink(
      { title: shareTitle(view.selectedId), url },
      { preferSheet: isCoarsePointer(), target: navigator },
    );
    if (outcome === "shared" || outcome === "dismissed") return;
    if (outcome === "failed") {
      // No clipboard (an insecure origin, a refused permission): hand the link
      // over in the one place it can still be copied from.
      window.prompt("Copy this link", url);
      return;
    }
    setNotice("Link copied");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(null), NOTICE_MS);
  };

  return (
    <span className={cn("share-button relative inline-flex", className)}>
      <Button
        variant={variant}
        size={size}
        className={children === undefined ? undefined : "w-full"}
        title="Share this view"
        aria-label={children === undefined ? "Share this view" : undefined}
        onClick={() => void share()}
      >
        {notice === null ? <Share2 /> : <Check />}
        {children}
      </Button>
      <span role="status" className={notice === null ? "sr-only" : "share-notice"}>
        {notice}
      </span>
    </span>
  );
}
