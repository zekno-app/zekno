/**
 * The proof's helper (specs/016-build-from-source, T157; quickstart.md US1,
 * "Linux stand-in, Mac and GitHub (job proof)"; LC9): what the proofs of
 * `test/scenarios/linux-proof-*.test.ts` share. A proof runs zekno of this
 * commit in this process (`run` of `src/cli/cli.ts`, the plain interface, no
 * terminal) against the runner of this commit that `server.ts up` placed in
 * the Linux stand-in at `/usr/local/bin/zekno-runner`, over the stand-in's
 * sshd.
 *
 * - Without ZEKNO_LINUX_SERVER a proof prints one skip line and starts
 *   nothing (`proofGate`).
 * - A throwaway folder holds zekno's folder (`ZEKNO_HOME`), the apps'
 *   folders, an `ssh` and its configuration; the key store is
 *   `memoryKeyStore()`. Neither the keychain nor `~/.zekno` is used.
 * - zekno starts `ssh` by its name. While a proof runs zekno, the throwaway
 *   `bin` folder comes first on the PATH of each `ssh` it starts: Bun finds a
 *   program on the PATH of the environment it is given, not on a PATH changed
 *   in `process.env`, so that environment is given (`withProofPath`). That
 *   `ssh` runs the system's with `-F` and the throwaway configuration:
 *   127.0.0.1 and the published port, the client key and known_hosts that
 *   `server.ts up` left in the run's folder. So the person's `~/.ssh` is
 *   never read or written, and no destination but `root@zekno-stand-in` is
 *   reached.
 * - The runner reads the proxy's test switch (`ZEKNO_PROXY_TEST`) from its
 *   own environment only, and SSH does not carry it. So that `ssh` puts it
 *   before the runner's path in the remote command: the proxy then takes
 *   Caddy's own authority on 127.0.0.1:18080 and 18443 of the stand-in, as
 *   015's real-proxy tests do, and asks no certificate authority.
 * - A fixture of `apps/runner/test/support/linux-server/fixtures/` is copied
 *   to an app's folder with each `FROM @BASE@` given pins.json's digest of
 *   the fixtures' base (`copyFixture`). Real-Docker fixtures listen on 8080.
 *
 * What a proof reads and removes in the stand-in is `linux-proof-stand-in.ts`;
 * the lines it compares, by their word functions, `linux-proof-lines.ts`.
 * Step 1b's proof writes H4's yes into the throwaway profile as zekno would
 * after a yes (`agreeBuildSecret`), a test seam and never an option.
 */
import { spyOn } from "bun:test"
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { basename, isAbsolute, join } from "node:path"

import type { InStandIn } from "../../../runner/test/support/linux-server/build-runs/rb7"
import { gate } from "../../../runner/test/support/linux-server/gate"
import type { HostDocker } from "../../../runner/test/support/linux-server/host/host-docker"
import { loadPins } from "../../../runner/test/support/linux-server/pins"
import {
  readState,
  runFolder,
} from "../../../runner/test/support/linux-server/stand-in/run-folder"
import { checkPort } from "../../../runner/test/support/linux-server/stand-in/sshd"
import { q } from "../../../runner/test/support/linux-server/stand-in/shell"
import { run } from "../../src/cli/cli"
import type { Deps } from "../../src/cli/context"
import { agree } from "../../src/profile/agreed"
import { memoryKeyStore } from "../../src/profile/keystore"
import { connect } from "../../src/server/transport"
import { plainUi } from "../../src/ui/plain/plain"

/** The name the proof's SSH configuration gives the stand-in; zekno reaches `root@` it. */
export const PROOF_HOST = "zekno-stand-in"
export const PROOF_DESTINATION = `root@${PROOF_HOST}`
/** The runner of this commit, placed by `server.ts up`. */
export const RUNNER_PATH = "/usr/local/bin/zekno-runner"
/** The server's name in the throwaway profile. */
export const SERVER_NAME = "stand-in"
/** The proxy's test switch, on 127.0.0.1 of the stand-in; never 3000 or 3100. */
export const PROXY_PORTS = { http: 18080, https: 18443 } as const
/** The port the real-Docker fixtures listen on. */
export const APP_PORT = 8080
/** What a fixture's FROM names before the copy gives it the base. */
export const BASE_PLACEHOLDER = "@BASE@"
/** The fixtures of the Linux stand-in. */
export const FIXTURES = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "runner",
  "test",
  "support",
  "linux-server",
  "fixtures"
)

