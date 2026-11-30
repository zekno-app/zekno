/**
 * The words of step 1b, build secrets (specs/016-build-from-source,
 * design/lines.md parts B, C, F, G and H; boards `BuildSecrets` and
 * `BuildNewLinesLater`; tasks T203, T204): each sentence written with
 * lines.md's example values (`shop`, `web`, `prod-1`, `NPM_TOKEN`, deploy 4,
 * Docker 29.12.0, runner 0.1.2-dev.1) and pinned word for word against its
 * row, read from lines.md itself (test/support/build-rows.ts); what
 * `lineText` says for each line and the exit status it ends a run with; and
 * each stop at a stand-in terminal 100 columns wide and with no terminal,
 * as the board draws them. F3 is written though step 1b, in protocol 6,
 * never says it (ops/deploy-format.ts).
 */
import { describe, expect, test } from "bun:test"

import { explain, explainDeploy } from "../../src/cli/errors"
import { H20, H3 } from "../../src/dockerfile/words"
import { C31, G22, H14 } from "../../src/settings/build-words"
import {
  exitStatusOf,
  lineText,
  type BuildLine,
  type LineOf,
} from "../../src/shared/build-lines"
import { G45, G46 } from "../../src/shared/build-status-words"
import {
  B18,
  B19,
  F3,
  F4b,
  H10,
  H11,
  H12,
  H13,
  H4,
  H4a,
  H5,
  H7,
  H9,
  R12b,
  readsRows,
  secretBlock,
} from "../../src/shared/build-words"
import { plainUi } from "../../src/ui/plain/plain"
import { drawnRow, pins, pinsRefusal, spanWith } from "../support/build-rows"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"
import { shows, terminal } from "../support/terminal"

const SECRET = { secret: "NPM_TOKEN" } as const
const H12_LINE: LineOf<"H12"> = {
  id: "H12",
  service: "web",
  ...SECRET,
  app: "shop",
  server: "prod-1",
}
const H13_LINE: LineOf<"H13"> = {
  id: "H13",
  service: "web",
  ...SECRET,
  app: "shop",
}
const C31_LINE: LineOf<"C31"> = {
  id: "C31",
  file: "zekno.app.json",
  service: "web",
}
const G45_LINE: LineOf<"G45"> = {
  id: "G45",
  ...SECRET,
  deploy: 4,
  app: "shop",
  server: "prod-1",
}
const G46_LINE: LineOf<"G46"> = { ...G45_LINE, id: "G46" }
const F3_LINE: LineOf<"F3"> = {
  id: "F3",
  server: "prod-1",
  version: "0.1.2-dev.1",
}
const H20_LINE: LineOf<"H20"> = {
  id: "H20",
  service: "web",
  secrets: ["NPM_TOKEN"],
  line: 1,
  server: "prod-1",
}
const F4B_LINE: LineOf<"F4b"> = {
  id: "F4b",
  server: "prod-1",
  part: "engine",
  version: "29.12.0",
  service: "web",
  secrets: ["NPM_TOKEN"],
}
const H9_LINE: LineOf<"H9"> = { id: "H9", service: "web", ...SECRET }
const H10_LINE: LineOf<"H10"> = { id: "H10", name: "GIT_AUTH_TOKEN" }
const H11_LINE: LineOf<"H11"> = { id: "H11", name: "GIT_AUTH_TOKEN" }
const H14_LINE: LineOf<"H14"> = { id: "H14", service: "web" }

