/**
 * Signing a deploy and handing it to the runner, in the format chosen for
 * that runner (specs/014-deploy-v2, contracts/cli.md CL4 to CL11). Version 2
 * is made after the runner's number for the app, read on the deploy's own
 * connection, so a deploy that was overtaken can never run, and a refusal
 * uses no number. Version 1 is signed as before this feature, for a runner
 * that does not carry out version 2. `sendDeploy` (deploy.ts) opens the
 * session, chooses the format and reads `status` first.
 */
import {
  type Build,
  CoreError,
  createDeploy,
  createDeployV2,
  LIMITS,
  peekSecretStatement,
  RunnerRecordsSchema,
  RunnerReportSchema,
  SECRET_NAME,
  type Envelope,
  type RunnerReport,
  type RunnerStatus,
  type SessionEvent,
  type Signer,
} from "@workspace/core"

import { CliError, RunnerRefused } from "../cli/errors"
import { problemOf } from "../domains/outcome"
import type { Held, History } from "../profile/profile"
import type { Session } from "../server/session"
import type { DeployInfo } from "../shared/deploy"
import { C6 } from "../shared/deploy-words"
import type { DeployCallbacks, DeployPlan, DeployResult } from "./deploy"
import { deployAnswer, versionOneRefusal } from "./deploy-answer"
import type { SessionBuilds } from "./deploy-build-session"
import type { Domained } from "./deploy-domains"
import { type Link, linkOf } from "./deploy-drops"
import { answered, recordSent } from "./deploy-history"
import {
  type BuildCallbacks,
  buildRefusal,
  builtOf,
  shownBuilds,
  watchBuilds,
} from "./deploy-send-build"
import { listForDeploy, type Listing } from "./deploy-secrets"
import { carryDeploy } from "./deploy-upload"

/**
 * What a deploy of either format starts from, once the session is open and
 * the runner's `status` was read and checked: `accepted` is the runner's
 * number for the app (0 when it holds none), `history` this machine's history
 * of the app as read then.
 */
export type Going = {
  session: Session
  plan: DeployPlan
  status: RunnerStatus
  accepted: number
  history: History
  callbacks: DeployCallbacks
  /** What the checks before signing found of the deploy's domains (ops/deploy-domains.ts); the plan carries what is signed. */
  domained?: Pick<Domained, "newDomains" | "overDomains">
  /**
   * A deploy that builds (specs/016-build-from-source, contracts/cli.md CL7
   * steps 8 to 10; ops/deploy-build-session.ts): its builds and the Compose
   * text that runs their images, made once the listing is. Left out, a
   * deploy signs what it always signed.
   */
  building?: Pick<SessionBuilds, "sign">
  /**
   * A deploy that builds (CL7 step 12; deploy-drops.ts): opens the session
   * again once the connection dropped during the upload, checked as at the
   * start, stopped at once when `signal` is (Ctrl-C); and the link the
   * deploy then runs on, set by `deployVersionTwo`.
   */
  reopen?: (signal: AbortSignal) => Promise<Session>
  link?: Link
}

/**
 * How far a runner's last deploy number may be ahead of the highest one this
 * machine signed, on version 1. A runner far beyond that is not one this
 * machine has been deploying to, and its word is not a reason to sign a far
 * higher number. Version 2 has no such bound: it is made after the runner's
 * number, and a runner that lied about it refuses the deploy (FR-010).
 */
const MAX_AHEAD = 1000

/** A deploy the core library would not sign, as today's one sentence says it (CL7), by the library's code. */
export const notSigned = (code: string): CliError =>
  new CliError(`The deploy could not be signed (${code}).`)

/** Signs with the member's key. A refusal of the core library is said as one sentence (CL7). */
function sign<T>(
  plan: DeployPlan,
  work: (signer: Signer) => Promise<T>
): Promise<T> {
  return plan.team.withSigner(work).catch((error: unknown) => {
    if (error instanceof CoreError) throw notSigned(error.code)
    throw error
  })
}

