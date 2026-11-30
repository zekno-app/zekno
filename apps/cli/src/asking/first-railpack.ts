/**
 * The first questions in a folder with no Dockerfile (specs/016-build-from-source,
 * step 2; contracts/cli.md CL10, "The first questions"; FR-060b; design/lines.md
 * I1 to I8, I29; picks 1 and 9; tasks T240). At a terminal, in a folder with
 * no Dockerfile, no `zekno.app.json` and no `compose.yaml`, before the
 * opening line and with no keychain, as CL6's first question is asked in a
 * folder with one (asking/first-build.ts):
 *
 * 1. I1, naming what zekno would fetch (Railpack and mise, or the one
 *    missing, with their size together), or I2 when both are kept and
 *    checked; I3 under it; before anything is fetched or run. No, Esc or
 *    Ctrl-C: I4, `Nothing was done.`, nothing fetched or run; at `zekno
 *    settings init` a no goes on to today's `? Image ›` (I29).
 * 2. I5 to I7: Railpack and mise fetched when missing, then Railpack run on
 *    the files a deploy would send (railpack/prepare.ts), every stop of
 *    CL10 said as a deploy says it, at a first deploy in its form for one.
 * 3. I8: A2 to A12 with Railpack's words: the block of what is sent, the
 *    settings file it would write (builder `Railpack`, the default port
 *    3000, choice I-b (B)), A4, the proposed `.dockerignore`; then the
 *    question in A7's two endings, `Build, port 3000` first, A11 for another
 *    port. At `zekno settings init` (I29's form of 2026-12-01, as G25 is for
 *    a folder with a Dockerfile): A5 alone when a `.dockerignore` is
 *    proposed, then I8's question in A7's two endings, its last row `Run an
 *    image instead`; Railpack's stops there take their forms for a first
 *    deploy, since no service is named yet.
 *
 * A system the pin has no Railpack for is I23 before anything is asked. A
 * folder that is, or holds, the home folder or zekno's own is C21b. With no
 * terminal, or `--json`, none of this is reached (I31). Each line says its
 * row's words (T243).
 *
 * The folder is the person's, maybe a cloned repository's: it is walked as
 * a deploy walks it, and only Railpack, at the pinned version, runs on a
 * copy of the files it would send.
 */
import { homedir } from "node:os"
import { join } from "node:path"

import type { OpDeps } from "../cli/context"
import { Left } from "../cli/errors"
import { railpackOf, railpackSystem } from "../ops/deploy-railpack"
import { readIgnoreFile } from "../pack/ignore"
import { checkLimits, limitsOf } from "../pack/limits"
import { ownFiles } from "../pack/own-files"
import { proposalRules, proposeIgnore } from "../pack/propose"
import { walkFolder } from "../pack/walk"
import { openRunFolder } from "../profile/run-folder"
import { DEFAULT_COMPOSE } from "../project/file"
import { keptState } from "../railpack/kept"
import { planBuild } from "../railpack/prepare"
import { rootRefusal } from "../settings/build-reach"
import { A10, A3, A4, A8, A18_IMAGE } from "../settings/build-words"
import { I8_DEFAULT_PORT } from "../shared/build-words-step2"
import { SETTINGS_FILE } from "../settings/file"
import { settingWords } from "../settings/setting-words"
import { present } from "../settings/source"
import { checkTypedPort } from "../settings/values"
import { BuildStop, lineText, type LineOf } from "../shared/build-lines"
import type { ListRow, Ui } from "../ui/types"
import type { FirstBuild } from "./first-build"
import { ignoreBlock, sendsBlock } from "./first-build-blocks"
import { railpackSay } from "./railpack-say"

/** The service the first deploy writes, as CL6's does (asking/first-build.ts). */
const SERVICE = "web"

/** The default port of a Railpack build's first question (choice I-b (B); CL10). */
export const RAILPACK_PORT = 3000

/**
 * Whether `folder` is one the first Railpack question is asked in: neither
 * `zekno.app.json` nor `compose.yaml` there, and `hasDockerfile` false (CL6's
 * own question asks a folder with one). The caller checks the rest: a
 * terminal, no `-f`, no link.
 */
export const firstRailpackHere = (
  folder: string,
  hasDockerfile: boolean
): boolean =>
  !hasDockerfile &&
  !present(folder, SETTINGS_FILE) &&
  !present(folder, DEFAULT_COMPOSE)

/** I1 or I2: what the first question names, from the kept copies (G40's states), before anything is fetched. */
function firstQuestion(
  deps: Pick<OpDeps, "home" | "railpack">
): LineOf<"I1" | "I2"> {
  const { pin } = railpackOf(deps)
  const system = railpackSystem(pin)
  const kept = keptState(deps.home, pin, system)
  const sizes = {
    railpack: pin.files[system].size,
    mise: pin.downloads.mise.files[system].size,
  }
  const programs = (["railpack", "mise"] as const).filter(
    (program) => kept[program] !== "verified"
  )
  if (programs.length === 0) return { id: "I2" }
  return {
    id: "I1",
    programs: [...programs],
    bytes: programs.reduce((total, program) => total + sizes[program], 0),
  }
}

