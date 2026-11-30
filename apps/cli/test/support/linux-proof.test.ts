/**
 * The proof's helper (linux-proof.ts, T157), with no Docker and no network:
 * the skip line, the gate's run folder and port, the SSH configuration and
 * the throwaway `ssh` (run against a stand-in for the system's, which only
 * prints what it was given), the PATH zekno's `ssh` is found on, the
 * machine's folders and key store, the requests kept, the placeholder of
 * FROM, and that no host but 127.0.0.1 is named. The lines a proof compares
 * (linux-proof-lines.ts) are made by the CLI's word functions.
 */
import { afterAll, describe, expect, test } from "bun:test"
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"

import type { HostDocker } from "../../../runner/test/support/linux-server/host/host-docker"
import { loadPins } from "../../../runner/test/support/linux-server/pins"
import {
  makeRunFolder,
  writeState,
} from "../../../runner/test/support/linux-server/stand-in/run-folder"
import { B29Folder } from "../../src/pack/words"
import { readAgreed } from "../../src/profile/agreed"
import type { RunnerProcess, Transport } from "../../src/server/transport"
import { startedSentence } from "../../src/shared/deploy"
import {
  agreeBuildSecret,
  BASE_PLACEHOLDER,
  copyFixture,
  FIXTURES,
  PROOF_DESTINATION,
  proofGate,
  proofMachine,
  recording,
  RUNNER_PATH,
  sshConfigText,
  sshWrapperText,
  withBase,
  withProofPath,
} from "./linux-proof"
import {
  builderLines,
  folderSentences,
  remoteLine,
  resultLine,
} from "./linux-proof-lines"

const folders: string[] = []
const temp = (prefix: string) => {
  const folder = mkdtempSync(join(tmpdir(), prefix))
  folders.push(folder)
  return folder
}
afterAll(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true })
})

const BASE = loadPins().images.fixtures.image
const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g
const noDocker = (): HostDocker => ({
  id: undefined,
  endpoint: "unix:///nowhere",
  run: () => Promise.reject(new Error("no Docker in these tests")),
})

/** A stand-in for the system's ssh: prints each argument on its own line, and leaves a mark that it ran. */
function standInSsh(folder: string): { path: string; ran: string } {
  const path = join(folder, "system-ssh")
  const ran = join(folder, "ran")
  writeFileSync(
    path,
    `#!/bin/sh\ntouch '${ran}'\nfor arg do printf '%s\\n' "$arg"; done\n`
  )
  chmodSync(path, 0o755)
  return { path, ran }
}

describe("the gate", () => {
  test("without ZEKNO_LINUX_SERVER: one skip line and nothing else", () => {
    expect(proofGate("The proof of US1 and US5 (T168)", {})).toEqual({
      ready: false,
      skip: "The proof of US1 and US5 (T168) skipped: no Linux stand-in (ZEKNO_LINUX_SERVER is not set)",
    })
    expect(() =>
      proofGate("x", { ZEKNO_LINUX_SERVER: "zekno-proxy" }, tmpdir(), noDocker)
    ).toThrow("no check runs in another container")
  })

  test("in the stand-in: the run's folder and sshd's port from its run.json; none there throws", () => {
    const root = temp("zekno-proof-gate-")
    const env = { ZEKNO_LINUX_SERVER: "zekno-check-a1b2c3d4-server" }
    expect(() => proofGate("x", env, root, noDocker)).toThrow(
      "is not there, so the proof does not know sshd's port"
    )
    writeState(makeRunFolder(root, "a1b2c3d4"), {
      id: "a1b2c3d4",
      endpoint: "unix:///var/run/docker.sock",
      engine: "floor",
      store: "containerd",
      memory: false,
      port: 22022,
      before: {
        containers: [],
        volumes: [],
        networks: [],
        images: [],
        buildRecords: 0,
      },
      images: [],
    })
    const open = proofGate("x", env, root, noDocker)
    expect(open).toMatchObject({
      ready: true,
      standIn: "zekno-check-a1b2c3d4-server",
      id: "a1b2c3d4",
      folder: join(root, "zekno-check-a1b2c3d4"),
      port: 22022,
    })
  })
})

