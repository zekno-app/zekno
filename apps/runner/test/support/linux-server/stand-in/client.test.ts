/**
 * The client container of check L11 (specs/016-build-from-source, T165;
 * `client.ts`): every host call it makes is one `host-calls.ts` lets
 * through for the run's names; the client's key is made inside it and only
 * its public half leaves; its SSH reaches the server's sshd on the run's
 * network only; netem holds its link to 10 Mbit/s and 50 ms; and the driver
 * is compiled as `apps/cli/build.ts` compiles zekno. Nothing here runs Docker
 * or compiles.
 */
import { describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { checkCall } from "../host/host-calls"
import {
  authorizeCommand,
  CLIENT_HOST,
  CLIENT_SSH,
  clientKeyCommand,
  clientSshConfig,
  DEVTOOLS_STUB,
  DRIVER,
  DRIVER_ENTRY,
  driverBuild,
  driverCommand,
  driverTarget,
  knownHostsCommand,
  shapeLinkCommand,
  unameCommand,
  unauthorizeCommand,
  writeFileCommand,
} from "./client"
import { namesOf } from "./plan"

const ID = "a1b2c3d4"
const N = namesOf(ID)
const KEY =
  "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGq0k8lJ3xZ zekno-check-a1b2c3d4-client"
const HOST_KEY =
  "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIB7xQ zekno-check-a1b2c3d4-server"
const BUILD_TS = join(import.meta.dir, "../../../../../cli/build.ts")

/** The script a `docker exec … sh -c` call runs. */
const scriptOf = (args: readonly string[]) => args.at(-1)!

describe("the client's host calls", () => {
  test("each is one host-calls.ts lets through for the run's names", () => {
    const calls = [
      clientKeyCommand(N.client),
      authorizeCommand(N.server, KEY),
      unauthorizeCommand(N.server, KEY),
      knownHostsCommand(N.client, N.server, HOST_KEY),
      writeFileCommand(N.client, CLIENT_SSH.config, 0o600),
      writeFileCommand(N.client, DRIVER, 0o755),
      shapeLinkCommand(N.client),
      unameCommand(N.client),
      driverCommand(N.client, ["busybox@sha256:" + "a".repeat(64)]),
    ]
    for (const args of calls) expect(() => checkCall(args, ID)).not.toThrow()
    // Another run's client is refused.
    expect(() =>
      checkCall(unameCommand("zekno-check-zzzzzzzz-client"), ID)
    ).toThrow("runs in")
  })

  test("the client's key is made inside it and only its public half is printed; the server gains and loses only that key", () => {
    const made = scriptOf(clientKeyCommand(N.client))
    expect(made).toContain(
      `ssh-keygen -q -t ed25519 -N '' -C '${N.client}' -f ${CLIENT_SSH.key}`
    )
    expect(made.split("\n").filter((line) => line.startsWith("cat "))).toEqual([
      `cat ${CLIENT_SSH.key}.pub`,
    ])
    expect(scriptOf(authorizeCommand(N.server, KEY))).toContain(
      `'${KEY}' >> /root/.ssh/authorized_keys`
    )
    expect(scriptOf(unauthorizeCommand(N.server, KEY))).toContain(
      `grep -v -x -F '${KEY}' /root/.ssh/authorized_keys`
    )
    for (const bad of ["", "ssh-rsa AAAA", `${KEY}\nssh-ed25519 AAAA`])
      expect(() => authorizeCommand(N.server, bad)).toThrow("ssh-ed25519")
  })

  test("known_hosts names the server's host key under the server's name; the configuration reaches that sshd on port 22 only, with the client's own files", () => {
    expect(scriptOf(knownHostsCommand(N.client, N.server, HOST_KEY))).toContain(
      `'${N.server} ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIB7xQ' > ${CLIENT_SSH.knownHosts}`
    )
    const config = clientSshConfig(N.server)
    expect(config).toContain(
      `Host ${CLIENT_HOST}\n  HostName ${N.server}\n  Port 22\n  User root`
    )
    expect(config).toContain(`IdentityFile ${CLIENT_SSH.key}`)
    expect(config).toContain("IdentityAgent none")
    expect(config).toContain("StrictHostKeyChecking yes")
    expect(config.match(/^Host /gm)).toHaveLength(1)
  })

  test("a file is written through one beside it, with its mode; a path with a shell character is refused", () => {
    const write = writeFileCommand(N.client, DRIVER, 0o755)
    expect(write.slice(0, 4)).toEqual(["docker", "exec", "-i", N.client])
    expect(scriptOf(write)).toContain(`cat > ${DRIVER}.part`)
    expect(scriptOf(write)).toContain(`chmod 0755 ${DRIVER}.part`)
    expect(
      scriptOf(writeFileCommand(N.client, CLIENT_SSH.config, 0o600))
    ).toContain(`chmod 0600 ${CLIENT_SSH.config}.part`)
    expect(() => writeFileCommand(N.client, "/tmp/a b", 0o600)).toThrow(
      "not a plain absolute path"
    )
    expect(() => writeFileCommand(N.client, "relative", 0o600)).toThrow()
  })

  test("netem holds eth0 to 10 Mbit/s and 50 ms", () => {
    expect(scriptOf(shapeLinkCommand(N.client))).toContain(
      "tc qdisc add dev eth0 root netem delay 50ms rate 10mbit"
    )
  })
})

describe("the driver", () => {
  test("compiled for the client's processor: x86_64 and aarch64, nothing else", () => {
    expect(driverTarget("x86_64\n")).toBe("bun-linux-x64")
    expect(driverTarget("aarch64")).toBe("bun-linux-arm64")
    expect(() => driverTarget("armv7l")).toThrow("not x86_64 or aarch64")
  })

  test("from the CLI's driver, with apps/cli/build.ts's four autoload flags off and its devtools stub", () => {
    const build = driverBuild("bun-linux-arm64", "/tmp/zekno-l11-driver")
    expect(build.entrypoints).toEqual([DRIVER_ENTRY])
    expect(existsSync(DRIVER_ENTRY)).toBe(true)
    expect(existsSync(DEVTOOLS_STUB)).toBe(true)
    const zekno = readFileSync(BUILD_TS, "utf8")
    for (const flag of [
      "autoloadDotenv",
      "autoloadBunfig",
      "autoloadTsconfig",
      "autoloadPackageJson",
    ]) {
      expect(zekno).toContain(`${flag}: false`)
      expect(build.compile[flag as keyof typeof build.compile]).toBe(false)
    }
    expect(zekno).toContain('"src/ui/ink/devtools-stub.ts"')
    expect(build.compile.target).toBe("bun-linux-arm64")
    expect(driverCommand(N.client, ["x"])).toEqual([
      ...["docker", "exec", N.client, DRIVER, "x"],
    ])
  })
})
