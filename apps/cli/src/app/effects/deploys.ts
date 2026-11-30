/**
 * Deploys and rollbacks from the app: where the service definition comes
 * from, the questions asked before anything is signed, and the deploy
 * itself, with its stages and Docker's lines as events.
 */
import type { TeamTrust } from "@workspace/core"

import { openTeam } from "../../cli/context"
import {
  prepareDeploy,
  prepareRollback,
  type DeployPlan,
} from "../../ops/deploy"
import { writeLink } from "../../ops/link"
import { profileStore, type Server } from "../../profile/profile"
import { expectedValues } from "../../project/compose-file"
import { DEFAULT_COMPOSE, findProject } from "../../project/file"
import { notSignedHere, standingOf, type Standing } from "../../project/signed"
import { shownPath } from "../../project/shown"
import { sanitize } from "../../server/sanitize"
import { SETTINGS_FILE } from "../../settings/file"
import type { SourceRead } from "../../ops/deploy-build"
import { chooseSource, present } from "../../settings/source"
import type { DeploySource } from "../../settings/types"
import { DP5, DP6 } from "../../settings/words"
import { appNames, secretNamesOf } from "../../shared/views"
import { J10, J10_RAILPACK } from "../build-words"
import type { Effect } from "../state/events"
import type { Context } from "./context"
import {
  agreeTo,
  type BuildQuestion,
  buildFolderHere,
  railpackNotices,
  nextBuildQuestion,
  readForApp,
  stoppedBeforeSigning,
  summaryOf,
} from "./deploy-build"
import { sendAsEvents } from "./deploy-events"
import { linkedElsewhere, notConnected, NOT_IN_USE } from "./links"

/** The Compose file a deploy from the app uses when no zekno.json names another and no zekno.app.json is beside it, in the folder the app was started from. */
export const COMPOSE_FILE = DEFAULT_COMPOSE

/**
 * The file a deploy from the app signs, read when `d` was pressed: its
 * Compose text and path (a settings file's Compose text is made from it
 * here), how the missing-values list and "remember this folder?" name it,
 * the app it deploys, and whether it comes from an accepted zekno.json (then
 * "remember this folder?" is never asked). `elsewhere`: that zekno.json
 * names another app or server than the one it would deploy to, so it is
 * asked first.
 */
type Source = {
  read: SourceRead
  named: string
  app: string
  linked: boolean
  elsewhere?: { server: string; app: string }
}

