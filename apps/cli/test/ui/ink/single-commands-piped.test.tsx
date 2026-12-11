/**
 * User Story 5: single commands that match the app at a terminal, and stay
 * plain and stable in scripts (contracts/commands.md, boards "zekno deploy:
 * success and failure" and "Status, lists, errors and piped output").
 *
 * This file: piped output, a zekno and a runner one release apart, and one
 * connection per command. The terminal's boards are in single-
 * commands.test.tsx.
 */
import { describe, expect, spyOn, test } from "bun:test"
import { compareRunnerVersions, isDevVersion } from "@workspace/core"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { RUNNER_MAIN, tempDir } from "../../../../runner/test/support/helpers"
import { HELP } from "../../../src/cli/cli"
import { secretsWords } from "../../../src/shared/deploy"
import {
  plainUi,
  processPlainUi,
  wantsPlain,
} from "../../../src/ui/plain/plain"
import { ORDERED_VERSIONS } from "../../../../../packages/core/test/fixtures/versions"
import runnerPackage from "../../../../runner/package.json"
import { COMPOSE_V1, COMPOSE_V2, machine, ready } from "../../support/helpers"
import {
  realRunner,
  sshStandIn,
  standInServer,
  withSsh,
} from "../../support/stand-in-server"
import { where, atTerminal, piped } from "./single-commands-helpers"