type Answer = number | null | "another" | "no" | "image"

/** I8's rows: `Build, port 3000` first, A8's other rows, then `Don't build`, or at init `Run an image instead`. */
function answerRows(mode: "deploy" | "init"): ListRow<Answer>[] {
  const words = A8(RAILPACK_PORT)
  const leaves = (port: number | null) => A10({ id: "A10", port }).label
  return [
    {
      value: RAILPACK_PORT,
      label: words.port.label,
      // I8's first answer has its own detail: the port is a default (choice I-b (B)).
      detail: I8_DEFAULT_PORT,
      leaves: leaves(RAILPACK_PORT),
    },
    { value: "another", ...words.another, asksNext: true },
    { value: null, ...words.none, leaves: leaves(null) },
    mode === "init"
      ? { value: "image", ...A18_IMAGE, asksNext: true }
      : { value: "no", ...words.no, asksNext: true },
  ]
}

/**
 * The first questions in `deps.cwd` (CL10): I1 or I2 with I3; I5 to I7 as
 * Railpack is fetched and run; I8 and A11 for a port. Nothing is written
 * here. A no to I1 or I2 at `zekno settings init` is `{ kind: "image" }`.
 */
export async function askFirstRailpack(
  ui: Ui,
  deps: Pick<OpDeps, "cwd" | "home" | "fetch" | "railpack">,
  mode: "deploy" | "init"
): Promise<FirstBuild> {
  const { cwd, home } = deps
  // A folder that is, or holds, the home folder or zekno's own is never walked (C21b).
  const refused = rootRefusal(cwd, homedir(), home)
  if (refused !== undefined)
    throw new BuildStop({ ...refused, service: SERVICE })
  const question = firstQuestion(deps)
  const yes = await ui.confirm(lineText(question), lineText(question), {
    leave: true,
    under: [{ text: lineText({ id: "I3" }), dim: true }],
  })
  if (!yes) {
    if (mode === "init") return { kind: "image" }
    throw new Left()
  }

  // Pass 1 as a deploy of a Railpack build walks the folder: the root's ignore file, or the one proposed, at a
  // deploy and (I29, 2026-12-01) at `zekno settings init` alike.
  const proposal = proposeIgnore(cwd, "railpack")
  const walk = walkFolder(cwd, {
    dockerfile: null,
    ignore:
      proposal === undefined
        ? readIgnoreFile(cwd, { builder: "railpack" })
        : proposalRules(proposal),
    include: [],
    agreed: () => false,
    zeknoHome: home,
    own: ownFiles(join(cwd, SETTINGS_FILE), cwd),
  })
  checkLimits(walk, limitsOf(walk))
  const { pin, folder } = railpackOf(deps)
  const run = openRunFolder(home)
  try {
    await planBuild(deps, {
      pin,
      system: railpackSystem(pin),
      run: run.path,
      entries: walk.entries,
      variables: [],
      service: null,
      say: railpackSay(ui),
      ...(folder === undefined ? {} : { folder }),
    })
  } finally {
    run.remove()
  }

  const settings = A3(SERVICE, null, RAILPACK_PORT)
  const proposed = proposal === undefined ? [] : [ignoreBlock(proposal)]
  // I8: A2 to A6 with Railpack's words at a first deploy; at `zekno settings init` only the proposed `.dockerignore` (I29).
  if (mode === "deploy")
    ui.buildSummary({
      lead: [],
      blocks: [
        sendsBlock(walk),
        {
          title: settings.title,
          rows: [],
          service: { name: settings.service, rows: settings.rows },
          notes: [A4({ id: "A4", service: SERVICE, port: RAILPACK_PORT })],
        },
        ...proposed,
      ],
      warnings: [],
      notes: [],
      plain: [],
    })
  else if (proposed.length > 0)
    ui.buildSummary({
      lead: [],
      blocks: proposed,
      warnings: [],
      notes: [],
      plain: [],
    })
  const answer = await ui.choose({
    question: lineText({ id: "I8", ignore: proposal !== undefined }),
    rows: answerRows(mode),
    collapsed: A10({ id: "A10", port: null }).collapsed,
    missing: new Left(),
  })
  if (answer === "no") throw new Left()
  if (answer === "image") return { kind: "image" }
  const port =
    answer === "another"
      ? Number(
          await ui.ask({
            question: settingWords("port").question,
            check: checkTypedPort,
            missing: new Left(),
            leaves: (typed) => A10({ id: "A10", port: Number(typed) }),
          })
        )
      : answer
  return { kind: "build", dockerfile: null, port, proposal }
}
