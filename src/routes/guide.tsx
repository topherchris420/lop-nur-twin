import { createFileRoute } from "@tanstack/react-router";
import { parseBoundedIntValue } from "@/lib/params";
import { FieldGuide } from "@/guide/FieldGuide";

export const Route = createFileRoute("/guide")({
  validateSearch: (search: Record<string, unknown>): { tick?: number } => ({
    tick: parseBoundedIntValue(search.tick, 0, Number.MAX_SAFE_INTEGER) ?? undefined,
  }),
  component: Guide,
});

function Guide() {
  const { tick } = Route.useSearch();
  return <FieldGuide key={tick} tick={tick} />;
}
