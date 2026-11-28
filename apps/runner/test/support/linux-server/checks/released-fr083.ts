/**
 * FR-083 for runner 0.1.1 (specs/016-build-from-source, T164; contracts/
 * runner.md RB18, first bullet; SC-009), in check L1's job `released`:
 * runner 0.1.1 itself, downloaded and set up in the stand-in by
 * `released-run.ts`, handed a signed deploy with a build entry, which it
 * answers `malformed` with no number used, and `pack`, `builds` and
 * `builder`, each `invalid_request`. As `scenarios/pairing-builds.test.ts`
 * shows with 0.1.1 taken from git and the stand-in for Docker; here on
 * Linux, with the release's own file.
 *
 * Runner 0.1.1 ends a session after three lines in a row it cannot read,
 * so a `version` comes after each request. The requests and the reading of
 * the answers are pure; `askReleased` sends them in the stand-in.
 */
import type { Envelope } from "@workspace/core"

import { buildDeployV2, type BuildRecipeInput } from "../../deploy-v2"
import { packRequest, sealedPack } from "../../pack-staging"
import { framesOf } from "../../real-build"
import type { InStandIn } from "../build-runs/rb7"
import { firstLine } from "../host/host-lists"
import type { ReleasedContext } from "./released-run"
import { CHECK, runnerCommand, sequenceOf, VERSION } from "./released-runner"

const MINUTE = 60_000

/** The app of the deploy with a build entry; it never gets a number. */
export const BUILD_APP = "check-released-build"
export const MALFORMED = { outcome: "refused", reason: "malformed" } as const
export const UNREAD = { outcome: "refused", reason: "invalid_request" } as const
export const OLDER_VERSION = { version: VERSION, protocol: 5 } as const

/** A Dockerfile build of one small pack sealed for the server, as a zekno of this feature signs it, and its pieces. */
export function buildOf(serverKey: string) {
  const { pack, pieces } = sealedPack(serverKey, "FROM busybox\n")
  const recipe: BuildRecipeInput = {
    pack,
    builder: { name: "dockerfile", dockerfile: "Dockerfile", target: null },
    args: [],
    secrets: [],
    network: "default",
    timeout: 600,
    fresh: null,
  }
  return { recipe, pieces }
}

export type Asked = { readonly label: string; readonly request: object }

/** The requests only a runner of this feature reads, each with what the record calls it. */
export function askedRequests(envelope: Envelope, sealed: Uint8Array): Asked[] {
  return [
    { label: "pack", request: packRequest(envelope, sealed) },
    { label: "builds", request: { command: "builds" } },
    {
      label: "builds with apps",
      request: { command: "builds", input: { apps: [BUILD_APP] } },
    },
    { label: "builder", request: { command: "builder" } },
    {
      label: "builder with usage",
      request: { command: "builder", input: { usage: true } },
    },
  ]
}

/** One session's text: each request, then `version`. */
export function askedText(asked: readonly Asked[]): string {
  return asked
    .flatMap((each) => [
      JSON.stringify(each.request),
      JSON.stringify({ command: "version" }),
    ])
    .map((line) => `${line}\n`)
    .join("")
}

export type Answered = {
  readonly label: string
  readonly result: unknown
  readonly version: unknown
}

/** Each request's answer and the `version` after it, from the session's results in order. */
export function answersOf(
  asked: readonly Asked[],
  results: readonly unknown[]
): Answered[] {
  return asked.map((each, at) => ({
    label: each.label,
    result: results[2 * at],
    version: results[2 * at + 1],
  }))
}

export type Fr083Seen = {
  readonly deploy: {
    readonly result: unknown
    readonly events: readonly unknown[]
  }
  readonly asked: readonly Answered[]
  /** What `status` shows for `BUILD_APP`: `no number used`, or the number. */
  readonly number: string
}

const outcomeOf = (result: unknown) => {
  const r = (result ?? {}) as Record<string, unknown>
  return (
    [r.outcome, r.reason]
      .filter((part) => typeof part === "string")
      .join(" ") || JSON.stringify(result ?? null)
  )
}

/** For L1's record line. */
export function fr083Words(seen: Fr083Seen): string {
  return [
    `FR-083: runner ${VERSION} handed a signed deploy with a build entry: ${outcomeOf(seen.deploy.result)}, ${seen.number}`,
    ...seen.asked.map(
      (each) => `handed ${each.label}: ${outcomeOf(each.result)}`
    ),
  ].join("; ")
}

/** Runs a session of runner 0.1.1 on `text`; its frames. */
async function session(run: InStandIn, text: string) {
  const answer = await run(runnerCommand("session"), {
    stdin: { text },
    timeoutMs: 2 * MINUTE,
  })
  const frames = framesOf(answer.stdout)
  if (frames.results.length === 0)
    throw new Error(
      `${CHECK} stopped: runner ${VERSION}'s session answered nothing (exit ${answer.code}): ${firstLine(answer)}`
    )
  return frames
}

/** The deploy with a build entry on a session of its own, then the other requests on one more, then `status`. */
export async function askReleased(
  run: InStandIn,
  context: ReleasedContext
): Promise<Fr083Seen> {
  const { recipe, pieces } = buildOf(context.serverKey)
  const built = await buildDeployV2({
    trust: context.trust,
    serverId: context.serverId,
    signer: context.signer,
    previous: 0,
    app: BUILD_APP,
    builds: [recipe],
    values: {},
  })
  const deploy = await session(
    run,
    `${JSON.stringify({ command: "deploy", input: { rosters: context.rosters, ...built } })}\n`
  )
  const asked = askedRequests(built.envelope, pieces[0]!.sealed)
  const answered = await session(run, askedText(asked))
  const status = (await run(runnerCommand("status"))).stdout
  return {
    deploy: { result: deploy.results.at(-1), events: deploy.events },
    asked: answersOf(asked, answered.results),
    number: sequenceOf(status, BUILD_APP),
  }
}