/** Deploys and rollbacks, one at a time, and the deploy that waits on a question. */
export function createDeploys(context: Context) {
  const { deps, dispatch, ops, trustKnown, notice } = context

  /**
   * One deploy at a time. The reducer already ignores `d` and `r` while a
   * deploy runs; this also covers the moment before it has started, so two
   * deploys are never signed side by side from the same history.
   */
  let deploying = false

  /**
   * The deploy from the app that waits on a question: "remember this
   * folder?" (`link`), the values the Compose file expects (`values`), or
   * whether to deploy a linked folder to the app selected instead of its own
   * (`elsewhere`). Its answer comes back as `deploy-continue` for the same
   * server and app. Only names and the Compose file's text are kept while the
   * question is open, never the team or its key: the text that was read when
   * `d` was pressed is the text whose names were listed and the text that is
   * signed, and the file is not read again.
   */
  let waiting:
    | {
        server: string
        app: string
        on: "link" | "values" | "elsewhere" | "build"
        source: Source
        /** With `build`: the first-time question of a deploy that builds that was asked (deploy-build.ts). */
        question?: BuildQuestion
      }
    | undefined
  /** "n" to "remember this folder?": it is not asked again while the app is open. */
  let linkSkipped = false

  /**
   * The servers of the profile: as last verified in this run, or, before
   * that, as the profile stands. Only used to tell a first deploy from a
   * later one and whether a zekno.json names a connected server: the deploy
   * itself verifies everything before it signs.
   */
  function serversOnRecord(): readonly Server[] {
    if (context.known) return context.known.servers
    try {
      return profileStore(deps.home).load().servers
    } catch {
      return []
    }
  }

  /** The apps this machine has a deploy on record for, on the server of that name. */
  function appsDeployedTo(server: string): string[] {
    const entry = serversOnRecord().find((item) => item.name === server)
    return entry ? appNames(deps.home, entry) : []
  }

  /**
   * Reads, once, the file the rule of settings/source.ts chose: a Compose
   * file as before (compose-read.ts), or `zekno.app.json` read strictly and
   * turned into the Compose text that is signed, the very text `zekno
   * settings compose` prints for it. A link names one file, so `both` never
   * comes from one; were it to, DP5 is said and nothing is read, as for a
   * folder that is not linked: neither file is ever picked silently.
   */
  function readChosen(chosen: DeploySource): SourceRead | undefined {
    if (chosen.kind === "both") {
      notice("error", DP5)
      return undefined
    }
    // A settings file with a built service is kept whole, so its build is prepared as `zekno deploy` prepares it (deploy-build.ts).
    return readForApp(chosen, ops.cwd)
  }

  /**
   * Where a deploy from the app takes its service definition, read once, by
   * the rule `zekno deploy` follows (specs/010-app-settings,
   * contracts/deploy.md, "The app's `d`"): the file the zekno.json that
   * applies here names, which may be `zekno.app.json`; else the one of
   * compose.yaml and zekno.app.json in the folder the app was started in,
   * looked at without following a link. Either must stay inside its folder.
   * A fault in a settings file is its reader's sentence, thrown as a
   * `CliError`, and becomes the error line. Undefined, with a line saying
   * why, when `d` deploys nothing:
   *
   * - the zekno.json is not signed by the team: it is never used, and no
   *   other is offered in its place;
   * - it is signed by the team and was not used here: the answer when the
   *   app opened was not "yes", and it is not used until the app opens here
   *   again and asks;
   * - it names a server that is not connected: it supplies nothing;
   * - it names another server, and the selected server has no apps: there
   *   is no app to deploy it to;
   * - in a folder that is not linked: both files are here (DP5), there is
   *   neither, or no app is selected.
   *
   * A linked folder deploys to its own app on its own server at once, and on
   * its own server with no apps too. On its own server, an app the folder is
   * linked to that has never been deployed there cannot be selected, so `d`
   * deploys it whichever row is marked: a first deploy, no other app is
   * replaced. With any other app selected, its own server's or another's,
   * the source says so (`elsewhere`), and `plan` asks before anything is
   * signed (the question the maintainer approved on 2026-11-14).
   */
  function composeOf(
    server: string,
    selected: string | undefined,
    trust: TeamTrust | undefined
  ): Source | undefined {
    const link = findProject(ops.cwd)
    if (link) {
      // Judged again as it is now: the file may have changed since the app opened. Without a team list to judge it by, it is not the team's.
      const standing: Standing = trust
        ? standingOf(link, trust, deps.home)
        : { kind: "unsigned" }
      if (standing.kind === "unsigned") {
        notice("error", notSignedHere(link, ops.cwd))
        return undefined
      }
      if (standing.kind === "new") {
        notice("info", NOT_IN_USE)
        return undefined
      }
      const named = sanitize(link.compose)
      const own = link.server === server
      const first = own && !appsDeployedTo(server).includes(link.app)
      // The link names one file: `zekno.app.json` is read as settings, any other as a Compose file.
      const linked = () => readChosen(chooseSource(ops.cwd, { project: link }))
      if (own && (selected === undefined || selected === link.app || first)) {
        const read = linked()
        return read && { read, named, app: link.app, linked: true }
      }
      if (!serversOnRecord().some((entry) => entry.name === link.server)) {
        notice("error", notConnected(link))
        return undefined
      }
      if (selected === undefined) {
        notice("info", linkedElsewhere(link))
        return undefined
      }
      const read = linked()
      return (
        read && {
          read,
          named,
          app: selected,
          linked: true,
          elsewhere: { server: link.server, app: link.app },
        }
      )
    }
    const chosen = chooseSource(ops.cwd, {})
    if (chosen.kind === "both") {
      notice("error", DP5)
      return undefined
    }
    // specs/016-build-from-source, J10: a folder with a Dockerfile and no settings file is set up by `zekno deploy` (choice J-a (a));
    // step 2, one with no Dockerfile either, J10's form for it.
    const setUp = buildFolderHere(ops.cwd)
    if (setUp !== undefined) {
      notice("error", setUp.dockerfile ? J10 : J10_RAILPACK)
      return undefined
    }
    if (chosen.kind === "compose" && !present(ops.cwd, COMPOSE_FILE)) {
      notice(
        "error",
        `There is no ${COMPOSE_FILE} in ${shownPath(ops.cwd)}, and no zekno.json names another. Run zekno link -f <file> here to name one.`
      )
      return undefined
    }
    if (selected === undefined) {
      notice(
        "info",
        `Choose an app first. To deploy a new app, run zekno link --app <name> --server ${server} in its folder.`
      )
      return undefined
    }
    return {
      read: readForApp(chosen, ops.cwd),
      named: chosen.kind === "settings" ? SETTINGS_FILE : COMPOSE_FILE,
      app: selected,
      linked: false,
    }
  }

  /**
   * Checks a deploy or rollback on this machine, or says why it cannot go
   * ahead. A deploy of a folder that is not linked first asks whether to
   * remember it (board "Two questions the app asks"); one of a linked folder
   * to another app than its own first asks whether to deploy it there all
   * the same; then the values its Compose file expects that have no secret
   * are listed (board "Set a secret"). Each question ends this plan, before
   * the keychain is read (this folder's zekno.json is judged against the
   * team list verified when the app opened); its answer starts the next part
   * (`after`), with everything checked again.
   */
  async function plan(
    effect: Extract<Effect, { kind: "deploy" | "rollback" }>,
    after?: NonNullable<typeof waiting>
  ): Promise<(DeployPlan & { from: string }) | undefined> {
    if (effect.kind === "rollback") {
      const to = effect.to === undefined ? undefined : String(effect.to)
      const rollback = await prepareRollback(
        ops,
        { app: effect.app, server: effect.server, to },
        { warning: (text) => notice("warning", text) }
      )
      return { ...rollback, from: `what deploy ${rollback.from} ran` }
    }
    // After a question, the Compose file read when `d` was pressed: not read again. A team list already
    // verified is used without awaiting anything; otherwise it is verified now, only when a zekno.json applies.
    let source = after?.source
    if (!source) {
      const trust =
        trustKnown() ??
        (findProject(ops.cwd) === undefined
          ? undefined
          : (await openTeam(ops)).trust)
      source = composeOf(effect.server, effect.app, trust)
      // From the settings screen, only the file it showed: one read now with other bytes, or no settings file at all, is not
      // deployed unseen. The screen is told why and reads the file again, so it shows what is there now.
      if (
        source &&
        effect.kind === "deploy" &&
        effect.shown !== undefined &&
        source.read.settings?.sha256 !== effect.shown
      ) {
        dispatch({
          type: "setting-refused",
          server: effect.server,
          app: effect.app ?? source.app,
          notice: { tone: "error", text: DP6 },
        })
        return undefined
      }
    }
    if (!source) return undefined
    // On a server with no apps yet, `d` deploys the app the folder is linked to, when that server is the folder's.
    const app = source.app
    if (!source.linked && after === undefined && !linkSkipped) {
      waiting = { server: effect.server, app, on: "link", source }
      // The question names the file that will be deployed, and a "yes" links the folder to it.
      dispatch({
        type: "ask-remember-folder",
        server: effect.server,
        app,
        compose: source.named,
      })
      return undefined
    }
    // Only `y` deploys a linked folder to another app; zekno.json itself is left as it is.
    if (source.elsewhere && after === undefined) {
      waiting = { server: effect.server, app, on: "elsewhere", source }
      dispatch({
        type: "ask-deploy-elsewhere",
        server: effect.server,
        app,
        linked: source.elsewhere,
      })
      return undefined
    }
    // specs/016-build-from-source, lines.md part C: a build's stop before signing is drawn in the panel, with `✖ Checked`.
    const where = {
      server: effect.server,
      app,
      from: shownPath(source.read.path),
    }
    const planned = await prepareDeploy(ops, {
      app,
      server: effect.server,
      read: source.read,
      // Step 2: Railpack's steps on this machine, as notices (T243).
      railpack: railpackNotices(notice),
    }).catch((error: unknown) => {
      const stopped = stoppedBeforeSigning(where, error)
      if (stopped === undefined) throw error
      for (const event of stopped) dispatch(event)
    })
    if (planned === undefined) return undefined
    // specs/016-build-from-source, J12: B24, B26 and H4, one at a time, before anything is signed; each yes is kept, so the
    // deploy is prepared again with it and the next one is asked. Its sealed pieces go: the next plan seals again.
    const question = nextBuildQuestion(planned)
    if (question !== undefined) {
      planned.build?.run.remove()
      waiting = {
        server: planned.server.name,
        app,
        on: "build",
        source,
        question,
      }
      // Its body is the summary's blocks and warnings (J12); H4's is its own block (screens/deploy-questions.tsx).
      const { summary } = summaryOf(planned)
      dispatch({
        type: "ask-build-yes",
        server: planned.server.name,
        app,
        line: question.line,
        ...(summary === undefined ? {} : { summary }),
      })
      return undefined
    }
    if (after?.on !== "values") {
      // Names only: the secrets' values are never opened here.
      const set = new Set(secretNamesOf(planned.team, planned.server, app))
      const missing = expectedValues(planned.compose).filter(
        (name) => !set.has(name)
      )
      if (missing.length > 0) {
        planned.build?.run.remove()
        waiting = { server: planned.server.name, app, on: "values", source }
        dispatch({
          type: "missing-values",
          server: planned.server.name,
          app,
          names: missing,
          file: source.named,
        })
        return undefined
      }
    }
    return { ...planned, from: shownPath(source.read.path) }
  }

  /**
   * Goes on with the deploy that waited on a question, with its answer: for
   * "remember this folder?", zekno.json is written (never over an existing
   * one) or not; for the missing values, they were set or skipped; for a
   * linked folder and another app, it is deployed there. An answer nothing
   * waits for is ignored.
   */
  async function goOn(
    effect: Extract<Effect, { kind: "deploy-continue" }>
  ): Promise<void> {
    const asked = waiting
    if (!asked || asked.server !== effect.server || asked.app !== effect.app)
      return
    const about =
      effect.answer === "write-link" || effect.answer === "skip-link"
        ? "link"
        : effect.answer === "deploy-elsewhere"
          ? "elsewhere"
          : effect.answer === "build-yes"
            ? "build"
            : "values"
    if (asked.on !== about) return
    waiting = undefined
    // Only a yes typed here writes agreed.json, as at a terminal (CL5, "Kept answers").
    if (effect.answer === "build-yes" && asked.question !== undefined)
      agreeTo(deps.home, asked.question)
    if (effect.answer === "write-link") {
      // Written by a "yes" here: signed with this member's key, and recorded as used here (accepted.ts).
      // It names the file this deploy uses, compose.yaml or zekno.app.json, as the question said.
      await writeLink(deps.home, await openTeam(ops), ops.cwd, {
        app: effect.app,
        server: effect.server,
        compose: asked.source.named,
      })
      dispatch({
        type: "linked",
        linked: {
          server: effect.server,
          app: effect.app,
          compose: asked.source.named,
        },
      })
    }
    if (effect.answer === "skip-link") linkSkipped = true
    await deploy(
      { kind: "deploy", server: effect.server, app: effect.app },
      asked
    )
  }

  /** Signs and sends a deploy, with its stages and Docker's lines as events, and its result as a line wherever the person is. */
  async function deploy(
    effect: Extract<Effect, { kind: "deploy" | "rollback" }>,
    after?: NonNullable<typeof waiting>
  ): Promise<void> {
    if (deploying) return notice("info", "A deploy is already in progress.")
    deploying = true
    try {
      const planned = await plan(effect, after)
      if (!planned) return
      await sendAsEvents(context, planned)
    } finally {
      deploying = false
    }
  }

  return { deploy, goOn }
}