describe("zekno's ssh", () => {
  const config = sshConfigText({
    port: 22022,
    key: "/tmp/zekno-check-a1b2c3d4/client_ed25519",
    knownHosts: "/tmp/zekno-check-a1b2c3d4/known_hosts",
  })

  test("the configuration: 127.0.0.1 and the published port, the run's key and known_hosts, nothing of the person's", () => {
    const lines = config.split("\n").map((line) => line.trim())
    expect(lines).toEqual(
      expect.arrayContaining([
        "Host zekno-stand-in",
        "HostName 127.0.0.1",
        "Port 22022",
        "User root",
        'IdentityFile "/tmp/zekno-check-a1b2c3d4/client_ed25519"',
        "IdentitiesOnly yes",
        "IdentityAgent none",
        'UserKnownHostsFile "/tmp/zekno-check-a1b2c3d4/known_hosts"',
        "GlobalKnownHostsFile /dev/null",
        "StrictHostKeyChecking yes",
        "ControlPath none",
      ])
    )
    expect(lines.filter((line) => /^Host(Name)? /.test(line))).toEqual([
      "Host zekno-stand-in",
      "HostName 127.0.0.1",
    ])
    expect([...new Set(config.match(IPV4))]).toEqual(["127.0.0.1"])
    expect(config).not.toContain("~")
    expect(config).not.toContain(".ssh")
    for (const port of [3000, 3100, 22])
      expect(() =>
        sshConfigText({ port, key: "/k", knownHosts: "/h" })
      ).toThrow()
    expect(() =>
      sshConfigText({ port: 22022, key: "client_ed25519", knownHosts: "/h" })
    ).toThrow("is not an absolute path")
    expect(() =>
      sshConfigText({ port: 22022, key: '/a"b', knownHosts: "/h" })
    ).toThrow("is not an absolute path")
  })

  test("runs the system's ssh with -F and zekno's own arguments; the runner's command gets the proxy's switch; no other destination", () => {
    const folder = temp("zekno-proof-ssh-")
    const system = standInSsh(folder)
    const wrapper = join(folder, "ssh")
    writeFileSync(
      wrapper,
      sshWrapperText({ ssh: system.path, config: "/tmp/proof/ssh_config" })
    )
    chmodSync(wrapper, 0o755)
    expect(
      sshWrapperText({ ssh: system.path, config: "/c" }).match(IPV4)
    ).toBeNull()
    const ssh = (...args: string[]) => {
      const done = Bun.spawnSync([wrapper, ...args], {
        stdout: "pipe",
        stderr: "pipe",
      })
      return {
        code: done.exitCode,
        out: done.stdout.toString().split("\n").slice(0, -1),
        err: done.stderr.toString(),
      }
    }
    const zeknoArgs = [
      "-o",
      "ServerAliveInterval=30",
      "-o",
      "BatchMode=yes",
      "--",
      PROOF_DESTINATION,
    ]
    expect(ssh(...zeknoArgs, `${RUNNER_PATH} session`)).toEqual({
      code: 0,
      out: [
        "-F",
        "/tmp/proof/ssh_config",
        ...zeknoArgs,
        `ZEKNO_PROXY_TEST=18080:18443 ${RUNNER_PATH} session`,
      ],
      err: "",
    })
    // Any other remote command, and `ssh -G`, as zekno gave them.
    expect(ssh("--", PROOF_DESTINATION, "sh -s -- add").out.at(-1)).toBe(
      "sh -s -- add"
    )
    expect(ssh("-G", "-T", "--", PROOF_DESTINATION).out).toEqual([
      "-F",
      "/tmp/proof/ssh_config",
      "-G",
      "-T",
      "--",
      PROOF_DESTINATION,
    ])
    rmSync(system.ran)
    for (const args of [
      ["--", "root@example.com", `${RUNNER_PATH} session`],
      ["--", "root@127.0.0.1", `${RUNNER_PATH} session`],
      [PROOF_DESTINATION, `${RUNNER_PATH} session`],
    ]) {
      const refused = ssh(...args)
      expect(refused.code).toBe(255)
      expect(refused.err).toContain("the proof's ssh")
    }
    expect(existsSync(system.ran)).toBe(false)
  })

  test("found first on PATH by the ssh zekno starts, and by nothing else", async () => {
    const bin = temp("zekno-proof-bin-")
    writeFileSync(join(bin, "ssh"), "#!/bin/sh\necho throwaway\n")
    chmodSync(join(bin, "ssh"), 0o755)
    const original = Bun.spawn
    const said = await withProofPath(bin, async () => {
      const ssh = Bun.spawn(["ssh", "-V"], { stdout: "pipe" })
      const other = Bun.spawn(["sh", "-c", 'printf %s "$PATH"'], {
        stdout: "pipe",
      })
      return {
        ssh: (await new Response(ssh.stdout).text()).trim(),
        path: await new Response(other.stdout).text(),
      }
    })
    expect(said.ssh).toBe("throwaway")
    expect(said.path.startsWith(bin)).toBe(false)
    expect(Bun.spawn).toBe(original)
  })
})