describe("piped, in scripts and CI: plain and stable (contracts/commands.md)", () => {
  /** Printable ASCII and tabs only: no escape byte, no symbol, no box line. */
  const PLAIN = /^[\x20-\x7e\t]*$/

  test("every command writes plain lines only: no escape byte, no symbol, no panel, no cursor movement", async () => {
    const m = machine()
    const plain = piped(m)
    const project = join(m.project, "zekno.json")
    const runs: [number, string[]][] = [
      [0, ["init", "--name", "Ada"]],
      [0, ["server", "add", "dev", "--local"]],
      [0, ["server", "ls"]],
      [0, ["secret", "set", "GREETING", ...where]],
      [0, ["secret", "ls", ...where]],
      [0, ["deploy", ...where]],
      [0, ["deploy", ...where, "--json"]],
      [0, ["status", "--server", "dev"]],
      [0, ["status", "--server", "dev", "--json"]],
      [0, ["logs", ...where, "--no-follow"]],
      [0, ["rollback", ...where]],
      [0, ["secret", "rm", "GREETING", ...where]],
      [0, ["link", ...where]],
      [0, ["deploy"]],
      [1, ["deploy", "--app", "web", "--server", "nowhere"]],
      [2, ["secret", "set", "API_KEY", "sk_live_51H"]],
      [2, ["deploy", "--bogus"]],
    ]
    m.compose(COMPOSE_V1)
    m.typing("demo-value")
    m.docker.ps(
      "web",
      '{"Service":"web","State":"running","ExitCode":0,"Health":""}\n'
    )
    m.docker.logs("web", "web-1  | 2026-11-14T21:52:03.000000001Z started\n")
    for (const [status, args] of runs) {
      if (args[0] === "deploy" && args.length === 1) m.compose(COMPOSE_V2)
      expect([args.join(" "), await m.zekno(...args)]).toEqual([
        args.join(" "),
        status,
      ])
    }
    // A failed start: the failure sentence, then Docker's lines, on standard error.
    m.docker.failWith(1)
    m.docker.upPrints({
      stdout: "Pulling web\n",
      stderr: "pull access denied for example/web\n",
    })
    expect(await m.zekno("deploy", ...where)).toBe(1)
    expect(existsSync(project)).toBe(true)

    expect(plain.written.length).toBeGreaterThan(20)
    // An error of two lines is written at once, with a line break between them.
    for (const line of plain.written.flatMap((entry) =>
      entry.line.split("\n")
    )) {
      expect(line).toMatch(PLAIN)
      expect(line).not.toContain("\x1b")
    }
    expect(plain.out()).toContain(
      "Deploy 1 of web is running on dev with 1 secret."
    )
    expect(plain.out()).toContain(
      '{"outcome":"started","app":"web","sequence":2,"server":"dev"}'
    )
    expect(plain.out()).toContain("web\tdeploy 2\trunning")
    expect(plain.out()).toContain(
      "2026-11-14T21:52:03.000000001Z\tweb\tstarted"
    )
    expect(plain.out()).toContain(
      "Deploy 4 of web is running on dev with no secrets."
    )
    const failed = plain.err().slice(-3)
    expect(failed[0]).toBe(
      "Deploy 5 of web was accepted by dev, but the app did not start. Check Docker on the server."
    )
    // Docker's standard output and error come in either order.
    expect(failed.slice(1).sort()).toEqual([
      "remote: Pulling web",
      "remote: pull access denied for example/web",
    ])
  })

  test("the count of secrets in a deploy's line: no secrets, 1 secret, 2 secrets", async () => {
    expect([0, 1, 2, 12].map(secretsWords)).toEqual([
      "no secrets",
      "1 secret",
      "2 secrets",
      "12 secrets",
    ])
    const m = await ready()
    const plain = piped(m)
    expect(await m.zekno("deploy", ...where)).toBe(0)
    for (const name of ["A_ONE", "B_TWO"]) {
      m.typing("v")
      expect(await m.zekno("secret", "set", name, ...where)).toBe(0)
      expect(await m.zekno("deploy", ...where)).toBe(0)
    }
    expect(plain.out().filter((line) => line.startsWith("Deploy "))).toEqual([
      "Deploy 1 of web is running on dev with no secrets.",
      "Deploy 2 of web is running on dev with 1 secret.",
      "Deploy 3 of web is running on dev with 2 secrets.",
    ])
    // Nothing but the result line while a deploy runs and when it started: no stage, no Docker line.
    expect(plain.err()).toEqual([])
  })

  test("--json: one JSON object on standard output and nothing else; when the app did not start, Docker's lines on standard error", async () => {
    const m = await ready()
    const plain = piped(m)
    m.docker.upPrints({ stderr: " Container zekno-web-web-1  Started\n" })
    expect(await m.zekno("deploy", ...where, "--json")).toBe(0)
    expect(plain.written).toEqual([
      {
        to: "out",
        line: '{"outcome":"started","app":"web","sequence":1,"server":"dev"}',
      },
    ])
    plain.clear()
    m.docker.failWith(1)
    expect(await m.zekno("deploy", ...where, "--json")).toBe(1)
    expect(plain.written).toEqual([
      {
        to: "out",
        line: '{"outcome":"start_failed","app":"web","sequence":2,"server":"dev"}',
      },
      { to: "remote", line: "remote:  Container zekno-web-web-1  Started" },
    ])
  })

  test("without a terminal a command never asks: a missing detail or answer is an error that names the flag", async () => {
    const m = await ready()
    // The plain interface with nothing queued to type: as with no terminal at all.
    const err: string[] = []
    m.deps.ui = plainUi(
      () => {},
      (line) => void err.push(line)
    )
    expect(await m.zekno("secret", "set", "GREETING", ...where)).toBe(1)
    expect(err.at(-1)).toBe(
      "There is no terminal to ask on. Pipe the value in and add `--stdin`."
    )
    expect(await m.zekno("deploy", "--server", "dev")).toBe(2)
    expect(err.at(-1)).toContain(
      "Say which app with `--app <name>`, or link this folder to it with `zekno link`, which keeps it in zekno.json."
    )
    expect(await m.zekno("deploy", "--app", "web")).toBe(2)
    expect(err.at(-1)).toContain("`--server <name>`")
    m.tamper("profile.json", (profile) => ({
      ...profile,
      servers: profile.servers.map((server: object) => ({
        ...server,
        target: {
          kind: "ssh",
          destination: "deploy@203.0.113.7",
          runnerPath: "zekno-runner",
        },
      })),
    }))
    expect(await m.zekno("server", "update", "dev")).toBe(1)
    expect(err.at(-1)).toBe(
      "There is no terminal to ask on. Add `--yes` to update the runner on dev."
    )
  })

  test("plain lines when standard output or standard input is not a terminal, with --json, or with TERM=dumb; the interface otherwise", () => {
    const tty = { isTTY: true }
    const notTty = { isTTY: false }
    expect(wantsPlain(["deploy"], tty, tty, {})).toBe(false)
    // `zekno deploy < /dev/null` at a terminal, as on the board: the plain line.
    expect(wantsPlain(["deploy"], tty, notTty, {})).toBe(true)
    expect(wantsPlain(["deploy"], notTty, tty, {})).toBe(true)
    expect(wantsPlain(["deploy"], {}, {}, {})).toBe(true)
    expect(wantsPlain(["deploy", "--json"], tty, tty, {})).toBe(true)
    expect(wantsPlain(["deploy"], tty, tty, { TERM: "dumb" })).toBe(true)
  })

  test("piped, a failure goes to standard error as it is, with no colour, and the command ends only once standard error has taken it", async () => {
    const written: string[] = []
    // Standard error as a pipe that is full: it takes the text, and says to wait.
    const write = spyOn(process.stderr, "write").mockImplementation(
      ((chunk: string) => (written.push(String(chunk)), false)) as never
    )
    const coloured = spyOn(console, "error")
    try {
      const ui = processPlainUi()
      ui.warn("Careful.")
      ui.error('No server named "prod". Connected servers: dev.')
      expect(written).toEqual([
        "Careful.\n",
        'No server named "prod". Connected servers: dev.\n',
      ])
      expect(coloured).not.toHaveBeenCalled()
      let closed = false
      const closing = ui.close().then(() => (closed = true))
      await Bun.sleep(30)
      expect(closed).toBe(false)
      process.stderr.emit("drain")
      await closing
      expect(closed).toBe(true)
    } finally {
      write.mockRestore()
      coloured.mockRestore()
    }
  })

  test("`zekno` with no arguments and no terminal prints the help and exits with status 2, as before", async () => {
    const child = Bun.spawn(
      [process.execPath, join(import.meta.dir, "../../../src/main.ts")],
      {
        stdin: "pipe",
        stdout: "pipe",
        stderr: "pipe",
        // A profile folder that does not exist: the help is printed before anything is read.
        env: {
          ...process.env,
          ZEKNO_HOME: join(tempDir("no-profile"), "none"),
        },
      }
    )
    child.stdin.end()
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect(code).toBe(2)
    expect(out).toBe(`${HELP}\n`)
    expect(err).toBe("")
    expect(out).not.toContain("\x1b")
  })
})