/**
 * CL9 to CL11: hands the signed deploy to the runner as `command`, says each
 * stage, and reads the answer through `wait`, which says what a refusal
 * means for the format. Only an answer for this app and this number counts;
 * it is recorded in the history in place of the `sent` entry.
 *
 * A deploy that builds (`signed`, its builds; specs/016-build-from-source,
 * CL7 step 13 and "The answer") hands its build events to
 * `deploy-send-build.ts`: the build stage, the builder's lines and a failed
 * build. `build_failed` is recorded as itself, its stage `build_failed`, and
 * the result carries the failure in `build`. Its `deploy`, and a rollback's,
 * is carried by deploy-upload.ts: the pieces the runner lacks, the wait
 * while another app builds, a dropped connection and Ctrl-C (CL7 step 12).
 */
async function deliver(
  going: Going,
  info: DeployInfo,
  sending: {
    command: "apply" | "deploy"
    input: unknown
    envelope: Envelope
    at: string
    wait: (answer: Promise<RunnerReport>) => Promise<RunnerReport>
    signed?: readonly Build[]
  }
): Promise<DeployResult> {
  const { session, plan, callbacks } = going
  let starting = false
  const start = () => {
    if (starting) return
    starting = true
    callbacks.stage?.("starting", info)
  }
  // A rollback to a deploy that built is watched too, for its reused builds (D6, D7; ops/rollback-build.ts).
  const watch =
    sending.signed === undefined || builtOf(plan) === undefined
      ? undefined
      : watchBuilds({
          plan,
          info,
          signed: sending.signed,
          at: sending.at,
          // `savedOutput` is the build's own callback (deploy-send-build.ts), carried with the deploy's.
          callbacks: callbacks as DeployCallbacks & BuildCallbacks,
        })
  const onEvent = (event: SessionEvent) => {
    if (watch?.event(event) === true) return
    // The wait for a service's health begins after `up` (specs/015-domains-https, contracts/core.md, "Event"): C2.
    if (event.event === "health") {
      start()
      return callbacks.health?.(event.service)
    }
    if (event.event !== "progress") return
    start()
    return callbacks.progress?.(event.line)
  }
  const { input, envelope, signed } = sending
  const answer =
    sending.command === "deploy" &&
    (signed !== undefined || plan.rollback === true)
      ? carryDeploy({ going, info, envelope, input, onEvent, signed })
      : session.request(sending.command, RunnerReportSchema, { input, onEvent })
  callbacks.stage?.("sent", info)
  // specs/016-build-from-source (D4): signed and sent, so what B8 and B20 said is kept.
  if (watch !== undefined) plan.build?.keepNotes()
  const report = await sending.wait(answer).catch((error: unknown) => {
    watch?.discard()
    throw error
  })

  const outcome = report.outcome
  if (
    !ANSWERED.has(outcome) ||
    report.app !== plan.app ||
    report.sequence !== info.sequence ||
    // A build that failed is one this deploy signed; a deploy that builds nothing never answers it.
    (outcome === "build_failed" &&
      (watch === undefined || !watch.signs(report.build!.key)))
  ) {
    watch?.discard()
    throw new CliError(
      "The runner did not answer as expected, so it is not known whether the deploy was accepted."
    )
  }
  const ran = outcome as DeployResult["outcome"]
  // A build that failed never started the app: the stage row ends at the build (CL7, "The answer").
  if (ran !== "build_failed") start()
  const entry = { envelope: sending.envelope, at: sending.at, outcome: ran }
  plan.team.store.saveHistory(
    plan.server.serverId,
    plan.app,
    answered(going, entry)
  )
  watch?.answered()
  if (ran === "build_failed") {
    const failure = await watch!.failure(report, session)
    callbacks.stage?.("build_failed", info)
    return {
      ...info,
      build: { builds: info.build?.builds ?? [], failure },
      outcome: ran,
      report,
      mode: session.mode,
      newDomains: going.domained?.newDomains ?? [],
    }
  }
  // `routes_failed` and `unhealthy`: the app started (specs/015-domains-https, CL3), and the stage row says so; their
  // sentence (B16 to B19, C3, C4) is the result's.
  callbacks.stage?.(ran === "start_failed" ? "failed" : "started", info)
  const problem = problemOf(report, {
    app: plan.app,
    server: plan.server.name,
    routes: plan.routes ?? [],
    health: plan.health ?? null,
  })
  return {
    ...info,
    outcome: ran,
    report,
    mode: session.mode,
    ...(problem === undefined ? {} : { problem }),
    newDomains: going.domained?.newDomains ?? [],
  }
}