const MINUTE = 60_000
const FIXTURE_NAME = /^[a-z0-9][a-z0-9-]*$/
const DOCKERFILE_NAME = /^(?:Dockerfile(?:\..+)?|.+\.Dockerfile)$/
const PLACEHOLDER_FROM = new RegExp(
  `^([ \\t]*FROM[ \\t]+(?:--platform=\\S+[ \\t]+)?)${BASE_PLACEHOLDER}(?=\\s|$)`,
  "gim"
)

export type ProofOpen = {
  readonly standIn: string
  readonly id: string
  /** A command in the stand-in, through `host-docker.ts`: for `curl` and `docker` checks. */
  readonly inStandIn: InStandIn
  /** The run's folder of `server.ts up`: the client key and known_hosts. */
  readonly folder: string
  /** sshd's port on 127.0.0.1. */
  readonly port: number
}

export type ProofGate =
  | { readonly ready: false; readonly skip: string }
  | ({ readonly ready: true } & ProofOpen)

/**
 * The gate of the proof `what`: its one skip line without the switch; in
 * the stand-in the switch names, its run's folder and sshd's port, read
 * from the run.json `server.ts up` wrote. A switch that names no stand-in
 * of `up`, or a run with no readable run.json, throws.
 */
export function proofGate(
  what: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
  root: string = tmpdir(),
  docker?: (id: string) => HostDocker
): ProofGate {
  const open = gate(what, env, docker)
  if (!open.ready) return open
  const state = readState(root, open.id)
  if ("reason" in state)
    throw new Error(
      `the run.json of ${open.standIn} ${state.reason}, so the proof does not know sshd's port`
    )
  return {
    ready: true,
    standIn: open.standIn,
    id: open.id,
    inStandIn: open.inStandIn,
    folder: runFolder(root, open.id),
    port: checkPort(state.port),
  }
}

