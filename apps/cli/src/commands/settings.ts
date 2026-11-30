/**
 * The `zekno settings` commands (specs/010-app-settings, contracts/commands.md;
 * board `CmdSettings`): what they show and ask. What they do is in
 * ops/settings.ts; their words in settings/words.ts. None contacts a server,
 * deploys or signs anything.
 */
import { askFirstRailpack, firstRailpackHere } from "../asking/first-railpack"
import { railpackSay } from "../asking/railpack-say"
import {
  askFirstBuild,
  firstBuildHere,
  writeFirstBuild,
} from "../asking/first-build"
import type { Deps } from "../cli/context"
import { CliError, Left } from "../cli/errors"
import {
  composeForFolder,
  planForFolder,
  createFromAnswers,
  prepareInit,
  prepareSettingChange,
  settingsData,
  showSettings,
  writeSettingChange,
} from "../ops/settings"
import { sanitize } from "../server/sanitize"
import { G25 } from "../settings/build-words"
import { SETTINGS_FILE } from "../settings/file"
import { checkImage, checkServiceName } from "../settings/values"
import { lineText } from "../shared/build-lines"
import { I9Title } from "../shared/railpack-summary-words"
import {
  CS10,
  CS11,
  CS11_TO,
  CS9,
  IN1,
  IN1_RULE,
  IN2,
  IN2_RULE,
  IN3,
  IN5,
  IN6,
} from "../settings/words"
import { quiet, strong } from "../ui/types"

/**
 * `zekno settings [--json]`: the settings of the file `zekno deploy` here
 * would sign in sections, plain lines when piped, or with `--json` the
 * file's own data as one JSON object, and IN6 apart from it when
 * compose.yaml is beside it with nothing that decides.
 */
export async function settingsShow(
  deps: Deps,
  options: { json?: boolean }
): Promise<void> {
  if (options.json) {
    const { data, note } = settingsData(deps)
    deps.ui.json(data)
    if (note !== undefined) deps.ui.warn(note)
    return
  }
  deps.ui.settingsReport(await showSettings(deps))
}

/**
 * The change line, the question and the write of `set` and `unset`
 * (contracts/commands.md, "Order of checks", 7 and 8): the old and the new
 * value shown, then asked once (CS9) unless `--yes`; with no terminal and no
 * `--yes`, CS10. "No", Enter, Esc and Ctrl-C write nothing: `Nothing was
 * done.`, status 1. A change that writes nothing (CS8, CS16) is said, status
 * 0. Nothing is deployed and no server is contacted.
 */
async function change(
  deps: Deps,
  prepared: ReturnType<typeof prepareSettingChange>,
  yes: boolean
): Promise<number> {
  if ("nothing" in prepared) {
    deps.ui.info(prepared.nothing)
    return 0
  }
  const { change } = prepared
  deps.ui.settingChange({
    service: change.path.service,
    label: change.label,
    now: change.now,
    next: change.next,
  })
  const file = prepared.read.shown
  if (!yes && !(await deps.ui.confirm(CS9(file), CS10(file)))) throw new Left()
  writeSettingChange(prepared)
  // A file other than this folder's own is named: the one a link names, which the person may not expect (security review S7).
  deps.ui.success(
    file === SETTINGS_FILE ? CS11.text : CS11_TO(file),
    CS11.detail
  )
  // A deploy here asks which file to use, or takes -f: the file written is one of two. A warning, as everywhere IN6 is said.
  if (prepared.both) deps.ui.warn(IN6)
  return 0
}

/** `zekno settings set <service>.<setting> <value> [--yes]`: changes one setting of the file `zekno deploy` here would sign. */
export async function settingsSet(
  deps: Deps,
  path: string | undefined,
  value: string | undefined,
  options: { yes: boolean }
): Promise<number> {
  return change(
    deps,
    prepareSettingChange(deps, path, value, false),
    options.yes
  )
}

/** `zekno settings unset <service>.<setting> [--yes]`: removes one setting of the file `zekno deploy` here would sign. */
export async function settingsUnset(
  deps: Deps,
  path: string | undefined,
  options: { yes: boolean }
): Promise<number> {
  return change(
    deps,
    prepareSettingChange(deps, path, undefined, true),
    options.yes
  )
}

/** IN2, the service's name, `web` filled in, held to its rule where it is typed. */
const askService = (deps: Deps): Promise<string> =>
  deps.ui.ask({
    question: IN2,
    fill: "web",
    check: (answer) =>
      checkServiceName(answer) === undefined ? undefined : IN2_RULE,
    missing: new CliError(IN5),
  })

