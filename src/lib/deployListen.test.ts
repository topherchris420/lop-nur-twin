import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The container image must start on a host booted with IPv6 disabled in the
 * kernel. A hard-coded `listen [::]:8080;` in deploy/nginx.conf stopped it
 * there: nginx's socket() failed with "Address family not supported by
 * protocol" and the container exited. The IPv6 listener is now written at
 * start by deploy/listen-ipv6.sh, only where the kernel has IPv6.
 * deploy/smoke-test.sh starts the real image on both kinds of kernel; this
 * test keeps the pieces wired together where a reviewer would not see it.
 */

const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const nginx = read("deploy/nginx.conf").replace(/#[^\n]*/g, "");
const script = read("deploy/listen-ipv6.sh");
const dockerfile = read("Dockerfile");

const listens = [...nginx.matchAll(/^\s*listen\s+([^;]+);/gm)].map((m) => m[1]!.trim());
const include = /^\s*include\s+(\/tmp\/lop-nur-nginx\/[^;\s]+);/m.exec(nginx)?.[1];

describe("the container's listeners", () => {
  it("never hard-code an IPv6 listener", () => {
    expect(listens.filter((l) => l.includes("["))).toEqual([]);
  });

  it("always listen on IPv4 port 8080", () => {
    expect(listens).toEqual(["8080"]);
  });

  it("include the file the start-up script writes, and only that", () => {
    expect(include).toBe("/tmp/lop-nur-nginx/listen-ipv6*.conf");
    expect(script).toMatch(/^DIR=\/tmp\/lop-nur-nginx$/m);
    expect(script).toMatch(/^FILE="\$DIR\/listen-ipv6\.conf"$/m);
  });

  it("add IPv6 on the same port, only where the kernel has it", () => {
    expect(script).toContain("printf 'listen [::]:8080;\\n'");
    expect(script).toContain("[ ! -f /proc/net/if_inet6 ]");
  });

  it("run the script before nginx starts, from a path uid 101 cannot rewrite", () => {
    expect(dockerfile).toContain(
      "COPY --chmod=0755 deploy/listen-ipv6.sh /docker-entrypoint.d/11-lop-nur-listen-ipv6.sh",
    );
    expect(script.startsWith("#!/bin/sh\n")).toBe(true);
  });
});
