/** Package-manager selection and current lockfile boundaries, without installs. */
export const JAVASCRIPT_LOCKFILES = [
  "bun.lock",
  "bun.lockb",
  "package-lock.json",
  "npm-shrinkwrap.json",
  "pnpm-lock.yaml",
  "yarn.lock",
] as const;

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export interface ToolchainAudit {
  bunVersion: string | null;
  nodeMinimum: string | null;
  problems: string[];
}

/** A frozen Bun install, rather than a second resolver, checks dependency drift. */
export function auditToolchain(
  manifest: unknown,
  lockfiles: readonly string[],
): ToolchainAudit {
  const pkg = object(manifest);
  const pin =
    typeof pkg.packageManager === "string"
      ? /^bun@(\d+\.\d+\.\d+)$/.exec(pkg.packageManager)
      : null;
  const bunVersion = pin?.[1] ?? null;
  const problems: string[] = [];
  if (!bunVersion)
    problems.push("packageManager must pin an exact stable Bun version (bun@x.y.z)");
  else {
    const [major = 0, minor = 0] = bunVersion.split(".").map(Number);
    if (major < 1 || (major === 1 && minor < 3))
      problems.push("packageManager must select Bun 1.3 or later");
  }
  if (!lockfiles.includes("bun.lock")) {
    problems.push("bun.lock is required at the repository root");
  }
  for (const filename of JAVASCRIPT_LOCKFILES) {
    if (filename !== "bun.lock" && lockfiles.includes(filename)) {
      problems.push(`${filename} is a redundant current JavaScript lockfile`);
    }
  }
  const nodeEngine = object(pkg.engines).node;
  const minimum =
    typeof nodeEngine === "string"
      ? /^>=(\d+)\.(\d+)(?:\.(\d+))?$/.exec(nodeEngine)
      : null;
  const nodeMinimum = minimum
    ? `${Number(minimum[1])}.${Number(minimum[2])}.${Number(minimum[3] ?? 0)}`
    : null;
  if (
    !minimum ||
    Number(minimum[1]) < 22 ||
    (Number(minimum[1]) === 22 && Number(minimum[2]) < 18)
  ) {
    problems.push("engines.node must declare a minimum of Node 22.18 or later");
  }
  return { bunVersion, nodeMinimum, problems };
}

export function checkRuntime(
  nodeVersion: string,
  bunVersion: string,
  expectedBun: string,
  minimumNodeVersion = "22.18.0",
): string[] {
  const problems: string[] = [];
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(nodeVersion);
  const minimum = /^(\d+)\.(\d+)\.(\d+)$/.exec(minimumNodeVersion);
  const comparison =
    match && minimum
      ? (match
          .slice(1)
          .map((part, index) => Number(part) - Number(minimum[index + 1]))
          .find((difference) => difference !== 0) ?? 0)
      : -1;
  if (!match || !minimum || comparison < 0) {
    problems.push(
      `Node ${nodeVersion} is unsupported; use Node ${minimumNodeVersion} or later`,
    );
  }
  if (bunVersion.trim() !== expectedBun) {
    problems.push(
      `Bun ${bunVersion.trim() || "unavailable"} differs from the packageManager pin ${expectedBun}; ` +
        `install it with: curl -fsSL https://bun.sh/install | bash -s "bun-v${expectedBun}" ` +
        `(see README, "Quickstart")`,
    );
  }
  return problems;
}
