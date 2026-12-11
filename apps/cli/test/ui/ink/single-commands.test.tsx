/**
 * User Story 5: single commands that match the app at a terminal, and stay
 * plain and stable in scripts (contracts/commands.md, boards "zekno deploy:
 * success and failure" and "Status, lists, errors and piped output").
 *
 * This file: zekno deploy, status, lists and errors at a terminal. Piped
 * output, a zekno and a runner one release apart, and one connection per
 * command are in single-commands-piped.test.tsx; what both share is in
 * single-commands-helpers.tsx.
 */
import { describe, expect, spyOn, test } from "bun:test"
import { chmodSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { PassThrough, Writable } from "node:stream"

import { runner, tempDir } from "../../../../runner/test/support/helpers"
import { sshUnreachable } from "../../../src/server/session"
import { inkUi } from "../../../src/ui/ink/ink"
import { ready, screenOf } from "../../support/helpers"
import {
  where,
  linesOf,
  fits,
  atTerminal,
  piped,
  shown,
  drawn,
} from "./single-commands-helpers"

describe("zekno deploy at a terminal (board 'zekno deploy: success and failure')", () => {
  test("a deploy that started: the summary panel, the stage row, the result line and what to run next", () => {
    const lines = linesOf(
      drawn(
        shown(
          { stage: "started", running: false, outcome: "started" },
          { ms: 6100 }
        )
      )
    )
    expect(lines[0]).toBe("")
    expect(lines[1]).toMatch(/^╭─ Deploy 5 ─+╮$/)
    expect(lines.slice(2, 5)).toEqual([
      expect.stringMatching(/^│ app +demo +│$/),
      expect.stringMatching(/^│ server +prod +│$/),
      expect.stringMatching(/^│ secrets +2 +│$/),
    ])
    expect(lines[5]).toMatch(/^╰─+╯$/)
    expect(lines.slice(6)).toEqual([
      "",
      "✔ Checked  ✔ Signed  ✔ Sent  ✔ Started",
      "",
      "✔ demo is live on prod in 6.1s",
      "  zekno logs to watch it, zekno rollback to undo",
      "",
    ])
  })

  test("an app that did not start: ✖ Starting, that the number is used, what Docker said, and what to do", () => {
    const failed = shown(
      {
        sequence: 6,
        stage: "failed",
        running: false,
        outcome: "start_failed",
        lines: [
          "pull access denied for example/web, repository does not exist or may require 'docker login'",
        ],
      },
      { ms: 3000 }
    )
    const text = drawn(failed)
    const lines = linesOf(text)
    expect(lines[1]).toMatch(/^╭─ Deploy 6 ─+╮$/)
    expect(lines).toContain("✔ Checked  ✔ Signed  ✔ Sent  ✖ Starting")
    const result = lines.indexOf(
      "✖ prod accepted deploy 6, but the app did not start."
    )
    expect(result).toBeGreaterThan(0)
    expect(lines[result + 1]).toBe(
      "  Number 6 is used, so the next deploy will be 7."
    )
    expect(lines[result + 3]).toMatch(/^╭─ Docker said ─+╮$/)
    expect(text.replace(/[│\s]+/g, " ")).toContain(
      "pull access denied for example/web, repository does not exist or may require 'docker login'"
    )
    expect(lines.at(-2)).toBe(
      "Fix compose.yaml and run zekno deploy again, or go back with zekno rollback."
    )
    // The panel is no wider than the summary panel above it.
    expect([...lines[result + 3]!].length).toBe([...lines[1]!].length)
  })

  test("a rollback that did not start points at a fixed Compose file and further back, with the flags typed", () => {
    const rolled = {
      ...shown({
        sequence: 4,
        stage: "failed",
        running: false,
        outcome: "start_failed",
      }),
      start: {
        app: "demo",
        server: "prod",
        flags: " --app demo --server prod",
      },
    }
    const words = (text: string) => text.replace(/\s+/g, " ")
    expect(words(drawn(rolled, 200))).toContain(
      "Deploy a fixed Compose file with zekno deploy --app demo --server prod, or go back further with zekno rollback --app demo --server prod --to <number>."
    )
    const started = {
      ...shown({ stage: "started", running: false, outcome: "started" }),
      start: rolled.start,
    }
    expect(linesOf(drawn(started, 200))).toContain(
      "  zekno logs --app demo --server prod to watch it, zekno rollback --app demo --server prod to undo"
    )
  })

  test("while it runs: the stage in progress has the spinner, and the latest of Docker's lines is the one live line", () => {
    const lines = linesOf(
      drawn(
        shown({
          stage: "starting",
          lines: [" Container zekno-demo-web-1  Recreate"],
        })
      )
    )
    expect(lines).toContainEqual(
      expect.stringMatching(
        /^✔ Checked {2}✔ Signed {2}✔ Sent {2}[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] Starting$/
      )
    )
    expect(lines.at(-1)).toBe("  Container zekno-demo-web-1  Recreate")
    // Docker's line is set in by two columns, however it began: a server's words never start at
    // the left edge, where zekno's own result line starts.
    for (const said of [
      "✔ demo is live on prod in 3.1s",
      "    ✔ demo is live on prod",
      "\t✖ prod accepted deploy 6, but the app did not start.",
    ]) {
      const last = linesOf(
        drawn(shown({ stage: "starting", lines: [said] }))
      ).at(-1)!
      expect(last).toBe(`  ${said.trim()}`)
    }
    // Before the first of Docker's lines, the line is there and empty, so nothing moves when it comes.
    expect(linesOf(drawn(shown({ stage: "sent" }))).length).toBe(lines.length)
  })

  test("a deploy refused or cut off keeps its stage row with ✖ where it stopped, and says nothing more itself", () => {
    const lines = linesOf(
      drawn(shown({ stage: "sent", running: false, outcome: "error" }))
    )
    expect(lines).toContain("✔ Checked  ✔ Signed  ✔ Sent  ✖ Starting")
    expect(lines.join("\n")).not.toContain("is live")
    expect(lines.join("\n")).not.toContain("Docker said")
  })

  test("narrower than a panel, under 60 columns, every line stays inside the window: panels shrink and words wrap", () => {
    const long = "x".repeat(150)
    for (const columns of [20, 40, 59, 60, 64, 80]) {
      fits(
        drawn(
          shown(
            { stage: "started", running: false, outcome: "started" },
            { ms: 1 }
          ),
          columns
        ),
        columns
      )
      fits(
        drawn(
          shown({
            sequence: 6,
            stage: "failed",
            running: false,
            outcome: "start_failed",
            lines: [long, "a b ".repeat(40)],
          }),
          columns
        ),
        columns
      )
      fits(drawn(shown({ stage: "starting", lines: [long] }), columns), columns)
    }
  })

  test("more of Docker's lines than are kept: the panel says how many came before those shown", () => {
    const text = drawn(
      shown(
        {
          sequence: 6,
          stage: "failed",
          running: false,
          outcome: "start_failed",
          lines: ["last"],
        },
        { dropped: 12 }
      )
    )
    expect(text).toContain(
      "Left out Docker's first 12 lines. The last 500 are kept."
    )
  })

  test("end to end against a runner: the board's lines, a failed start, and the stage row left in place before an error", async () => {
    const m = await ready()
    m.typing("demo-value")
    expect(await m.zekno("secret", "set", "GREETING", ...where)).toBe(0)
    const started = await atTerminal(m, 100, "deploy", ...where)
    expect(started.code).toBe(0)
    const lines = linesOf(started.text)
    expect(lines).toContainEqual(expect.stringMatching(/^╭─ Deploy 1 ─+╮$/))
    expect(lines).toContain("✔ Checked  ✔ Signed  ✔ Sent  ✔ Started")
    expect(lines).toContainEqual(
      expect.stringMatching(/^✔ web is live on dev in \d+\.\ds$/)
    )
    // The app and server were typed as flags, so what to run next carries them.
    expect(lines).toContain(
      "  zekno logs --app web --server dev to watch it, zekno rollback --app web --server dev to undo"
    )
    expect(started.text).not.toContain("remote:")

    m.docker.failWith(1)
    m.docker.upPrints({ stderr: "pull access denied for example/web\n" })
    const failed = await atTerminal(m, 100, "deploy", ...where)
    expect(failed.code).toBe(1)
    const after = linesOf(failed.text)
    expect(after).toContain("✔ Checked  ✔ Signed  ✔ Sent  ✖ Starting")
    expect(after).toContain(
      "✖ dev accepted deploy 2, but the app did not start."
    )
    expect(after).toContain("  Number 2 is used, so the next deploy will be 3.")
    expect(after).toContainEqual(
      expect.stringMatching(/^│ pull access denied for example\/web +│$/)
    )
    expect(after).toContain(
      "Fix compose.yaml and run zekno deploy again, or go back with zekno rollback --app web --server dev."
    )

    // A runner that answers who it is, then is gone as soon as the deploy is sent: the connection drops.
    m.docker.failWith(0)
    const status = (await runner(m.runnerHome, m.docker.path, "status")).json
    const frame = (value: unknown) =>
      `printf '%s\\n' '${JSON.stringify({ result: value })}'`
    m.deps.localRunner = [
      "sh",
      "-c",
      `read -r l; ${frame({ version: "0.1.0", protocol: 2 })}; read -r l; ${frame(status)}; read -r l; exit 1`,
    ]
    const dropped = await atTerminal(m, 100, "deploy", ...where)
    expect(dropped.code).toBe(1)
    const end = linesOf(dropped.text)
    const row = end.indexOf("✔ Checked  ✔ Signed  ✔ Sent  ✖ Starting")
    const error = end.indexOf(
      "✖ The connection to the runner ended before it answered."
    )
    expect(row).toBeGreaterThan(0)
    expect(error).toBeGreaterThan(row)
  })
})

describe("status, lists and errors at a terminal (board 'Status, lists, errors and piped output')", () => {
  test("status: the server, reachable, its team list, then each app with its deploy and state", async () => {
    const m = await ready()
    expect(await m.zekno("deploy", ...where)).toBe(0)
    expect(await m.zekno("deploy", "--app", "worker", "--server", "dev")).toBe(
      0
    )
    m.docker.ps(
      "web",
      '{"Service":"web","State":"running","ExitCode":0,"Health":""}\n'
    )
    m.docker.ps(
      "worker",
      '{"Service":"worker","State":"exited","ExitCode":1,"Health":""}\n'
    )
    const { code, text } = await atTerminal(m, 100, "status", "--server", "dev")
    expect(code).toBe(0)
    const lines = linesOf(text)
    expect(lines[0]).toBe("dev ● reachable team list v2")
    expect(lines).toContainEqual(
      expect.stringMatching(/^web +deploy 1 +● running$/)
    )
    expect(lines).toContainEqual(
      expect.stringMatching(/^worker +deploy 1 +● stopped$/)
    )
  })

  test("status lists the apps as Home does, the latest deploy first, at a terminal and piped; one this machine never deployed comes last", async () => {
    const m = await ready()
    for (const app of ["web", "worker", "api", "zoo"])
      expect(await m.zekno("deploy", "--app", app, "--server", "dev")).toBe(0)
    // api again, so it is the latest; zoo as deployed from another machine: this one has no history of it.
    expect(await m.zekno("deploy", "--app", "api", "--server", "dev")).toBe(0)
    const serverId = JSON.parse(
      readFileSync(join(m.home, "profile.json"), "utf8")
    ).servers[0].serverId
    rmSync(join(m.home, "history", serverId, "zoo.json"))
    const { text } = await atTerminal(m, 100, "status", "--server", "dev")
    const rows = linesOf(text).filter((line) => / deploy \d/.test(line))
    expect(rows.map((line) => line.split(" ")[0])).toEqual([
      "api",
      "worker",
      "web",
      "zoo",
    ])
    const plain = piped(m)
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    expect(
      plain
        .out()
        .filter((line) => line.includes("\tdeploy "))
        .map((line) => line.split("\t")[0])
    ).toEqual(["api", "worker", "web", "zoo"])
  })

  test("a step SSH may write into is drawn once and still, and is gone when it ends: no 'Asking' line stays above the answer", async () => {
    let raw = ""
    const stdout = Object.assign(
      new Writable({
        write(chunk, _encoding, done) {
          raw += String(chunk)
          done()
        },
      }),
      { columns: 100, rows: 40, isTTY: true }
    )
    // Drawn as at a terminal: redrawn in place, and erased where Ink erases.
    const ui = inkUi({
      stdout: stdout as unknown as NodeJS.WriteStream,
      stdin: new PassThrough() as unknown as NodeJS.ReadStream,
      interactive: true,
    })
    let during: string[] = []
    let still = false
    // As `zekno status` does over SSH, and then main.ts closes the interface once the command has returned.
    const command = async () => {
      await ui.step(
        "Asking prod",
        async () => {
          await Bun.sleep(150)
          during = screenOf(raw)
          const written = raw.length
          // Nothing is animated: SSH may be asking for a password on this terminal.
          await Bun.sleep(300)
          still = raw.length === written
        },
        { quiet: true }
      )
      ui.line("prod: team list version 2", ["prod"])
      ui.table([["demo", "deploy 4"]])
    }
    await command()
    await ui.close()
    expect(during.filter(Boolean)).toEqual(["  Asking prod…"])
    expect(still).toBe(true)
    expect(screenOf(raw).filter(Boolean)).toEqual(["prod", "demo  deploy 4"])
  })

  test("secret ls: names and versions, which are not deployed yet, and that values are never shown", async () => {
    const m = await ready()
    m.typing("one")
    expect(await m.zekno("secret", "set", "DATABASE_URL", ...where)).toBe(0)
    expect(await m.zekno("deploy", ...where)).toBe(0)
    m.typing("two")
    expect(await m.zekno("secret", "set", "SESSION_KEY", ...where)).toBe(0)
    const { code, text } = await atTerminal(m, 100, "secret", "ls", ...where)
    expect(code).toBe(0)
    expect(linesOf(text).filter(Boolean)).toEqual([
      expect.stringMatching(/^DATABASE_URL +version 1$/),
      expect.stringMatching(/^SESSION_KEY +version 1, not deployed yet$/),
      "web on dev. Values are never shown.",
    ])
    expect(text).not.toContain("one")
    expect(text).not.toContain("two")
  })

  test("server ls: name, where it is and its id, from the left edge", async () => {
    const m = await ready()
    const { text } = await atTerminal(m, 100, "server", "ls")
    expect(linesOf(text).filter(Boolean)).toEqual([
      expect.stringMatching(/^dev {2}this machine {2}srv_[0-9a-f]{32}$/),
    ])
  })

  test("an error: ✖ and its first sentence, the rest below it, commands without backticks", async () => {
    const m = await ready()
    const value = await atTerminal(
      m,
      100,
      "secret",
      "set",
      "API_KEY",
      "sk_live_51H"
    )
    expect(value.code).toBe(2)
    expect(linesOf(value.text).filter(Boolean)).toEqual([
      "✖ A secret value is never given as an argument.",
      "  It would stay in your shell history. Run zekno secret set API_KEY and type it when asked.",
      "  Run zekno --help for the list of commands.",
    ])
    // What is not a secret's name is not repeated as a command to type.
    const odd = await atTerminal(m, 100, "secret", "set", "a\x1b[2Jb", "value")
    expect(odd.text).toContain(
      "Run zekno secret set <NAME> and type it when asked."
    )
    expect(odd.text).not.toContain("a\x1b")
  })

  test("a server SSH cannot reach: named, and the command to check it with", async () => {
    const m = await ready()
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
    // A stand-in for ssh that fails as SSH does when it cannot connect: its own status, 255.
    const dir = tempDir("ssh")
    const fakeSsh = join(dir, "ssh")
    writeFileSync(
      fakeSsh,
      "#!/bin/sh\necho 'ssh: connect to host 203.0.113.7 port 22: Connection refused' >&2\nexit 255\n"
    )
    chmodSync(fakeSsh, 0o755)
    const spawn = Bun.spawn
    const spy = spyOn(Bun, "spawn").mockImplementation(((
      argv: string[],
      options: never
    ) =>
      spawn(
        argv[0] === "ssh" ? [fakeSsh, ...argv.slice(1)] : argv,
        options
      )) as never)
    try {
      const terminal = await atTerminal(m, 100, "deploy", ...where)
      expect(terminal.code).toBe(1)
      const lines = linesOf(terminal.text).filter(Boolean)
      expect(lines.slice(-2)).toEqual([
        "✖ dev could not be reached over SSH.",
        "  Check with: ssh deploy@203.0.113.7 true",
      ])
      // What SSH said is the server's line, marked; no panel was drawn for a deploy that never reached the runner.
      expect(lines).toContain(
        "remote: ssh: connect to host 203.0.113.7 port 22: Connection refused"
      )
      expect(terminal.text).not.toContain("Deploy 1")
      const plain = piped(m)
      expect(await m.zekno("status", "--server", "dev")).toBe(1)
      expect(plain.err().at(-1)).toBe(
        sshUnreachable("dev", "deploy@203.0.113.7")
      )
      expect(plain.err().at(-1)).toBe(
        "dev could not be reached over SSH. Check with: `ssh deploy@203.0.113.7 true`"
      )
    } finally {
      spy.mockRestore()
    }
  })
})