describe("a zekno and a runner one release apart still deploy (FR-021)", () => {
  /** The version the repository's runner reports, and the versions of the ordered list just after and just before it. */
  const own = runnerPackage.version
  const after = ORDERED_VERSIONS.find(
    (version) => compareRunnerVersions(version, own) > 0
  )!
  const before = ORDERED_VERSIONS.filter(
    (version) => compareRunnerVersions(version, own) < 0
  ).at(-1)!
  const at = ["--app", "web", "--server", "prod"]

  test(`a zekno that carries ${after} (the runner is older) and one that carries ${before} (the runner is newer) each deploy to a runner of ${own}`, async () => {
    expect(after).toBeDefined()
    expect(before).toBeDefined()
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    m.compose(COMPOSE_V1)
    const server = standInServer()
    // The real runner process, with the stand-in Docker, already on the server: it is used as it is.
    server.installed(realRunner(m.docker.path))
    const carrying = (version: string) =>
      (m.deps.release = {
        version,
        files: {
          "linux-x64": { sha256: null },
          "linux-arm64": { sha256: null },
        },
      })
    const said = (from: number) =>
      m.err.slice(from).filter((line) => line.startsWith("The runner on prod "))
    // D1 or D2 of contracts/versions.md, when exactly one of the two is a development release: these tests hold for a dev or a prod version.
    const dev = (runner: string, carried: string) =>
      isDevVersion(runner) && !isDevVersion(carried)
        ? ` Version ${runner} is a development release.`
        : isDevVersion(carried) && !isDevVersion(runner)
          ? " This zekno carries a development release."
          : ""
    await withSsh(sshStandIn(server), async () => {
      carrying(after)
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@example.test")
      ).toBe(0)
      m.typing("hello")
      expect(await m.zekno("secret", "set", "GREETING", ...at)).toBe(0)
      expect(await m.zekno("deploy", ...at)).toBe(0)
      let out = m.out.length
      let err = m.err.length
      expect(await m.zekno("status", "--server", "prod")).toBe(0)
      expect(m.out.slice(out)).toContainEqual(
        expect.stringMatching(/^web\tdeploy 1\t/)
      )
      // W2 of contracts/versions.md: older, the same protocol.
      expect(said(err)).toEqual([
        `The runner on prod is version ${own}, older than this zekno's ${after}. Everything works with it. To bring it to ${after}, run \`zekno server update prod\`.${dev(own, after)}`,
      ])

      carrying(before)
      expect(await m.zekno("deploy", ...at)).toBe(0)
      out = m.out.length
      err = m.err.length
      expect(await m.zekno("status", "--server", "prod")).toBe(0)
      expect(m.out.slice(out)).toContainEqual(
        expect.stringMatching(/^web\tdeploy 2\t/)
      )
      // W4: newer, the same protocol.
      expect(said(err)).toEqual([
        `The runner on prod is version ${own}, newer than this zekno's ${before}. It works with this zekno. Update zekno to match it; \`zekno server update\` never replaces a newer runner.${dev(own, before)}`,
      ])
      // The deploys' `up`: `zekno status` also has the runner read its proxy with `docker inspect` (specs/015-domains-https, CL6).
      expect(
        m.docker
          .calls()
          .filter((call) => / up -d /.test(call.args))
          .map((call) => call.env.GREETING)
      ).toEqual(["hello", "hello"])
    })
  }, 60_000)
})

