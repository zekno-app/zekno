/**
 * The build command for a Dockerfile (specs/016-build-from-source, T073,
 * T081, T082; contracts/runner.md RB7; FR-032 to FR-038, FR-033a, SC-008):
 * RB7's list exactly and in its order; for every combination of target,
 * network, fresh, arguments (none, one, 32) and `--policy`, nothing RB7
 * never passes, `BUILDKIT_SYNTAX` with any value among them (item 11 (a));
 * the client's whole environment, the source policy's path in it and never
 * in the list (item 17 (c)); and the `/usr/bin/timeout -k 2` prefix, or
 * none on a server without it (item 27 (a)). Nothing here starts a process.
 * Real Docker: check L18 runs the list at the floor and the newest, both
 * stores; L3, L8, L2 (a deny-all `.rego` in the pack), L9, L5.
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  chmodSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join, resolve } from "node:path"

import {
  buildEnv,
  clientCommand,
  dockerfileArgs,
  KILL_AFTER_SECONDS,
  PROXY_NAMES,
  TIMEOUT_PROGRAM,
  timeoutProgram,
  type ArgsInput,
} from "../../src/builder/args"
import {
  SOURCE_POLICY,
  SOURCE_POLICY_FILE,
  SOURCE_POLICY_VARIABLE,
  writeSourcePolicy,
} from "../../src/builder/policy"
import { dockerCommand } from "../../src/docker/compose"
import { tempDir } from "../support/helpers"
import { SOURCE_POLICY as CHECKED_POLICY } from "../support/linux-server/checks/materials"

const KEY = "b".repeat(64)
const SEQUENCE = 7
const WORK = "/var/lib/zekno-unpacked/0123456789abcdef01234567"

type Arg = { name: string; value: string }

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

const ONE: Arg[] = [{ name: "NODE_ENV", value: "production" }]
const MANY: Arg[] = Array.from({ length: 32 }, (_, index) => ({
  name: `ARG_${String(index).padStart(2, "0")}`,
  value: TRICKY[index % TRICKY.length]!,
}))

/** A Dockerfile build of `web` with these choices. */
function input(change: {
  target?: string | null
  network?: "default" | "none"
  fresh?: number | null
  args?: Arg[]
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
function neverPassed(list: readonly string[]): string[] {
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
function* combinations() {
  for (const target of [null, "web"])
    for (const network of ["default", "none"] as const)
      for (const fresh of [null, SEQUENCE - 4, SEQUENCE])
        for (const args of [[], ONE, MANY])
          for (const policy of [false, true])
            yield { target, network, fresh, args, policy }
}

const saved = { ...process.env }
afterEach(() => {
  for (const name of Object.keys(process.env))
    if (!(name in saved)) delete process.env[name]
  Object.assign(process.env, saved)
})

describe("dockerfileArgs (RB7)", () => {
  test("the list for the plainest build, exactly and in RB7's order", () => {
    expect(dockerfileArgs(input({ dockerfile: "Dockerfile" }))).toEqual([
      ...["buildx", "build", "--builder", "default"],
      ...["--file", "Dockerfile", "--network", "default"],
      ...["--build-arg", "BUILDKIT_CACHE_MOUNT_NS=zekno-web"],
      ...["--build-arg", "HTTP_PROXY=", "--build-arg", "HTTPS_PROXY="],
      ...["--build-arg", "FTP_PROXY=", "--build-arg", "NO_PROXY="],
      ...["--build-arg", "ALL_PROXY=", "--build-arg", "http_proxy="],
      ...["--build-arg", "https_proxy=", "--build-arg", "ftp_proxy="],
      ...["--build-arg", "no_proxy=", "--build-arg", "all_proxy="],
      ...["--provenance=false", "--sbom=false"],
      ...["--tag", `zekno.invalid/web:${KEY}`],
      ...["--metadata-file", `${WORK}/meta.json`],
      ...["--progress=rawjson", "-"],
    ])
  })

  test("every part at once: target, network none, a fresh build, the signed arguments in order, --policy reset=true", () => {
    const list = dockerfileArgs(
      input({
        target: "runtime",
        network: "none",
        fresh: SEQUENCE,
        args: [
          { name: "A", value: "1" },
          { name: "B", value: "x y" },
        ],
        policy: true,
      })
    )
    expect(list).toEqual([
      ...["buildx", "build", "--builder", "default"],
      ...["--file", "deploy/Dockerfile.prod", "--target", "runtime"],
      ...["--network", "none"],
      ...["--build-arg", "BUILDKIT_CACHE_MOUNT_NS=zekno-web"],
      ...PROXY_NAMES.flatMap((name) => ["--build-arg", `${name}=`]),
      ...["--build-arg", "A=1", "--build-arg", "B=x y"],
      ...["--no-cache", "--pull", "--policy", "reset=true"],
      ...["--provenance=false", "--sbom=false"],
      ...["--tag", `zekno.invalid/web:${KEY}`],
      ...["--metadata-file", `${WORK}/meta.json`],
      ...["--progress=rawjson", "-"],
    ])
  })

  test("for every combination: nothing RB7 never passes, the signed path inside the pack, each proxy name once, and the end -", () => {
    let count = 0
    for (const each of combinations()) {
      const list = dockerfileArgs(input(each))
      count += 1
      expect(neverPassed(list)).toEqual([])
      expect(list.at(-1)).toBe("-")
      expect(list[list.indexOf("--file") + 1]).toBe("deploy/Dockerfile.prod")
      expect(list.filter((word) => word === "--file")).toHaveLength(1)
      for (const name of PROXY_NAMES)
        expect(list.filter((word) => word === `${name}=`)).toHaveLength(1)
      // The signed arguments, each one argument, in their order.
      const signed = list.filter(
        (word, at) =>
          list[at - 1] === "--build-arg" &&
          !word.startsWith("BUILDKIT_CACHE_MOUNT_NS=") &&
          !(PROXY_NAMES as readonly string[]).includes(word.slice(0, -1))
      )
      expect(signed).toEqual(each.args.map((a) => `${a.name}=${a.value}`))
      expect(list.includes("--no-cache") && list.includes("--pull")).toBe(
        each.fresh === SEQUENCE
      )
      expect(list.includes("--policy")).toBe(each.policy)
      expect(list.includes("--target")).toBe(each.target !== null)
      expect(list[list.indexOf("--network") + 1]).toBe(each.network)
      // The source policy reaches the client by its environment only (item 17 (c)).
      expect(list.some((word) => word.includes("source-policy"))).toBe(false)
      expect(list.some((word) => word.includes(SOURCE_POLICY_VARIABLE))).toBe(
        false
      )
    }
    expect(count).toBe(72)
  })

  test("a fresh build only when its fresh is this deploy's number", () => {
    for (const fresh of [null, 1, SEQUENCE - 1])
      expect(dockerfileArgs(input({ fresh }))).not.toContain("--no-cache")
    expect(dockerfileArgs(input({ fresh: SEQUENCE }))).toContain("--no-cache")
  })

  test("a Dockerfile path outside the pack is never passed: it throws", () => {
    for (const dockerfile of [
      "/etc/passwd",
      "../Dockerfile",
      "deploy/../../Dockerfile",
      "./Dockerfile",
      "deploy/./Dockerfile",
      "deploy\\Dockerfile",
      "",
      "Docker\0file",
    ])
      expect(() => dockerfileArgs(input({ dockerfile }))).toThrow()
  })

  test("a value core would not have signed throws, and nothing is made of it", () => {
    const bad: ArgsInput[] = [
      { ...input({}), context: null },
      { ...input({}), context: "--builder" },
      { ...input({}), work: "relative/work" },
      input({ target: "-x" }),
      input({ network: "host" as "none" }),
      input({ args: [{ name: "BUILDKIT_SYNTAX", value: "dockerfile.v0" }] }),
      input({ args: [{ name: "buildkit_syntax", value: "x" }] }),
      input({ args: [{ name: "HTTP_PROXY", value: "http://x" }] }),
      input({ args: [{ name: "SOURCE_DATE_EPOCH", value: "0" }] }),
      input({ args: [{ name: "1BAD", value: "x" }] }),
      input({ args: [{ name: "A", value: "x\0y" }] }),
      { ...input({}), app: "Web" },
      { ...input({}), build: { ...input({}).build, key: "short" } },
    ]
    for (const each of bad) expect(() => dockerfileArgs(each)).toThrow()
  })

  test("a Railpack build, or a build with secrets or a salt, is not step 1's", () => {
    const railpack = {
      ...input({}),
      build: {
        ...input({}).build,
        builder: { name: "railpack" },
      },
    } as unknown as ArgsInput
    expect(() => dockerfileArgs(railpack)).toThrow()
    const secrets = { ...input({}), secrets: ["TOKEN"] } as unknown as ArgsInput
    expect(() => dockerfileArgs(secrets)).toThrow()
    const salt = { ...input({}), salt: "a".repeat(32) } as unknown as ArgsInput
    expect(() => dockerfileArgs(salt)).toThrow()
  })
})

describe("buildEnv (RB7 'Environment', FR-033a)", () => {
  const TOKEN = "0123456789abcdef0123456789abcdef"

  test("exactly dockerEnv's names, buildx's folder and switches, the run token and the source policy, when the runner holds many others", () => {
    const home = tempDir("args-home")
    Object.assign(process.env, {
      PATH: "/usr/local/bin:/usr/bin:/bin",
      HOME: "/home/runner",
      DOCKER_HOST: "unix:///run/docker.sock",
      DOCKER_CONFIG: "/home/runner/.docker",
      AWS_SECRET_ACCESS_KEY: "never passed",
      GITHUB_TOKEN: "never passed",
      BUILDKIT_SYNTAX: "docker/dockerfile:1",
      BUILDKIT_PROGRESS: "plain",
      BUILDX_BUILDER: "elsewhere",
      HTTP_PROXY: "http://proxy:3128",
      ZEKNO_DOCKER: "/opt/docker",
      ZEKNO_RUNNER_HOME: home,
      LD_PRELOAD: "/tmp/evil.so",
    })
    delete process.env.DOCKER_CONTEXT
    delete process.env.XDG_RUNTIME_DIR
    const policy = join(WORK, SOURCE_POLICY_FILE)
    const env = buildEnv({ dir: home, run: TOKEN, policy })
    expect(env).toEqual({
      PATH: "/usr/local/bin:/usr/bin:/bin",
      HOME: "/home/runner",
      DOCKER_HOST: "unix:///run/docker.sock",
      DOCKER_CONFIG: "/home/runner/.docker",
      BUILDX_CONFIG: join(resolve(home), "buildx"),
      BUILDX_GIT_INFO: "0",
      BUILDX_GIT_LABELS: "0",
      ZEKNO_BUILD_RUN: TOKEN,
      EXPERIMENTAL_BUILDKIT_SOURCE_POLICY: policy,
    })
    // buildx's own folder, made private on first use.
    expect(statSync(join(home, "buildx")).mode & 0o777).toBe(0o700)
  })

  test("a run token that is not one, or a policy path that is not absolute, throws", () => {
    const home = tempDir("args-home")
    const policy = join(WORK, SOURCE_POLICY_FILE)
    for (const run of ["", "ABCDEF0123456789abcdef0123456789", "0".repeat(31)])
      expect(() => buildEnv({ dir: home, run, policy })).toThrow()
    expect(() =>
      buildEnv({ dir: home, run: TOKEN, policy: SOURCE_POLICY_FILE })
    ).toThrow()
  })
})

describe("the source policy (item 17 (c), RB7 'The source policy')", () => {
  test("its exact text: one DENY rule for docker-image://zekno.invalid/*, the one check L9 ran", () => {
    expect(SOURCE_POLICY).toBe(
      `{
  "rules": [
    {
      "action": 1,
      "selector": {
        "identifier": "docker-image://zekno.invalid/*"
      }
    }
  ]
}
`
    )
    expect(SOURCE_POLICY).toBe(CHECKED_POLICY)
    expect(SOURCE_POLICY_VARIABLE).toBe("EXPERIMENTAL_BUILDKIT_SOURCE_POLICY")
  })

  test("written in the work folder, outside the runner's folder and the pack, mode 600, never through a file already there", () => {
    const home = tempDir("args-home")
    const work = tempDir("args-work")
    const path = writeSourcePolicy(work)
    expect(path).toBe(join(work, "source-policy.json"))
    expect(readFileSync(path, "utf8")).toBe(SOURCE_POLICY)
    expect(statSync(path).mode & 0o777).toBe(0o600)
    expect(realpathSync(path).startsWith(realpathSync(home))).toBe(false)
    // Exclusive: a second write, or a link left at its name, is refused.
    expect(() => writeSourcePolicy(work)).toThrow()
    const other = tempDir("args-work")
    const target = join(tempDir("args-elsewhere"), "target")
    writeFileSync(target, "kept")
    symlinkSync(target, join(other, SOURCE_POLICY_FILE))
    expect(() => writeSourcePolicy(other)).toThrow()
    expect(readFileSync(target, "utf8")).toBe("kept")
    expect(() => writeSourcePolicy("relative")).toThrow()
  })

  test("its path in the environment, across RB7's combinations, never in the list", () => {
    const home = tempDir("args-home")
    const work = tempDir("args-work")
    const policy = writeSourcePolicy(work)
    for (const each of combinations()) {
      const list = dockerfileArgs({ ...input(each), work })
      const env = buildEnv({
        dir: home,
        run: "f".repeat(32),
        policy,
      })
      expect(env[SOURCE_POLICY_VARIABLE]).toBe(policy)
      expect(list.some((word) => word.includes(policy))).toBe(false)
      expect(list.some((word) => word.includes(SOURCE_POLICY_FILE))).toBe(false)
    }
  })
})

describe("the client's time limit (item 27 (a), RB7)", () => {
  const list = () =>
    dockerfileArgs(input({ target: "web", fresh: SEQUENCE, args: MANY }))

  test("on a server with /usr/bin/timeout: the exact prefix, and the list after docker unchanged", () => {
    const command = clientCommand(list(), {
      timeout: TIMEOUT_PROGRAM,
      seconds: 600,
    })
    expect(command.slice(0, 5)).toEqual([
      "/usr/bin/timeout",
      "-k",
      "2",
      "600",
      dockerCommand(),
    ])
    expect(KILL_AFTER_SECONDS).toBe(2)
    expect(command.slice(5)).toEqual(list())
    // The never-passed test covers the whole list after the prefix.
    expect(neverPassed(command.slice(5))).toEqual([])
    expect(command).toHaveLength(list().length + 5)
  })

  test("on a server without it: no prefix, the list as it is", () => {
    const command = clientCommand(list(), { timeout: null, seconds: 600 })
    expect(command).toEqual([dockerCommand(), ...list()])
    expect(command.some((word) => word.includes("timeout"))).toBe(false)
  })

  test("the seconds are whole and at least 1; the program is at a fixed path", () => {
    for (const seconds of [0, -1, 1.5, Number.NaN])
      expect(() =>
        clientCommand(list(), { timeout: TIMEOUT_PROGRAM, seconds })
      ).toThrow()
    expect(
      clientCommand(list(), { timeout: TIMEOUT_PROGRAM, seconds: 1 })[3]
    ).toBe("1")
    expect(() =>
      clientCommand(list(), { timeout: "timeout", seconds: 60 })
    ).toThrow()
  })

  test("timeoutProgram: a file this process may run, else null", () => {
    const dir = tempDir("args-timeout")
    const runnable = join(dir, "timeout")
    writeFileSync(runnable, "#!/bin/sh\nexit 0\n")
    chmodSync(runnable, 0o755)
    expect(timeoutProgram(runnable)).toBe(runnable)
    const plain = join(dir, "plain")
    writeFileSync(plain, "")
    chmodSync(plain, 0o644)
    expect(timeoutProgram(plain)).toBeNull()
    mkdirSync(join(dir, "folder"))
    expect(timeoutProgram(join(dir, "folder"))).toBeNull()
    expect(timeoutProgram(join(dir, "missing"))).toBeNull()
    expect(TIMEOUT_PROGRAM).toBe("/usr/bin/timeout")
  })
})
