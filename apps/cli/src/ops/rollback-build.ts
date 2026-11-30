/**
 * A rollback to a deploy that built (specs/016-build-from-source,
 * contracts/cli.md CL8; FR-063, FR-064, FR-065; tasks T134). `zekno
 * rollback` reads the deploy from this machine's history, as it always did,
 * now with the builds it signed (`sentDeploys` in ops/deploy.ts), and signs
 * them again as they were: the same keys, so the runner reuses the images it
 * kept for them. It never packs and never uploads: a rollback has no folder
 * to send, and never builds again by itself.
 *
 * Before signing, once the format (F1 below protocol 6), the server's
 * identity and the domains were checked as for any deploy that builds
 * (CL7 steps 6 and 7), `builds` with `check` asks the runner whether each
 * image is still the one it recorded (step 9): `gone` stops with G43 and
 * `changed` with G44, each in its form found before signing, exit status 1,
 * no number used. A rollback to a deploy that did not build, or from a
 * machine whose history lacks it, never reaches this file and is as today.
 * A deploy that ended `build_failed` is one a rollback may name, as one that
 * did not start (CL7, "The answer"); the image its build never made is
 * `gone`, so G43 says it, in its form for a build that failed (lines.md,
 * "Written on 2026-11-28", approved on 2026-11-30).
 *
 * Step 1b (FR-064a): a build that read a secret took that secret's listed
 * fingerprint into its key. Once step 10's listing is made, a secret listed
 * now with another fingerprint stops the rollback with G45 (set again), one
 * not listed now with G46 (removed), before anything is signed: the server
 * cannot reuse a build made with an earlier value, and a rollback never
 * builds. F3 below `BUILD_SECRETS_PROTOCOL`, as for a deploy (`readsSecrets`).
 *
 * Every text is said by its row of design/lines.md, never in words (FR-092).
 */
import { type Envelope, RunnerBuildsSchema } from "@workspace/core"

import type { Team } from "../cli/context"
import { CliError } from "../cli/errors"
import type { Server } from "../profile/profile"
import { type Session, UNEXPECTED } from "../server/session"
import { BuildStop } from "../shared/build-lines"
import type { HistoryBuild } from "../shared/history"
import { deployNumbered, listedFingerprints } from "../shared/history-builds"
import { verifiedDeploys } from "../shared/views"
import type { PreparedBuild } from "./deploy-build"
import { listedOf, type SessionBuilds } from "./deploy-build-session"

/** What a rollback to a deploy that built is checked and signed with. */
export type RollbackInput = {
  session: Pick<Session, "request">
  /** For what the deploy rolled back to listed of each secret, and what the deploy now lists (G45, G46). */
  team: Pick<Team, "trust" | "store">
  server: Server
  app: string
  /** The deploy rolled back to, as G43 and G44 name it. */
  of: number
  /** Its builds, as this machine's history keeps them, sorted by key as signed. */
  builds: readonly HistoryBuild[]
  /** Its Compose text, which runs their images, signed again as it was. */
  compose: string
}

/**
 * Step 9 of a rollback to a deploy that built: `builds` with `check` for
 * its keys, then what step 10 signs, the builds and the Compose text as
 * they were. The first key, in the order signed, whose image is not kept
 * stops it: G43 for one gone, G44 for one that leads to another image. An
 * answer that does not name exactly this app, or leaves a key out, is not
 * one zekno signs on.
 */
export async function keptForRollback(
  input: RollbackInput
): Promise<Pick<SessionBuilds, "sign">> {
  const { session, server, app, of } = input
  const keys = input.builds.map(({ build }) => build.key)
  const answer = await session.request("builds", RunnerBuildsSchema, {
    input: { apps: [app], check: keys },
  })
  const named = "apps" in answer ? Object.keys(answer.apps) : []
  if (!("apps" in answer) || named.length !== 1 || named[0] !== app)
    throw new CliError(UNEXPECTED)
  const check = answer.apps[app]!.check ?? {}
  for (const key of keys) {
    const state = Object.hasOwn(check, key) ? check[key] : undefined
    if (state === "kept") continue
    const found = "before_signing" as const
    if (state === "gone")
      throw new BuildStop({
        id: "G43",
        server: server.name,
        deploy: of,
        found,
        ...(buildFailed(input) ? { failed: true } : {}),
      })
    if (state === "changed")
      throw new BuildStop({ id: "G44", server: server.name, deploy: of, found })
    throw new CliError(UNEXPECTED)
  }
  const builds = input.builds.map(({ build }) => structuredClone(build))
  return {
    sign: (statements) => {
      checkSecretsAgain(input, statements)
      return { compose: input.compose, builds }
    },
  }
}

/** Whether the deploy rolled back to ended `build_failed`, as this machine's history, verified, records it (G43). */
const buildFailed = ({ team, server, app, of }: RollbackInput): boolean =>
  verifiedDeploys(team, server, app).some(
    (entry) => entry.deploy.sequence === of && entry.outcome === "build_failed"
  )

/**
 * G45 or G46 for the first secret, in the order signed, whose fingerprint
 * the deploy lists now is not the one the build's key took (FR-064a): set
 * again when it is listed with another, removed when it is not listed. A
 * deploy this machine's history does not hold leaves the runner to refuse.
 */
function checkSecretsAgain(
  input: RollbackInput,
  statements: readonly Envelope[]
): void {
  const { team, server, app, of } = input
  const reading = input.builds.filter(({ build }) => build.secrets.length > 0)
  const then = deployNumbered(team, server, app, of)
  if (reading.length === 0 || then === undefined) return
  const now = listedOf(team, server, app, statements)
  for (const { build } of reading)
    for (const { name, hash } of listedFingerprints(then, build)) {
      const listed = now.find((secret) => secret.name === name)
      if (listed?.hash === hash) continue
      const where = { secret: name, deploy: of, app, server: server.name }
      throw new BuildStop(
        listed === undefined ? { id: "G46", ...where } : { id: "G45", ...where }
      )
    }
}

/**
 * Whether a deploy, or a rollback, signs a build that reads a named secret,
 * which needs a runner of `BUILD_SECRETS_PROTOCOL` (F3; ops/deploy-format.ts).
 */
export function readsSecrets(plan: {
  readonly build?: {
    readonly builds: readonly Pick<PreparedBuild, "secrets">[]
  }
  readonly rollbackBuilds?: readonly HistoryBuild[]
}): boolean {
  return (
    (plan.build?.builds.some(({ secrets }) => secrets.length > 0) ?? false) ||
    (plan.rollbackBuilds?.some(({ build }) => build.secrets.length > 0) ??
      false)
  )
}
