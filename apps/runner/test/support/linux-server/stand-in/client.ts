/**
 * The client container of check L11 (specs/016-build-from-source, T165;
 * quickstart.md US2, "Linux stand-in, Mac (SC-003, L11)"; map-checks part
 * 6), on the Mac only. `plan.ts` gives the container and its packages
 * (`zekno-check-<id>-client`, on the run's network, with NET_ADMIN, the same
 * `ubuntu:24.04` digest, iproute2 and openssh-client at pinned versions);
 * here are the commands that make it a machine zekno deploys from, each one
 * a host call `host-calls.ts` lets through, run with `host-docker.ts`:
 *
 * - its own SSH key, made inside it: its public key is added to the
 *   server's authorized keys, the server's host key to its known_hosts, so
 *   no private key crosses into or out of a container (rule LC9);
 * - an SSH configuration and an `ssh` first on its PATH that reach only
 *   `root@zekno-stand-in`, the server's sshd on the run's network;
 * - its `eth0` held to 10 Mbit/s and 50 ms with netem;
 * - a driver compiled on this machine for its processor with `Bun.build`'s
 *   compile target, the devtools stub and the four autoload flags off as
 *   `apps/cli/build.ts` has them, put in on standard input.
 *
 * `server.ts down` removes the client with the rest of the run (`down.ts`).
 */
import { join } from "node:path"

import { inContainer, q } from "./shell"

/** The name the client's SSH configuration gives the server; zekno reaches `root@` it. */
export const CLIENT_HOST = "zekno-stand-in"
/** Where the client keeps what it reaches the server with, all its own. */
export const CLIENT_SSH = {
  key: "/root/.ssh/id_ed25519",
  knownHosts: "/root/.ssh/known_hosts",
  config: "/root/.ssh/zekno-config",
  /** First on the client's PATH, before the system's `/usr/bin/ssh`. */
  wrapper: "/usr/local/bin/ssh",
  system: "/usr/bin/ssh",
} as const
/** The driver, in the client. */
export const DRIVER = "/usr/local/bin/zekno-l11-driver"
/** What netem holds the client's link to (SC-003). */
export const LINK = { delay: "50ms", rate: "10mbit" } as const

const ED25519 = /^ssh-ed25519 [A-Za-z0-9+/]+={0,3}(?: [A-Za-z0-9@._-]+)?$/
const PATH = /^\/[A-Za-z0-9._/-]+$/

/** One ssh-ed25519 public key line, or a throw. */
function publicKey(line: string): string {
  const key = line.trim()
  if (!ED25519.test(key))
    throw new Error("the key is not one ssh-ed25519 public key")
  return key
}

/** In the client: its own key, made there, and its public half printed. */
export function clientKeyCommand(client: string): string[] {
  return inContainer(client, [
    "install -d -m 0700 /root/.ssh",
    `rm -f ${CLIENT_SSH.key} ${CLIENT_SSH.key}.pub`,
    `ssh-keygen -q -t ed25519 -N '' -C ${q(client)} -f ${CLIENT_SSH.key} < /dev/null`,
    `cat ${CLIENT_SSH.key}.pub`,
  ])
}

/** In the server: the client's public key authorized for root, beside the run's own. */
export function authorizeCommand(server: string, key: string): string[] {
  return inContainer(server, [
    `printf '%s\\n' ${q(publicKey(key))} >> /root/.ssh/authorized_keys`,
  ])
}

/** In the server: the client's public key taken out again, every other line kept. */
export function unauthorizeCommand(server: string, key: string): string[] {
  return inContainer(server, [
    `grep -v -x -F ${q(publicKey(key))} /root/.ssh/authorized_keys > /root/.ssh/authorized_keys.part || :`,
    "chmod 0600 /root/.ssh/authorized_keys.part",
    "mv -f /root/.ssh/authorized_keys.part /root/.ssh/authorized_keys",
  ])
}

/** In the client: known_hosts holding the server's host key under the server's name. */
export function knownHostsCommand(
  client: string,
  server: string,
  hostKey: string
): string[] {
  const [kind, key] = publicKey(hostKey).split(" ")
  return inContainer(client, [
    `printf '%s\\n' ${q(`${server} ${kind} ${key}`)} > ${CLIENT_SSH.knownHosts}`,
    `chmod 0600 ${CLIENT_SSH.knownHosts}`,
  ])
}