describe("the summary's rows, warnings and notes (H2, H3, H7, B19)", () => {
  test("H2: the reads row, the plain variable then the build secret, each with its reason", () => {
    const rows = readsRows({
      id: "H2",
      reads: [{ service: "web", names: ["API_URL"], secrets: ["NPM_TOKEN"] }],
    })
    expect(rows.map((row) => row.label)).toEqual(["reads", ""])
    pins("H2", drawnRow(rows[0]!))
    pins("H2", `${rows[1]!.value} ${rows[1]!.reason}`)
    pins("B10", `${rows[1]!.value} ${rows[1]!.reason}`)
    // A build that reads only a secret: its one row, labelled.
    expect(
      readsRows({
        id: "H2",
        reads: [{ service: "web", names: [], secrets: ["NPM_TOKEN"] }],
      })
    ).toEqual([
      { label: "reads", value: "NPM_TOKEN", reason: "(a build secret)" },
    ])
  })

  test("H2 with two builds: B10's row a build, then a row a build secret starting with its service (a form lines.md does not draw)", () => {
    const rows = readsRows({
      id: "H2",
      reads: [
        { service: "web", names: ["API_URL"], secrets: ["NPM_TOKEN"] },
        { service: "worker", names: [], secrets: ["SENTRY_AUTH"] },
      ],
    })
    pins("B10", rows[0]!.value)
    expect(rows).toEqual([
      { label: "reads", value: "web: API_URL" },
      { label: "", value: "web: NPM_TOKEN", reason: "(a build secret)" },
      { label: "", value: "worker: SENTRY_AUTH", reason: "(a build secret)" },
    ])
  })

  test("H3: B14 in its form for a build that reads a secret, with B14's dim line under it", () => {
    const h3 = H3({
      id: "H3",
      service: "web",
      image: "node:22-slim",
      secrets: ["NPM_TOKEN"],
    })
    pins("H3", `! ${h3.text}`)
    pins("B14", h3.dim)
    expect(
      lineText({
        id: "H3",
        service: "web",
        image: "node:22-slim",
        secrets: ["NPM_TOKEN"],
      })
    ).toBe(`${h3.text} ${h3.dim}`)
  })

  test("H7 and B19, a note and a warning; B19 is B18's sentence, then how a build reads a secret", () => {
    pins("H7", H7({ id: "H7", service: "web", ...SECRET }))
    const b19 = { service: "web", name: "SESSION_KEY", app: "shop" }
    const b18 = B18({ id: "B18", ...b19 })
    const said = B19({ id: "B19", ...b19, secrets: [] })
    pins("B18", `! ${b18}`)
    expect(said.startsWith(`${b18} `)).toBe(true)
    pins("B19", said.slice(b18.length + 1))
    for (const id of ["H2", "H3", "H7", "B19"] as const)
      expect(exitStatusOf(id)).toBeUndefined()
  })
})

describe("the question (H4, H4a, H5)", () => {
  test("H4 bold first, then what it means, then (y/N); H4a for each image; H5", () => {
    const line: LineOf<"H4"> = {
      id: "H4",
      service: "web",
      ...SECRET,
      images: ["node:22-slim"],
    }
    pins("H4", `? ${H4(line)} (y/N)`)
    pins("H4a", H4a({ id: "H4a", ...SECRET, image: "node:22-slim" }))
    pins("H5", H5)
    expect(lineText(line)).toBe(H4(line))
    expect(secretBlock(line)).toEqual({
      question: H4(line),
      under: [
        { text: H4a({ id: "H4a", ...SECRET, image: "node:22-slim" }) },
        { text: H5, dim: true },
      ],
    })
    // A build whose base images are all pinned: H5 alone under it.
    expect(secretBlock({ ...line, images: [] }).under).toEqual([
      { text: H5, dim: true },
    ])
    expect(exitStatusOf("H4")).toBeUndefined()
  })
})

/** Each stop and refusal of step 1b, the words said, by its line. */
const STOPS: [BuildLine, string][] = [
  [H9_LINE, H9(H9_LINE)],
  [H10_LINE, H10(H10_LINE)],
  [H11_LINE, H11(H11_LINE)],
  [H12_LINE, H12(H12_LINE)],
  [H13_LINE, H13(H13_LINE)],
  [H20_LINE, H20(H20_LINE)],
  [F3_LINE, F3(F3_LINE)],
  [F4B_LINE, F4b(F4B_LINE)!],
  [G45_LINE, G45(G45_LINE)],
  [G46_LINE, G46(G46_LINE)],
]

