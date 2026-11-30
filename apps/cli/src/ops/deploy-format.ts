/**
 * Which message format a deploy is signed in (specs/014-deploy-v2,
 * contracts/cli.md, "The format"; research R4, R18). Chosen first inside the
 * deploy's own session, from the answer to its first request (`version`),
 * before anything is read or signed: a runner that carries out version 2 gets
 * version 2, an older one version 1, and one that speaks a newer protocol
 * than this zekno gets nothing (C7).
 */
import {
  compareRunnerVersions,
  RUNNER_PROTOCOL,
  type RunnerVersion,
} from "@workspace/core"

import { CliError } from "../cli/errors"
import { B10 } from "../domains/words"
import type { SessionMode } from "../server/session"
import { BuildStop } from "../shared/build-lines"
import { C7 } from "../shared/deploy-words"

/**
 * The first protocol whose runner carries out version 2 with `previous`,
 * `expiresAt` and secrets by version (contracts/protocol.md, P1). A deploy
 * with neither a route nor a health check needs nothing more.
 */
const VERSION_TWO_PROTOCOL = 3

/**
 * The first protocol whose runner carries out `routes` and `health`
 * (specs/015-domains-https, contracts/core.md, "The protocol"): a deploy
 * with either is signed only for such a runner (CL3, step 1).
 */
export const ROUTES_PROTOCOL = 4

/**
 * The first protocol whose runner builds with a Dockerfile
 * (specs/016-build-from-source, contracts/core.md CO17): a deploy that
 * builds is signed only for such a runner (contracts/cli.md CL7 step 6).
 * It stands for a Dockerfile build with no secret, which asks for no row of
 * core's carried-out table (CO7, CO8).
 */
export const BUILD_PROTOCOL = 6

/**
 * The first protocol whose runner gives a Dockerfile build the secrets its
 * settings name (step 1b; contracts/cli.md CL7 step 6; FR-081): a deploy
 * whose build reads a secret is signed only for such a runner, F3 below it.
 * Step 1b ships with step 1, in runner 0.1.2-dev.1, so it is protocol 6, as
 * `BUILD_PROTOCOL`, and F3 is never said: F1 comes first. If step 1b waits
 * for 0.1.2-dev.2, this is 7, F3 is said to a runner of step 1, and the
 * runner's README takes K28's sentence in place of K27's (T207).
 */
export const BUILD_SECRETS_PROTOCOL = 6

/**
 * The first protocol whose runner builds with Railpack (step 2;
 * contracts/core.md CO7, CO17; contracts/cli.md CL7 step 6): a deploy with
 * a Railpack build, or a rollback to one, is signed only for such a runner,
 * F2 below it. It stands for core's `railpack` row.
 */
export const RAILPACK_PROTOCOL = 7

/** Whether a deploy or a rollback signs a Railpack build (step 2), for F2. */
export const signsRailpack = (plan: {
  readonly build?: {
    readonly builds: readonly { readonly builder: { readonly name: string } }[]
  }
  readonly rollbackBuilds?: readonly {
    readonly build: { readonly builder: { readonly name: string } }
  }[]
}): boolean =>
  (plan.build?.builds ?? []).some((each) => each.builder.name === "railpack") ||
  (plan.rollbackBuilds ?? []).some(
    (each) => each.build.builder.name === "railpack"
  )

/** The format chosen. `older`: version 1 because the runner, at `version`, is older than the one this zekno carries (C6). */
export type ChosenFormat =
  { format: 1; older?: { version: string } } | { format: 2 }

/**
 * - A protocol above this zekno's: C7, thrown; nothing is signed. So it is
 *   for a deploy of images too (specs/016-build-from-source, CL13).
 * - A deploy that builds (`builds`) for a runner below protocol 6, or run
 *   one request at a time: F1, thrown as a `BuildStop`; nothing is signed
 *   (specs/016-build-from-source, contracts/cli.md CL7 step 6). A deploy
 *   that builds nothing is not affected.
 * - A deploy with a Railpack build (`railpack`) for a runner below
 *   `RAILPACK_PROTOCOL`: F2, thrown as a `BuildStop` (step 2).
 * - A deploy whose build reads a named secret (`secrets`) for a runner below
 *   `BUILD_SECRETS_PROTOCOL`: F3, thrown as a `BuildStop` (step 1b).
 * - A deploy with a route or a health check (`routed`) for a runner that
 *   does not carry them out, below protocol 4 or run one request at a time:
 *   B10, thrown; nothing is signed (specs/015-domains-https, CL3 step 1). A
 *   deploy with neither is not affected.
 * - A runner that does not speak sessions reports no version: version 1,
 *   nothing said.
 * - Protocol 3 or more: version 2.
 * - Below: version 1, with `older` when the runner reports a version older
 *   than `carried` (research R18: a runner at the version this zekno carries
 *   is not told to update to it).
 */
export function chooseFormat(input: {
  server: string
  mode: SessionMode
  runner: RunnerVersion | undefined
  carried: string
  routed?: boolean
  builds?: boolean
  secrets?: boolean
  railpack?: boolean
}): ChosenFormat {
  const { runner } = input
  const oneShot = input.mode === "one-shot" || runner === undefined
  if (!oneShot && runner.protocol > RUNNER_PROTOCOL)
    throw new CliError(C7(input.server, runner.version, input.carried))
  if (input.builds === true && (oneShot || runner.protocol < BUILD_PROTOCOL))
    throw new BuildStop({
      id: "F1",
      server: input.server,
      version: oneShot ? undefined : runner.version,
    })
  if (
    input.railpack === true &&
    !oneShot &&
    runner.protocol < RAILPACK_PROTOCOL
  )
    throw new BuildStop({
      id: "F2",
      server: input.server,
      version: runner.version,
    })
  if (
    input.secrets === true &&
    !oneShot &&
    runner.protocol < BUILD_SECRETS_PROTOCOL
  )
    throw new BuildStop({
      id: "F3",
      server: input.server,
      version: runner.version,
    })
  if (input.routed === true && (oneShot || runner.protocol < ROUTES_PROTOCOL))
    throw new CliError(B10(input.server, oneShot ? undefined : runner.version))
  if (oneShot) return { format: 1 }
  if (runner.protocol >= VERSION_TWO_PROTOCOL) return { format: 2 }
  return compareRunnerVersions(runner.version, input.carried) < 0
    ? { format: 1, older: { version: runner.version } }
    : { format: 1 }
}
