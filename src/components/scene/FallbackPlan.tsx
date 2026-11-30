import { SitePlan } from "@/components/evidence/SitePlan";
import { useTwinStore } from "@/lib/store";

export interface FallbackPlanProps {
  /** Opens a footprint's claim on `/analysis`. */
  onSelect: (id: string) => void;
  /** The link each footprint carries, for a new tab or a link list. */
  hrefFor: (id: string) => string;
}

/**
 * The compound plan the WebGL fallback shows beside its copy. Its own chunk,
 * loaded only when the fallback renders: a visitor whose browser draws the 3D
 * scene never needs it, and `/` should not download it for them. The fallback
 * hands it the navigation, so this chunk carries no router of its own.
 *
 * It draws under the evidence mode and timeline date this visit carries, and
 * rings the structure a link selected.
 */
export default function FallbackPlan({ onSelect, hrefFor }: FallbackPlanProps) {
  const snapshotDate = useTwinStore((state) => state.snapshotDate);
  const evidenceMode = useTwinStore((state) => state.evidenceMode);
  const selectedId = useTwinStore((state) => state.selectedId);

  return (
    <figure className="airfield-print-plan">
      <SitePlan
        snapshotDate={snapshotDate}
        evidenceMode={evidenceMode}
        selectedId={selectedId ?? undefined}
        onSelect={onSelect}
        hrefFor={hrefFor}
        label="Plan of the modeled compound. Each footprint opens its claim."
        tone="print"
      />
      <figcaption>
        Compound plan · modeled footprints by evidence status · choose one to read its
        claim
      </figcaption>
    </figure>
  );
}
