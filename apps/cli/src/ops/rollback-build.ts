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
 * `gone`, so G43 says it.
 *
 * Every text is said by its row of design/lines.md, never in words (FR-092).
 */
import { RunnerBuildsSchema } from "@workspace/core"

import { CliError } from "../cli/errors"
import type { Server } from "../profile/profile"
import { type Session, UNEXPECTED } from "../server/session"
import { BuildStop } from "../shared/build-lines"
import type { HistoryBuild } from "../shared/history"
import type { SessionBuilds } from "./deploy-build-session"

/** What a rollback to a deploy that built is checked and signed with. */
export type RollbackInput = {
  session: Pick<Session, "request">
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
      throw new BuildStop({ id: "G43", server: server.name, deploy: of, found })
    if (state === "changed")
      throw new BuildStop({ id: "G44", server: server.name, deploy: of, found })
    throw new CliError(UNEXPECTED)
  }
  const builds = input.builds.map(({ build }) => structuredClone(build))
  return { sign: () => ({ compose: input.compose, builds }) }
}