describe("stops, refusals at set, and the runner's word", () => {
  test("each refusal word for word, its first sentence on one line of 100 columns, said by lineText", () => {
    for (const [line, said] of STOPS) {
      pinsRefusal(line.id, said)
      fitsOneLine(said)
      keepsTheHabits(said)
      expect(lineText(line)).toBe(said)
    }
    pins("H14", H14(H14_LINE))
    pins("C31", C31(C31_LINE))
    pins("R12b", R12b)
    for (const said of [H14(H14_LINE), C31(C31_LINE), R12b]) {
      fitsOneLine(said)
      keepsTheHabits(said)
    }
    expect(lineText(H14_LINE)).toBe(H14(H14_LINE))
    expect(lineText(C31_LINE)).toBe(C31(C31_LINE))
    expect(lineText({ id: "R12b" })).toBe(R12b)
  })

  test("exit status 1 for a stop, 2 for a refusal at set (CL11)", () => {
    for (const id of ["H9", "H10", "H12", "H13", "H20", "F3", "F4b"] as const)
      expect(exitStatusOf(id)).toBe(1)
    for (const id of ["G45", "G46", "C31", "R12b"] as const)
      expect(exitStatusOf(id)).toBe(1)
    expect(exitStatusOf("H11")).toBe(2)
    expect(exitStatusOf("H14")).toBe(2)
  })

  test("R12b is what the runner's docker_unchecked says, to a deploy of either format (CO10)", () => {
    expect(explain("docker_unchecked")).toBe(R12b)
    expect(explainDeploy("docker_unchecked", 2)).toBe(R12b)
    expect(R12b).not.toContain("`")
    expect(R12b).toMatch(/ Nothing of this deploy ran\. /)
  })

  test("F4b for the build plugin: named as F4a names it, its first sentence would pass 100 columns, so it has its own (approved on 2026-11-30)", () => {
    const plugin: LineOf<"F4b"> = {
      ...F4B_LINE,
      part: "buildx",
      version: "0.40.0",
    }
    const naming = "runs Docker's build plugin"
    expect(spanWith("F4a", naming)).toContain(`prod-1 ${naming} 0.30.1`)
    const drawn = `prod-1 ${naming} 0.40.0, newer than this runner was checked with for build secrets.`
    expect(drawn.length + 2).toBeGreaterThan(100)
    expect(F4b(plugin)).toStartWith(
      "prod-1's build plugin 0.40.0 is newer than this runner was checked with for build secrets. "
    )
    expect(lineText(plugin)).toBe(F4b(plugin))
  })

  test("several build secrets are listed as a sentence lists names in F4b and H3; H20 says build secrets, which fits one line", () => {
    const secrets = ["NPM_TOKEN", "SENTRY_AUTH"]
    expect(F4b({ ...F4B_LINE, secrets })).toContain(
      "or take NPM_TOKEN and SENTRY_AUTH off web's build secrets."
    )
    expect(H20({ ...H20_LINE, secrets })).toStartWith(
      "The build of web reads build secrets, and its Dockerfile"
    )
    expect(
      H3({ id: "H3", service: "web", image: "node:22-slim", secrets }).text
    ).toContain("can read NPM_TOKEN and SENTRY_AUTH during the build.")
  })
})

describe("G22's note for a build with secrets (T204)", () => {
  test("its row's words, and its id where no zekno.json names the server", () => {
    const line: LineOf<"G22"> = {
      id: "G22",
      service: "web",
      server: "prod-1",
      made: "secrets",
    }
    pins("G22", G22(line)!)
    expect(lineText(line)).toBe(G22(line)!)
    // No zekno.json names the server: `the server` (approved on 2026-11-30; test/settings/build-compose-forms.test.ts).
    expect(G22({ ...line, server: "" })).toBe(
      "web's image name is made at deploy, from the versions of its build secrets on the server."
    )
  })
})

