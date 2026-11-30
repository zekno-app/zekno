/**
 * What the tests of the build command share (specs/016-build-from-source,
 * T073, T194, T197, T232; contracts/runner.md RB7, RB8): a Dockerfile build
 * of `web` with the choices a test gives, every combination of RB7's list
 * T073 names, the reader of RB7's "Never passed", and from step 2 a
 * Railpack build of `web`. Nothing here starts a process.
 */
import type { ListedSecret } from "@workspace/core"

import type { ArgsInput } from "../../src/builder/args"
import { FRONTEND } from "../support/railpack-packs"

export { FRONTEND }

export const KEY = "b".repeat(64)
export const SEQUENCE = 7
export const WORK = "/var/lib/zekno-unpacked/0123456789abcdef01234567"

export type Arg = { name: string; value: string }

/** Values a person could sign, each a single argument whatever it holds. */
const TRICKY = [
  "--network=host",
  "x y",
  "a=b=c",
  "",
  "-",
  "'quoted' \"too\"",
  "$(touch /tmp/pwned)",
  "naïve ✓",
  "--allow=security.insecure",
  "-o type=local,dest=/",
]

export const ONE: Arg[] = [{ name: "NODE_ENV", value: "production" }]
export const MANY: Arg[] = Array.from({ length: 32 }, (_, index) => ({
  name: `ARG_${String(index).padStart(2, "0")}`,
  value: TRICKY[index % TRICKY.length]!,
}))

/** A Dockerfile build of `web` with these choices, its secrets listed by `listed`. */
export function input(change: {
  target?: string | null
  network?: "default" | "none"
  fresh?: number | null
  args?: Arg[]
  secrets?: string[]
  listed?: ListedSecret[]
  policy?: boolean
  dockerfile?: string
}): ArgsInput {
  return {
    app: "web",
    build: {
      key: KEY,
      builder: {
        name: "dockerfile",
        dockerfile: change.dockerfile ?? "deploy/Dockerfile.prod",
        target: change.target ?? null,
      },
      args: change.args ?? [],
      secrets: change.secrets ?? [],
      network: change.network ?? "default",
      fresh: change.fresh ?? null,
    },
    sequence: SEQUENCE,
    context: "default",
    policyReset: change.policy ?? false,
    work: WORK,
    ...(change.listed === undefined ? {} : { listed: change.listed }),
  }
}

/** A Railpack build of `web` (step 2) with these choices; no secret, the default network and no fresh build unless said. */
export function railpackInput(
  change: {
    args?: Arg[]
    policy?: boolean
    network?: "default" | "none"
    fresh?: number | null
    secrets?: string[]
    frontend?: string
  } = {}
): ArgsInput {
  return {
    app: "web",
    build: {
      key: KEY,
      builder: {
        name: "railpack",
        version: "0.44.0",
        frontend: change.frontend ?? FRONTEND,
        images: [
          `ghcr.io/railwayapp/railpack-builder:mise-2026.11.12@sha256:${"5".repeat(64)}`,
        ],
        plan: { hash: "e".repeat(64), size: 2733, piece: "f".repeat(64) },
      },
      args: change.args ?? [],
      secrets: change.secrets ?? [],
      network: change.network ?? "default",
      fresh: change.fresh ?? null,
    },
    sequence: SEQUENCE,
    context: "default",
    policyReset: change.policy ?? false,
    work: WORK,
  }
}

/** The options of `docker buildx build` that take a value, so a value is never read as a flag. */
const WITH_VALUE = new Set([
  ...["--builder", "--file", "-f", "--target", "--network", "--build-arg"],
  ...["--secret", "--add-host", "--policy", "--tag", "-t", "--platform"],
  ...["--metadata-file", "--progress", "--label", "--output", "-o"],
  ...["--cache-from", "--cache-to", "--iidfile", "--ssh", "--allow"],
  ...["--attest", "--build-context", "--cgroup-parent", "--security-opt"],
])

const NEVER_FLAGS = new Set([
  ...["--allow", "--ssh", "--build-context", "--output", "-o", "--load"],
  ...["--push", "--attest", "--cgroup-parent", "--security-opt"],
])

/**
 * What RB7's "Never passed" names, found in a list that starts `buildx
 * build`: each option read with its value, so a signed value never counts
 * as a flag. Empty when there is none.
 */
export function neverPassed(list: readonly string[]): string[] {
  const found: string[] = []
  const contexts: string[] = []
  if (list[0] !== "buildx" || list[1] !== "build")
    found.push("not buildx build")
  for (let at = 2; at < list.length; at++) {
    const word = list[at]!
    if (word === "-" || !word.startsWith("-")) {
      contexts.push(word)
      continue
    }
    const equals = word.startsWith("--") ? word.indexOf("=") : -1
    const flag = equals > 0 ? word.slice(0, equals) : word
    const value =
      equals > 0
        ? word.slice(equals + 1)
        : WITH_VALUE.has(word)
          ? (list[++at] ?? "")
          : ""
    if (NEVER_FLAGS.has(flag) || /^-o./.test(word)) found.push(word)
    if (flag === "--network" && value === "host") found.push("--network host")
    if (
      flag === "--secret" &&
      value.split(",").some((p) => p.startsWith("src="))
    )
      found.push(`--secret ${value}`)
    if (
      (flag === "--file" || flag === "-f") &&
      (value.startsWith("/") ||
        value.split("/").some((part) => part === ".." || part === "."))
    )
      found.push(`--file ${value}`)
    if (flag === "--build-arg" && /^BUILDKIT_SYNTAX=/i.test(value))
      found.push(`--build-arg ${value}`)
    if (flag === "--policy" && value !== "reset=true")
      found.push(`--policy ${value}`)
  }
  if (contexts.length !== 1 || contexts[0] !== "-" || list.at(-1) !== "-")
    found.push("a context other than -")
  if (list.some((word) => /BUILDKIT_SYNTAX/i.test(word.split("=")[0]!)))
    found.push("BUILDKIT_SYNTAX")
  return found
}

/** Every combination T073 names: target, network, fresh, arguments, policy. */
export function* combinations() {
  for (const target of [null, "web"])
    for (const network of ["default", "none"] as const)
      for (const fresh of [null, SEQUENCE - 4, SEQUENCE])
        for (const args of [[], ONE, MANY])
          for (const policy of [false, true])
            yield { target, network, fresh, args, policy }
}