/** The client's SSH configuration: the server's sshd on the run's network, its own key and known_hosts, nothing more. */
export function clientSshConfig(server: string): string {
  return [
    "# zekno's check L11 (T165): the stand-in's sshd on the run's network, nothing else.",
    `Host ${CLIENT_HOST}`,
    `  HostName ${server}`,
    "  Port 22",
    "  User root",
    `  IdentityFile ${CLIENT_SSH.key}`,
    "  IdentitiesOnly yes",
    "  IdentityAgent none",
    `  UserKnownHostsFile ${CLIENT_SSH.knownHosts}`,
    "  GlobalKnownHostsFile /dev/null",
    "  StrictHostKeyChecking yes",
    "  UpdateHostKeys no",
    "  CheckHostIP no",
    "  ForwardAgent no",
    "  ClearAllForwardings yes",
    "  ControlMaster no",
    "  ControlPath none",
    "  LogLevel ERROR",
    "",
  ].join("\n")
}

/** In the container: standard input written to `path` with `mode`, through a file beside it. */
export function writeFileCommand(
  container: string,
  path: string,
  mode: 0o600 | 0o755
): string[] {
  if (!PATH.test(path)) throw new Error(`${path} is not a plain absolute path`)
  return [
    ...["docker", "exec", "-i", container, "sh", "-c"],
    [
      "set -eu",
      `mkdir -p ${path.slice(0, path.lastIndexOf("/")) || "/"}`,
      `cat > ${path}.part`,
      `chmod ${mode.toString(8).padStart(4, "0")} ${path}.part`,
      `mv -f ${path}.part ${path}`,
    ].join("\n"),
  ]
}

/** In the client: its link to the server held to 10 Mbit/s and 50 ms. */
export function shapeLinkCommand(client: string): string[] {
  return inContainer(client, [
    `tc qdisc add dev eth0 root netem delay ${LINK.delay} rate ${LINK.rate}`,
    "tc qdisc show dev eth0",
  ])
}

/** The client's processor, as `uname -m` prints it there. */
export function unameCommand(client: string): string[] {
  return ["docker", "exec", client, "uname", "-m"]
}

/** `Bun.build`'s compile target for the client's processor. */
export function driverTarget(
  uname: string
): "bun-linux-x64" | "bun-linux-arm64" {
  const machine = uname.trim()
  if (machine === "x86_64") return "bun-linux-x64"
  if (machine === "aarch64") return "bun-linux-arm64"
  throw new Error(`the client's processor is ${machine}, not x86_64 or aarch64`)
}

/** The CLI's folder, from this one. */
const CLI = join(import.meta.dir, "..", "..", "..", "..", "..", "cli")
/** The driver's source, and the stand-in for React's developer tools `apps/cli/build.ts` points Ink at. */
export const DRIVER_ENTRY = join(CLI, "test", "support", "upload-driver.ts")
export const DEVTOOLS_STUB = join(CLI, "src", "ui", "ink", "devtools-stub.ts")

/** What `Bun.build` compiles the driver from and into, with `apps/cli/build.ts`'s four autoload flags off. */
export function driverBuild(
  target: "bun-linux-x64" | "bun-linux-arm64",
  outfile: string
) {
  return {
    entrypoints: [DRIVER_ENTRY],
    compile: {
      target,
      outfile,
      autoloadDotenv: false,
      autoloadBunfig: false,
      autoloadTsconfig: false,
      autoloadPackageJson: false,
    },
  }
}

/**
 * Compiles the driver on this machine for `target` into `outfile`, Ink's
 * import of React's developer tools pointed at the CLI's stand-in as
 * `apps/cli/build.ts` points it; a failed build throws with its first message.
 */
export async function compileDriver(
  target: "bun-linux-x64" | "bun-linux-arm64",
  outfile: string
): Promise<void> {
  const result = await Bun.build({
    ...driverBuild(target, outfile),
    plugins: [
      {
        name: "no-react-devtools",
        setup(build) {
          build.onResolve({ filter: /^react-devtools-core$/ }, () => ({
            path: DEVTOOLS_STUB,
          }))
        },
      },
    ],
  })
  if (!result.success)
    throw new Error(
      `the driver did not compile: ${String(result.logs[0] ?? "no message")}`
    )
}

/** In the client: the driver with `args`. */
export function driverCommand(
  client: string,
  args: readonly string[]
): string[] {
  return ["docker", "exec", client, DRIVER, ...args]
}