/** An absolute path of one line, with no quote, for the configuration and the script. */
function plainPath(path: string, what: string): string {
  if (!isAbsolute(path) || /["'\\\r\n]/.test(path))
    throw new Error(
      `${what} ${JSON.stringify(path)} is not an absolute path without quotes`
    )
  return path
}

/**
 * The throwaway SSH configuration, read with `ssh -F`: the stand-in's sshd
 * on 127.0.0.1 and `port`, as root, with the client key and known_hosts of
 * the run's folder and nothing of the person's: no agent, no other key, no
 * global known_hosts, no forwarding, no shared connection.
 */
export function sshConfigText(input: {
  readonly port: number
  readonly key: string
  readonly knownHosts: string
}): string {
  return [
    "# zekno's ssh in the proof (T157): the stand-in's sshd on 127.0.0.1, nothing else.",
    `Host ${PROOF_HOST}`,
    "  HostName 127.0.0.1",
    `  Port ${checkPort(input.port)}`,
    "  User root",
    `  IdentityFile "${plainPath(input.key, "the client key")}"`,
    "  IdentitiesOnly yes",
    "  IdentityAgent none",
    `  UserKnownHostsFile "${plainPath(input.knownHosts, "known_hosts")}"`,
    "  GlobalKnownHostsFile /dev/null",
    "  StrictHostKeyChecking yes",
    "  UpdateHostKeys no",
    "  CheckHostIP no",
    "  ForwardAgent no",
    "  ForwardX11 no",
    "  ClearAllForwardings yes",
    "  PermitLocalCommand no",
    "  ControlMaster no",
    "  ControlPath none",
    "  LogLevel ERROR",
    "",
  ].join("\n")
}

/**
 * The throwaway `ssh`: the system's `ssh` with `-F config` and zekno's own
 * arguments, refusing any destination but `root@zekno-stand-in`. The remote
 * command that starts the runner gets the proxy's test switch before it.
 */
export function sshWrapperText(input: {
  readonly ssh: string
  readonly config: string
}): string {
  const proxyTest = `ZEKNO_PROXY_TEST=${PROXY_PORTS.http}:${PROXY_PORTS.https}`
  return [
    "#!/bin/sh",
    "# zekno's ssh in the proof (T157): the system's ssh with the proof's own configuration.",
    "set -eu",
    "count=$#",
    "next=options",
    "for arg do",
    '  case "$next" in',
    "    options)",
    '      if [ "$arg" = "--" ]; then next=destination; fi',
    "      ;;",
    "    destination)",
    `      if [ "$arg" != ${q(PROOF_DESTINATION)} ]; then`,
    `        echo ${q(`the proof's ssh reaches ${PROOF_DESTINATION} only`)} >&2`,
    "        exit 255",
    "      fi",
    "      next=command",
    "      ;;",
    "    command)",
    '      case "$arg" in',
    `        ${q(`${RUNNER_PATH} `)}*) arg="${proxyTest} $arg" ;;`,
    "      esac",
    "      next=done",
    "      ;;",
    "  esac",
    '  set -- "$@" "$arg"',
    "done",
    'shift "$count"',
    'if [ "$next" = options ]; then',
    `  echo ${q("the proof's ssh takes its destination after --")} >&2`,
    "  exit 255",
    "fi",
    `exec ${q(plainPath(input.ssh, "the system's ssh"))} -F ${q(plainPath(input.config, "the configuration"))} "$@"`,
    "",
  ].join("\n")
}

/** The system's `ssh`, found on the system's own folders, never the throwaway one. */
export function systemSsh(
  path = "/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin"
): string {
  const found = Bun.which("ssh", { PATH: path })
  if (found === null)
    throw new Error(`no ssh in ${path}; the proof reaches the stand-in with it`)
  return found
}

/**
 * Runs `work` with `bin` first on the PATH of every `ssh` zekno starts in
 * it, and nothing else changed: the same program name, the same arguments.
 */
export async function withProofPath<T>(
  bin: string,
  work: () => Promise<T>
): Promise<T> {
  const spawn = Bun.spawn
  const spy = spyOn(Bun, "spawn").mockImplementation(((
    argv: string[],
    options?: { env?: Record<string, string | undefined> }
  ) => {
    if (!Array.isArray(argv) || argv[0] !== "ssh")
      return spawn(argv as never, options as never)
    const env = { ...(options?.env ?? process.env) }
    env.PATH = `${bin}:${env.PATH ?? ""}`
    return spawn(argv as never, { ...options, env } as never)
  }) as never)
  try {
    return await work()
  } finally {
    spy.mockRestore()
  }
}

/** The command a request line carries, or undefined. */
function commandOf(text: string): string | undefined {
  const found = /^\{"command":"([a-z_]+)"/.exec(text)
  return found?.[1]
}

/** `base` (the CLI's `connect`) keeping each runner command zekno's sessions carry, in order: what is sent and what is not. */
export function recording(
  requests: string[],
  base: Deps["connect"] = connect
): Deps["connect"] {
  const decoder = new TextDecoder()
  return (target, localRunner, options) => {
    const transport = base(target, localRunner, options)
    return {
      ...transport,
      run(command, input, signal) {
        requests.push(command)
        return transport.run(command, input, signal)
      },
      open() {
        const child = transport.open()
        return {
          ...child,
          write(text) {
            for (const line of text.split("\n")) {
              const command = commandOf(line)
              if (command !== undefined) requests.push(command)
            }
            child.write(text)
          },
          // A long line (a `pack`) leaves in pieces: its first piece starts with its command.
          send(bytes) {
            const command = commandOf(decoder.decode(bytes.subarray(0, 64)))
            if (command !== undefined) requests.push(command)
            return child.send(bytes)
          },
        }
      },
    }
  }
}

export type ProofMachine = ReturnType<typeof proofMachine>

/**
 * The machine of a proof: a throwaway folder in the system's temporary
 * folder with `home` (zekno's folder), `apps/`, and `bin/ssh` with its
 * configuration for the stand-in `open` names; `memoryKeyStore()`; zekno in
 * process with the plain interface. Standard output's lines are in `out`;
 * standard error's, the server's `remote:` lines among them, in `err`, in
 * the order they came.
 */
export function proofMachine(
  open: Pick<ProofOpen, "folder" | "port">,
  ssh: string = systemSsh()
) {
  const root = mkdtempSync(join(tmpdir(), "zekno-proof-"))
  const home = join(root, "home")
  const bin = join(root, "bin")
  const apps = join(root, "apps")
  for (const folder of [home, bin, apps]) mkdirSync(folder, { mode: 0o700 })
  const config = join(root, "ssh_config")
  writeFileSync(
    config,
    sshConfigText({
      port: open.port,
      key: join(open.folder, "client_ed25519"),
      knownHosts: join(open.folder, "known_hosts"),
    }),
    { mode: 0o600 }
  )
  const wrapper = join(bin, "ssh")
  writeFileSync(wrapper, sshWrapperText({ ssh, config }))
  chmodSync(wrapper, 0o755)
  const out: string[] = []
  const err: string[] = []
  const requests: string[] = []
  const keyStore = memoryKeyStore()
  const deps: Deps = {
    home,
    cwd: apps,
    keyStore,
    connect: recording(requests),
    ui: plainUi(
      (line) => out.push(line),
      (line) => err.push(line),
      (text) => void err.push(text.trimEnd())
    ),
    // The proof's server is reached over SSH only: no runner on this machine is ever started.
    localRunner: ["false"],
  }
  const zeknoIn = (cwd: string, ...args: string[]) =>
    withProofPath(bin, () => run(args, { ...deps, cwd }))
  return {
    root,
    home,
    bin,
    config,
    deps,
    keyStore,
    out,
    err,
    requests,
    /** Runs `zekno <args>` in `cwd`; gives its exit status. */
    zeknoIn,
    /** Runs `zekno <args>` in the apps' folder. */
    zekno: (...args: string[]) => zeknoIn(apps, ...args),
    /** Forgets what was said and asked so far. */
    clear() {
      out.length = 0
      err.length = 0
      requests.length = 0
    },
    /** A new folder for `app`, under `apps/`. */
    appFolder(app: string): string {
      const folder = join(apps, app)
      mkdirSync(folder, { mode: 0o700 })
      return folder
    },
    /** `zekno init`, then the stand-in added with the runner `up` placed; a failure throws with what zekno said. */
    async addServer(): Promise<void> {
      const add = ["server", "add", SERVER_NAME, "--ssh", PROOF_DESTINATION]
      const steps = [
        ["init", "--name", "Ada"],
        [...add, "--runner-path", RUNNER_PATH],
      ]
      for (const args of steps) {
        const code = await zeknoIn(apps, ...args)
        if (code !== 0)
          throw new Error(
            `zekno ${args.join(" ")} ended with ${code}: ${err.slice(-3).join(" / ")}`
          )
      }
    },
    /** Removes the throwaway folder, the profile and its keys with it. */
    remove: () => rmSync(root, { recursive: true, force: true }),
  }
}

/**
 * The seam of step 1b's proof (T206): the yes to H4 that zekno keeps in
 * `agreed.json` once a person answers it at a terminal, written into the
 * throwaway profile before a deploy, as zekno writes it after a yes. A proof
 * runs with no terminal, where a build secret with no yes stops the deploy
 * with H9; no option of zekno writes it (FR-037f).
 */
export function agreeBuildSecret(
  machine: Pick<ProofMachine, "home">,
  entry: {
    readonly app: string
    readonly service: string
    readonly name: string
  }
): void {
  const profile = JSON.parse(
    readFileSync(join(machine.home, "profile.json"), "utf8")
  ) as { servers: { name: string; serverId: string }[] }
  const server = profile.servers.find((each) => each.name === SERVER_NAME)
  if (server === undefined)
    throw new Error(`the proof's profile has no server ${SERVER_NAME}`)
  agree(machine.home, "secrets", { server: server.serverId, ...entry })
}

/** An app name of its own for each proof run: `proof-` and six hex. */
export const newAppName = (): string =>
  `proof-${Array.from(crypto.getRandomValues(new Uint8Array(3)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")}`

/** `text` with each `FROM @BASE@` given `base`; a placeholder left anywhere else throws. */
export function withBase(text: string, base: string): string {
  if (!/^[a-z0-9][a-z0-9._/-]*@sha256:[0-9a-f]{64}$/.test(base))
    throw new Error(`${JSON.stringify(base)} is not an image by its digest`)
  const given = text.replace(PLACEHOLDER_FROM, `$1${base}`)
  if (given.includes(BASE_PLACEHOLDER))
    throw new Error(`${BASE_PLACEHOLDER} stands outside a FROM line`)
  return given
}

/**
 * Copies the fixture `name` into `into`, over what is there: each file and
 * folder as it is, each Dockerfile's `FROM @BASE@` given `base` (pins.json's
 * fixtures' base by default). Anything but files and folders throws. Gives
 * the paths written, sorted.
 */
export function copyFixture(
  name: string,
  into: string,
  base: string = loadPins().images.fixtures.image,
  fixtures: string = FIXTURES
): string[] {
  if (!FIXTURE_NAME.test(name))
    throw new Error(`${JSON.stringify(name)} is not a fixture's name`)
  const written: string[] = []
  const walk = (relative: string) => {
    const from = join(fixtures, name, relative)
    for (const entry of readdirSync(from).sort()) {
      const path = relative === "" ? entry : `${relative}/${entry}`
      const info = lstatSync(join(fixtures, name, path))
      if (info.isDirectory()) {
        mkdirSync(join(into, path), { recursive: true })
        walk(path)
      } else if (info.isFile()) {
        const text = readFileSync(join(fixtures, name, path), "utf8")
        writeFileSync(
          join(into, path),
          DOCKERFILE_NAME.test(basename(path)) ? withBase(text, base) : text
        )
        written.push(path)
      } else
        throw new Error(`${path} of ${name} is neither a file nor a folder`)
    }
  }
  walk("")
  return written.sort()
}

/** How long a proof gives one zekno command that builds. */
export const DEPLOY_MS = 10 * MINUTE