/**
 * The outcomes of a deploy the runner accepted and recorded with its number,
 * as the history keeps them: protocol 4's `routes_failed` and `unhealthy`
 * as themselves (specs/015-domains-https, contracts/cli.md, CL3).
 */
const ANSWERED: ReadonlySet<string> = new Set<DeployResult["outcome"]>([
  "started",
  "start_failed",
  "routes_failed",
  "unhealthy",
  // Protocol 6 (specs/016-build-from-source, CL7, "The answer"): the number is used, and the app is as it was.
  "build_failed",
])

/**
 * CL3b: what the server said it holds for the app, as this deploy read it on
 * its own connection: the statements of its `records` answer that read as
 * statements, each within `LIMITS.statementPayloadLength`, and the app's
 * entries of its `status` answer. Kept so that `zekno secret set` and
 * `zekno secret rm` can take their version above it offline (research R9);
 * never a value, and never read as what a deploy lists.
 */
function heldOf(going: Going, statements: readonly Envelope[]): Held {
  const prefix = `${going.plan.app}/`
  return {
    statements: statements.filter(
      (envelope) =>
        envelope.payload.length <= LIMITS.statementPayloadLength &&
        peekSecretStatement(envelope) !== undefined
    ),
    versions: Object.entries(going.status.secrets).flatMap(([key, entry]) => {
      const name = key.slice(prefix.length)
      return key.startsWith(prefix) && SECRET_NAME.test(name)
        ? [{ name, version: entry.version, removed: entry.removed }]
        : []
    }),
  }
}

/**
 * CL4: what the deploy lists and supplies, from this machine's store and, on
 * version 2, the statements the runner holds (`held`). A secret this machine
 * cannot account for stops the deploy here, before anything is signed (C4,
 * C5, C5b); an item that blocks nothing is said with today's warning.
 */
const listing = (going: Going, format: 1 | 2, held: readonly Envelope[]) =>
  listForDeploy({
    team: going.plan.team,
    server: going.plan.server,
    app: going.plan.app,
    status: going.status,
    held,
    format,
    warning: going.callbacks.warning,
  })

/**
 * The stage info of a deploy numbered `sequence` that lists `listed`, with
 * the domains and the health check it signs when it signs any
 * (specs/015-domains-https, B2, C1): a deploy with neither has the info it
 * always had.
 */
const infoOf = (
  going: Going,
  sequence: number,
  listed: Listing,
  format: 1 | 2
): DeployInfo => {
  const { routes, health } = going.plan
  return {
    app: going.plan.app,
    server: going.plan.server.name,
    sequence,
    secrets: listed.statements.length,
    secretNames: listed.names,
    format,
    ...(routes === undefined || routes.length === 0
      ? {}
      : { domains: routes.map((route) => route.domain) }),
    ...(health === undefined || health === null
      ? {}
      : {
          health: {
            timeout: health.timeout,
            services: health.services.map(({ service, http }) =>
              http === null ? { service } : { service, path: http.path }
            ),
          },
        }),
  }
}

/**
 * Version 1 (CL5, CL7 to CL11): one above both what the runner accepted and
 * what this machine signed (`signed`, entries of both kinds counted), so a
 * number is never signed twice whatever the runner says; sent with `apply`.
 * Against a runner older than the one this zekno carries it says C6 once
 * signed. A refusal says today's sentence, or R7 or R8, and the entry stays
 * `sent`.
 */