describe("one connection per command (FR-034)", () => {
  test("`server add`, `deploy` and `status` each start the runner once, at a terminal as when piped", async () => {
    const m = machine()
    const log = join(m.project, "starts.log")
    m.deps.localRunner = [
      "sh",
      "-c",
      `for word; do :; done; echo "$word" >> "$0"; exec "$@"`,
      log,
      "env",
      `ZEKNO_DOCKER=${m.docker.path}`,
      process.execPath,
      RUNNER_MAIN,
    ]
    // A first answer that is late on a busy machine costs one more process and nothing else; this test is about requests sharing one.
    const connect = m.deps.connect
    m.deps.connect = (target, localRunner, options) => ({
      ...connect(target, localRunner, options),
      firstAnswerMs: undefined,
    })
    const starts = () =>
      existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : []
    piped(m)
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    m.compose(COMPOSE_V1)
    const once = async (run: () => Promise<number>) => {
      const before = starts().length
      expect(await run()).toBe(0)
      expect(starts().slice(before)).toEqual(["session"])
    }
    await once(() => m.zekno("server", "add", "dev", "--local"))
    await once(async () => (await atTerminal(m, 100, "deploy", ...where)).code)
    await once(
      async () => (await atTerminal(m, 100, "status", "--server", "dev")).code
    )
    await once(() => m.zekno("deploy", ...where))
    await once(() => m.zekno("status", "--server", "dev"))
    expect(starts()).toEqual(Array(5).fill("session"))
  })
})
