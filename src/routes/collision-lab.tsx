import { createFileRoute } from "@tanstack/react-router";
import { parseBoundedIntValue, parseIdValue } from "@/lib/params";
import { CollisionLab } from "@/guide/collision/CollisionLab";

export const Route = createFileRoute("/collision-lab")({
  validateSearch: (search: Record<string, unknown>) => ({
    site: parseIdValue(search.site) ?? undefined,
    mode: parseIdValue(search.mode) ?? undefined,
    density: parseBoundedIntValue(search.density, 7, 63) ?? undefined,
    probe: parseBoundedIntValue(search.probe, 1, 1_000_000) ?? undefined,
  }),
  component: Lab,
});

function Lab() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <CollisionLab
      search={search}
      update={(next) =>
        void navigate({ search: next, replace: true, resetScroll: false })
      }
    />
  );
}
