/**
 * What the scenarios of a Railpack build share (specs/016-build-from-
 * source, step 2, T233; contracts/runner.md RB3, RB4, RB5, RB8): a deploy
 * of `web` with one Railpack build of a small Node app and its plan (and
 * any Dockerfile builds beside it), sealed for this server, its pieces and
 * plan piece staged as `pack` stages them.
 */
import { serverKey, stage, type Ready } from "./build-checks"
import {
  dockerfileBuild,
  file,
  packOf,
  sealAll,
  type PackFile,
} from "./code-packs"
import { buildDeployV2, payloadOf, type BuildRecipeInput } from "./deploy-v2"
import { planBytes, railpackBuild, sealPlan } from "./railpack-packs"

/** A Node app as Railpack plans one; `marker` is in a file of it. */
export const nodeApp = (marker = "zekno-railpack-code"): PackFile[] => [
  file("package.json", '{"name":"web","scripts":{"start":"node server.js"}}\n'),
  file("public.txt", `${marker}\n`),
  file("server.js", 'require("http").createServer().listen(8080)\n'),
]

/** What `railpackWith` is told; each part has a default. */
export type RailpackChange = {
  /** The app's number the deploy is made against: 1 when not said. */
  readonly previous?: number
  /** The code: `nodeApp()` when not said. */
  readonly files?: readonly PackFile[]
  /** The plan's bytes: the signed plan (`planBytes()`) when not said. */
  readonly plan?: Uint8Array
  /** The images the build signs: the plan's, as core reads them, when not said. */
  readonly images?: string[]
  /** Anything else of the Railpack build (`args`, `secrets`, `network`, `fresh`, `timeout`). */
  readonly build?: Partial<BuildRecipeInput>
  /** Dockerfile builds of the same code beside it, one for each change given. */
  readonly dockerfiles?: readonly Partial<BuildRecipeInput>[]
  /** The secrets set with the deploy: GREETING as every deploy sets it, when not said. */
  readonly values?: Record<string, string>
  /** Whether the pieces and the plan piece are staged for the deploy, as `pack` would: true when not said. */
  readonly staged?: boolean
}

/**
 * A deploy of `web` signed by the admin against the newer team list, with
 * one Railpack build of the code and plan (and the Dockerfile builds
 * asked for), sealed for this server. Gives the request to send, the
 * envelope, every piece (the plan piece last), the Railpack build's key and
 * every key in the payload's order.
 */
export async function railpackWith(w: Ready, change: RailpackChange = {}) {
  const previous = change.previous ?? 1
  const files = change.files ?? nodeApp()
  const pack = packOf(
    (change.dockerfiles ?? []).length === 0
      ? files
      : [...files, file("Dockerfile", "FROM scratch\nCOPY . /app\n")]
  )
  const key = serverKey(w)
  const pieces = sealAll(pack.tar, key)
  const plan = sealPlan(change.plan ?? planBytes(), key)
  const signed = { hash: pack.hash, size: pack.tar.length }
  const railpack = railpackBuild(signed, pieces, plan, {
    ...(change.images === undefined ? {} : { images: change.images }),
    ...change.build,
  })
  const { envelope, records } = await buildDeployV2({
    trust: w.newer.trust,
    serverId: w.serverId,
    signer: w.signer,
    previous,
    values: change.values,
    builds: [
      railpack,
      ...(change.dockerfiles ?? []).map((each) =>
        dockerfileBuild(signed, pieces, each)
      ),
    ],
  })
  const builds = payloadOf(envelope).builds as {
    key: string
    builder: { name: string }
  }[]
  const all = [...pieces, plan.piece]
  if (change.staged !== false) stage(w, envelope, previous, all)
  return {
    input: { rosters: w.newer.rosters, envelope, records },
    envelope,
    pieces: all,
    plan,
    key: builds.find((build) => build.builder.name === "railpack")!.key,
    keys: builds.map((build) => build.key),
    previous,
  }
}