/**
 * `zekno settings init` (contracts/commands.md, `init`; research R8): IN4
 * before any question when `zekno.app.json` is here; with no terminal, IN5.
 * Then the image (IN1) and the service's name (IN2, `web` filled in), each
 * held to its rule where it is typed; the file is created whole, never over
 * another (IN3), in this folder, with SH3 as a warning when the zekno.json in
 * use here names another file, else IN6, a warning, when compose.yaml is here too. Esc
 * or Ctrl-C at a question: `Nothing was done.`, status 1, nothing written.
 *
 * In a folder with a Dockerfile and no Compose file (specs/016-build-from-source,
 * contracts/cli.md CL6; A18, G25), the first deploy's question comes first,
 * with `Run an image instead` last, which goes on to IN1; a build is asked
 * today's service name, and its files are written with IN3, or G25 when a
 * `.dockerignore` is written too.
 */
export async function settingsInit(deps: Deps): Promise<number> {
  const { compose, linked } = prepareInit(deps)
  if (!deps.ui.asks) throw new CliError(IN5)
  // Step 2 (I29): in a folder with no Dockerfile, CL10's first questions; a no to I1 or I2 goes on to IN1.
  const building = firstBuildHere(deps.cwd)
    ? await askFirstBuild(deps.ui, deps, "init")
    : firstRailpackHere(deps.cwd, false)
      ? await askFirstRailpack(deps.ui, deps, "init")
      : undefined
  if (building?.kind === "build") {
    writeFirstBuild(deps.cwd, building, await askService(deps))
    if (building.proposal === undefined) deps.ui.success(IN3.text, IN3.detail)
    else {
      const written = G25({ id: "G25", ignore: true })
      deps.ui.success(written.text, written.detail)
    }
  } else {
    const image = await deps.ui.ask({
      question: IN1,
      check: (answer) =>
        checkImage(answer) === undefined ? undefined : IN1_RULE,
      missing: new CliError(IN5),
    })
    createFromAnswers(deps, image, await askService(deps))
    deps.ui.success(IN3.text, IN3.detail)
  }
  if (linked !== undefined) deps.ui.warn(linked)
  else if (compose) deps.ui.warn(IN6)
  return 0
}

/**
 * `zekno settings compose`: the Compose text the settings turn into, the
 * text a deploy of this folder signs (FR-027). Piped, each line exactly as it
 * is, so standard output is the text, byte for byte, with its last line
 * feed; at a terminal the same lines, dim (board `CmdSettings`), cleaned as
 * every line drawn from the file is. IN6, when compose.yaml is beside the
 * file with nothing that decides, goes after the text, on standard error
 * when piped. A built service's G22 goes after the text too
 * (specs/016-build-from-source, CL1; tasks T153): at a terminal a note, dim
 * and set in by two after an empty line (board `BuildNewLines`); piped, on
 * standard error. In a folder with no zekno.json its own form follows the
 * service's other note (approved on 2026-11-30).
 */
export async function settingsCompose(deps: Deps): Promise<void> {
  const { text, note, lines: said } = await composeForFolder(deps)
  const lines = text.split("\n")
  // The text ends with a line feed: the last part is empty, and is not a line.
  lines.pop()
  for (const line of lines) deps.ui.line(line, [quiet(sanitize(line))])
  if (said.length > 0 && deps.ui.asks) deps.ui.gap()
  for (const line of said)
    if (deps.ui.asks) deps.ui.note(lineText(line))
    else deps.ui.warn(lineText(line))
  // At a terminal an empty line sets it apart from the text, as after the settings; piped it is on standard error alone.
  if (note !== undefined) {
    deps.ui.gap()
    deps.ui.warn(note)
  }
}

/**
 * `zekno settings plan` (specs/016-build-from-source, step 2; contracts/cli.md
 * CL10; G23; T241): Railpack's plan of each Railpack build, one line each, the
 * bytes a deploy from here signs, on standard output; at a terminal the same
 * line, dim, cleaned as every line drawn from the folder is. Railpack's steps
 * are said as a deploy says them (I5 to I7, I34), on standard error with no
 * terminal. A folder with no Railpack build: G24, exit status 1. With two or
 * more builds (G23's form of 2026-12-01), each plan follows I9's title for
 * its services: at a terminal bold, with an empty line between plans; with
 * no terminal one line on standard error before its plan, so standard
 * output holds the plans only.
 */
export async function settingsPlan(deps: Deps): Promise<void> {
  const plans = await planForFolder(deps, railpackSay(deps.ui))
  const titled = plans.length > 1
  plans.forEach(({ services, bytes }, at) => {
    const text = new TextDecoder().decode(bytes)
    if (titled) {
      const title = I9Title({ services: [...services] })
      if (!deps.ui.asks) deps.ui.warn(title)
      else {
        if (at > 0) deps.ui.gap()
        deps.ui.line(undefined, [strong(title)])
      }
    }
    deps.ui.line(text, [quiet(sanitize(text))])
  })
}