describe("the machine", () => {
  const open = { folder: "/tmp/zekno-check-a1b2c3d4", port: 22022 }

  test("zekno's folder, the apps and the ssh in a throwaway folder, the key store in memory, zekno in process with no terminal", async () => {
    const folder = temp("zekno-proof-machine-")
    const m = proofMachine(open, standInSsh(folder).path)
    try {
      expect(m.home.startsWith(tmpdir())).toBe(true)
      expect(m.home).not.toBe(join(homedir(), ".zekno"))
      expect(m.deps.ui.asks).toBe(false)
      expect(readFileSync(m.config, "utf8")).toContain(
        `IdentityFile "${open.folder}/client_ed25519"`
      )
      expect(readFileSync(join(m.bin, "ssh"), "utf8")).toContain(
        `-F '${m.config}'`
      )
      expect(await m.zekno("init", "--name", "Ada")).toBe(0)
      expect(existsSync(join(m.home, "profile.json"))).toBe(true)
      expect(m.keyStore.size()).toBe(1)
      const app = m.appFolder("proof-a1b2c3")
      expect(app).toBe(join(m.root, "apps", "proof-a1b2c3"))
    } finally {
      m.remove()
    }
    expect(existsSync(m.root)).toBe(false)
  })

  test("keeps each runner command its sessions carry: one-shot, written, and a long line sent in pieces", () => {
    const requests: string[] = []
    const child = {
      write: () => {},
      send: () => Promise.resolve(),
    } as unknown as RunnerProcess
    const base = (() =>
      ({
        run: () => Promise.resolve({ exitCode: 0, stdout: "" }),
        open: () => child,
      }) as unknown as Transport) as never
    const transport = recording(requests, base)(
      { kind: "local", home: "/h" },
      []
    )
    void transport.run("status")
    const opened = transport.open()
    opened.write(`${JSON.stringify({ command: "version" })}\n`)
    opened.write(`${JSON.stringify({ command: "deploy", input: {} })}\n`)
    void opened.send(
      new TextEncoder().encode(`{"command":"pack","input":{"piece":"AAAA`)
    )
    void opened.send(new TextEncoder().encode('BBBB"}}\n'))
    expect(requests).toEqual(["status", "version", "deploy", "pack"])
  })

  test("step 1b's seam: H4's yes for the stand-in written into agreed.json as zekno writes it after a yes; a profile without the stand-in throws (T206)", () => {
    const home = temp("zekno-proof-agreed-")
    const serverId = `srv_${"a".repeat(32)}`
    writeFileSync(
      join(home, "profile.json"),
      JSON.stringify({ servers: [{ name: "stand-in", serverId }] })
    )
    const entry = { app: "proof-a1b2c3", service: "web", name: "NPM_TOKEN" }
    agreeBuildSecret({ home }, entry)
    expect(readAgreed(home).secrets).toEqual([{ server: serverId, ...entry }])
    writeFileSync(
      join(home, "profile.json"),
      JSON.stringify({ servers: [{ name: "prod-1", serverId }] })
    )
    expect(() => agreeBuildSecret({ home }, entry)).toThrow(
      "the proof's profile has no server stand-in"
    )
  })
})