/** The stops in the board's order, its first frames: at deploy, at set, a rollback, F3, H20, F4b and R12b. */
const BOARD_STOPS = [
  H10(H10_LINE),
  H12(H12_LINE),
  H13(H13_LINE),
  C31(C31_LINE),
  H11(H11_LINE),
  H14(H14_LINE),
  G45(G45_LINE),
  G46(G46_LINE),
  F3(F3_LINE),
  H20(H20_LINE),
  F4b(F4B_LINE)!,
  R12b,
]

describe("as board `BuildSecrets` draws them", () => {
  test("at a terminal 100 columns wide: the first sentence alone after ✖, the rest under it, no backticks", async () => {
    const t = terminal(100, 60)
    for (const said of BOARD_STOPS) t.ui.error(said)
    await shows(t, "  newer one is out.")
    expect(t.lines()).toEqual([
      "✖ GIT_AUTH_TOKEN cannot be given to a build: the builder would send it to the hosts it fetches from.",
      "  Set it under another name. Nothing was signed.",
      "✖ The build of web reads NPM_TOKEN, and shop has no secret of that name on prod-1.",
      "  Set it with zekno secret set NPM_TOKEN, or take it off web's build secrets. Nothing was signed.",
      "✖ The build of web reads NPM_TOKEN, which was removed from shop.",
      "  Set it again with zekno secret set NPM_TOKEN, or take it off web's build secrets. Nothing was",
      "  signed.",
      "✖ zekno.app.json could not be read as settings.",
      "  web, build.secrets: at most 32 names.",
      "✖ GIT_AUTH_TOKEN cannot be given to a build: the builder would send it to the hosts it fetches from.",
      "  Set it under another name.",
      "✖ That change cannot be written.",
      "  web, build.secrets: at most 32 names.",
      "✖ NPM_TOKEN was set again after deploy 4 of shop was built, so prod-1 cannot reuse that build.",
      "  To go back to it, deploy that code again from a checkout. Nothing was signed.",
      "✖ NPM_TOKEN was removed after deploy 4 of shop was built, so prod-1 cannot reuse that build.",
      "  To go back to it, deploy that code again from a checkout. Nothing was signed.",
      "✖ The runner on prod-1 is version 0.1.2-dev.1, too old to give a build its secrets.",
      "  Run zekno server update prod-1, then run zekno deploy again. Nothing was signed.",
      "✖ The build of web reads NPM_TOKEN, and its Dockerfile has a # syntax= line (line 1).",
      "  A build that reads a secret uses only the Dockerfile version built into prod-1's Docker. Remove",
      "  that line, then deploy again. Nothing was signed.",
      "✖ prod-1 runs Docker 29.12.0, newer than this runner was checked with for build secrets.",
      "  A build that reads a secret waits for a runner checked with that version: run zekno server update",
      "  prod-1 once one is out, or take NPM_TOKEN off web's build secrets. Nothing was signed.",
      "✖ The server's Docker is newer than this runner was checked with for build secrets.",
      "  Nothing of this deploy ran. Run zekno doctor to see its version, and update the runner once a",
      "  newer one is out.",
    ])
    await t.ui.close()
  })

  test("with no terminal: one line each on standard error, its backticks kept; nothing on standard output", () => {
    const err: string[] = []
    const out: string[] = []
    const ui = plainUi(
      (line) => out.push(line),
      (line) => err.push(line)
    )
    for (const said of [H9(H9_LINE), ...BOARD_STOPS]) ui.error(said)
    expect(err).toEqual([H9(H9_LINE), ...BOARD_STOPS])
    expect(err[0]).toBe(
      "The build of web reads NPM_TOKEN, and no one said yes to that on this machine. Run `zekno deploy` once at a terminal to answer. Nothing was signed."
    )
    expect(err[2]).toBe(
      "The build of web reads NPM_TOKEN, and shop has no secret of that name on prod-1. Set it with `zekno secret set NPM_TOKEN`, or take it off web's build secrets. Nothing was signed."
    )
    expect(out).toEqual([])
  })
})