export async function deployVersionOne(
  going: Going & {
    signed: number
    /** Set when version 1 is signed because the runner, at this version, is older than the one this zekno carries (C6). */
    older?: { version: string }
    /** The runner version this zekno carries. */
    carried: string
  }
): Promise<DeployResult> {
  const { plan, accepted, signed, callbacks } = going
  const { team, server, app, compose } = plan
  if (accepted > signed + MAX_AHEAD) {
    throw new CliError(
      `${server.name} says it has accepted deploy ${accepted} of ${app}, far beyond the ${signed} this machine has signed. Nothing was signed.`
    )
  }
  const sequence = Math.max(accepted, signed) + 1
  // Version 1 reads no statement of the runner, and supplies every record it lists (CL14).
  const listed = listing(going, 1, [])
  const info = infoOf(going, sequence, listed, 1)
  callbacks.stage?.("checked", info)

  const deploy = await sign(plan, (signer) =>
    createDeploy({
      trust: team.trust,
      serverId: server.serverId,
      app,
      sequence,
      compose,
      secrets: listed.supply,
      removals: listed.removals,
      signer,
    })
  )
  const at = recordSent(going, deploy.envelope)
  callbacks.stage?.("signed", info)
  // CL8. Said once it is signed, before its answer: nothing is downgraded unsaid (research R16, R18).
  if (going.older !== undefined)
    callbacks.warning?.(C6(server.name, going.older.version, going.carried))

  return deliver(going, info, {
    command: "apply",
    input: { rosters: team.profile.rosters, deploy },
    envelope: deploy.envelope,
    at,
    wait: (answer) =>
      answer.catch((error: unknown) => {
        if (error instanceof RunnerRefused)
          throw versionOneRefusal(error, server.name, plan.rollback === true)
        throw error
      }),
  })
}

/**
 * Version 2 (CL5 to CL11): made after the runner's number for the app
 * (`previous`), numbered one above it, with no expiry, with the plan's
 * routes and health check (specs/015-domains-https, contracts/cli.md, CL3,
 * "Signing"; none when the plan has none) and no other later field; sent
 * with `deploy` and the records the runner lacks. A refusal used no number:
 * the entry leaves the history, and `replayed` says C1, C2 or R1
 * (deploy-answer.ts). A deploy that builds runs on a link
 * (deploy-drops.ts): the session it began on, or the one opened again after
 * a dropped connection, which is closed when the deploy ends.
 */
export async function deployVersionTwo(going: Going): Promise<DeployResult> {
  if (going.building === undefined) return versionTwo(going)
  const link = linkOf(going.session)
  try {
    return await versionTwo({ ...going, session: link.session, link })
  } finally {
    await link.close()
  }
}

async function versionTwo(going: Going): Promise<DeployResult> {
  const { session, plan, accepted, callbacks } = going
  const { team, server, app, compose } = plan
  // CL3. What the server holds for the app: the statement of each record it keeps, never a value.
  const records = await session.request("records", RunnerRecordsSchema, {
    input: { app },
  })
  // CL3b. Kept before anything can stop the deploy: a deploy that stops with C4, C5 or C5b needs it most.
  team.store.saveHeld(server.serverId, app, heldOf(going, records.statements))
  const listed = listing(going, 2, records.statements)
  // CL5. Made after the runner's number, read on this connection; no bound (FR-010).
  const previous = accepted
  const sequence = previous + 1
  // specs/016-build-from-source, CL7 step 10: each build's key from the listing, and the text that runs their images.
  const built = going.building?.sign(
    listed.statements,
    sequence,
    listed.removals
  )
  const info: DeployInfo = {
    ...infoOf(going, sequence, listed, 2),
    ...(built === undefined || builtOf(plan) === undefined
      ? {}
      : { build: { builds: shownBuilds(builtOf(plan)!, built.builds) } }),
  }
  callbacks.stage?.("checked", info)

  const envelope = await sign(plan, (signer) =>
    createDeployV2({
      trust: team.trust,
      serverId: server.serverId,
      app,
      previous,
      compose: built?.compose ?? compose,
      statements: listed.statements,
      removals: listed.removals,
      expiresAt: null,
      routes: plan.routes ?? [],
      health: plan.health ?? null,
      ...(built === undefined ? {} : { builds: built.builds }),
      signer,
    })
  )
  const at = recordSent(going, envelope)
  callbacks.stage?.("signed", info)

  return deliver(going, info, {
    command: "deploy",
    input: {
      rosters: team.profile.rosters,
      envelope,
      records: listed.supply,
    },
    envelope,
    at,
    wait: (answer) =>
      deployAnswer(answer, {
        session,
        team,
        server,
        app,
        previous,
        envelope,
        rollback: plan.rollback === true,
        overDomains: going.domained?.overDomains === true,
      }).catch((error: unknown) => {
        // A deploy that builds: F11 from a runner that cannot read it (deploy-send-build.ts).
        throw built === undefined
          ? error
          : buildRefusal(error, session.runner, server.name)
      }),
    ...(built === undefined ? {} : { signed: built.builds }),
  })
}