describe("the fixtures", () => {
  test("each FROM placeholder given pins.json's base by digest; nothing else changed", () => {
    const into = temp("zekno-proof-fixture-")
    expect(copyFixture("dockerfile-web", into)).toEqual([
      "Dockerfile",
      "start.sh",
      "www/index.html",
      "zekno.app.json",
    ])
    const dockerfile = readFileSync(join(into, "Dockerfile"), "utf8")
    expect(dockerfile).toContain(`\nFROM ${BASE}\n`)
    expect(dockerfile).not.toContain(BASE_PLACEHOLDER)
    expect(readFileSync(join(into, "zekno.app.json"), "utf8")).toBe(
      readFileSync(join(FIXTURES, "dockerfile-web", "zekno.app.json"), "utf8")
    )
    expect(
      JSON.parse(readFileSync(join(into, "zekno.app.json"), "utf8")).services
        .web.networking
    ).toEqual({ port: 8080 })
    for (const name of ["fails-at-step", "slow-step"]) {
      const raw = readFileSync(join(FIXTURES, name, "Dockerfile"), "utf8")
      expect(raw).toContain(`FROM ${BASE_PLACEHOLDER}`)
      copyFixture(name, into)
      expect(readFileSync(join(into, "Dockerfile"), "utf8")).toBe(
        withBase(raw, BASE)
      )
    }
    expect(() => copyFixture("../dockerfile-web", into)).toThrow(
      "is not a fixture's name"
    )
  })

  test("the placeholder is given only in a FROM line, with or without --platform; anywhere else, or a base not by digest, throws", () => {
    expect(
      withBase("FROM --platform=linux/arm64 @BASE@ AS x\nRUN true\n", BASE)
    ).toBe(`FROM --platform=linux/arm64 ${BASE} AS x\nRUN true\n`)
    expect(withBase("from @BASE@\n", BASE)).toBe(`from ${BASE}\n`)
    expect(() => withBase("FROM @BASE@\nRUN echo @BASE@\n", BASE)).toThrow(
      "stands outside a FROM line"
    )
    expect(() => withBase("FROM @BASE@\n", "busybox:1.36.1")).toThrow(
      "is not an image by its digest"
    )
  })
})

describe("the lines a proof compares", () => {
  test("B29 for the folder sent from pass 1 of it, D17, today's result line, by the CLI's word functions", () => {
    const into = temp("zekno-proof-lines-")
    copyFixture("dockerfile-web", into)
    const said = folderSentences(into, "stand-in", join(into, "..", "home"))
    // Three files under 512 bytes and the folder www: a header each, a block of data each, and the end's two blocks.
    // The fixture's zekno.app.json is zekno's own, never sent, and listed by zekno's own rule.
    expect(said).toEqual(
      B29Folder({
        title: { id: "B1", server: "stand-in" },
        size: { id: "B3", files: 3, bytes: 1024 + 3 * 1024 + 512 },
        largest: { id: "B4", largest: [{ folder: "www", bytes: 512 + 1024 }] },
        leftOut: {
          id: "B5",
          groups: [{ rule: "zekno", paths: ["zekno.app.json"] }],
          ignoreFile: null,
        },
      })
    )
    writeFileSync(join(into, ".env"), "A=1\n")
    expect(() => folderSentences(into, "stand-in", "/nowhere")).toThrow(
      "leaves out .env"
    )
    expect(remoteLine("#9 DONE 0.1s")).toBe("remote: #9 DONE 0.1s")
    expect(
      builderLines(["remote: #9 DONE 0.1s", "remote: other", "Sends"])
    ).toEqual(["remote: #9 DONE 0.1s"])
    expect(resultLine(2, "proof-a1b2c3", "stand-in")).toBe(
      startedSentence({
        sequence: 2,
        app: "proof-a1b2c3",
        server: "stand-in",
        secrets: 0,
      })
    )
  })
})
