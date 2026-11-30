/**
 * Checks L3 and L4 where they are only observed (specs/016-build-from-
 * source, T012, T159; FR-035, FR-061, FR-089): on the older engines of job
 * `older-engine`, below the floor, where the runner refuses every build, so
 * they record what the builder itself does with the list args.ts builds
 * (`rb7.ts`), from a tar on standard input, FROM the fixtures' base by
 * digest (pulled when the stand-in lacks it), every pack holding a token of
 * the run. `test/linux-checks/cache-and-identity.test.ts` runs them through
 * `recordCheck` (`check-made.ts`), which removes what they made by name.
 *
 * L3: app `check-cache-a` writes a file into a cache mount; app
 * `check-cache-b` runs the same step: does it see the file; `a` again: does
 * it. L4: one build with `--iidfile`: the iidfile, `.Id`, the metadata's
 * digests and which are equal; the same pack again: whether every step was
 * cached and `.Id` unchanged.
 */
import {
  cachedWords,
  progressOfAnswer,
  stepsOf,
  taggedLine,
} from "../build-runs/build-progress"
import { prepare, type Made } from "../build-runs/check-made"
import {
  digestIn,
  ensureImage,
  identityWords,
  metadataDigests,
  shortDigest,
} from "../build-runs/check-images"
import {
  builtName,
  type InStandIn,
  newRunToken,
  outcomeWords,
  type PackFile,
  rb7Build,
  type Rb7Options,
  refOf,
} from "../build-runs/rb7"
import { loadPins } from "../pins"
import {
  BUILD_ARG,
  CACHE_TAG,
  cacheMountDockerfile,
  identityPack,
  sawOf,
  sawWords,
  seenList,
} from "./build-reuse"

const FIXTURES = loadPins().images.fixtures.image

/** What every check of this file does first: `prepare`, then the base. */
async function begin(
  run: InStandIn,
  made: Made,
  root: string
): Promise<{ home: string; buildx: string; base: string } | { none: string }> {
  const prepared = await prepare(run, made, root)
  if ("none" in prepared) return prepared
  const base = await ensureImage(run, FIXTURES)
  made.bases.push(base)
  return { ...prepared, base: base.image }
}

/** One build of RB7's list, its image and record noted for the removal. */
async function build(
  run: InStandIn,
  made: Made,
  home: string,
  options: Rb7Options,
  files: readonly PackFile[],
  extra: readonly string[] = []
) {
  made.images.push(builtName(options))
  const built = await rb7Build(run, { options, home, files, extra })
  made.homes.get(home)?.push(refOf(built.metadata))
  return { built, progress: progressOfAnswer(built.answer) }
}

/** L3 observed: each app's cache mount, seen from another app and from its own. */
export async function observeCacheMounts(
  run: InStandIn,
  made: Made
): Promise<string> {
  const root = "/tmp/zekno-check-cache-mounts"
  const started = await begin(run, made, root)
  if ("none" in started) return started.none
  const { home, base, buildx } = started
  const token = newRunToken().slice(0, 12)
  const files = [
    { path: "Dockerfile", data: cacheMountDockerfile(base, token) },
  ]
  const step = async (app: string, name: string) => {
    const { built, progress } = await build(
      run,
      made,
      home,
      {
        app,
        key: name,
        dockerfile: "Dockerfile",
        network: "default",
        work: `${root}/${name}`,
        args: [[BUILD_ARG, name]],
      },
      files
    )
    const saw = sawOf(taggedLine(progress, CACHE_TAG), token)
    return { outcome: outcomeWords(built), saw }
  }
  const a1 = await step("check-cache-a", "a1")
  const b1 = await step("check-cache-b", "b1")
  const a2 = await step("check-cache-a", "a2")
  return [
    buildx,
    `zekno-check-cache-a's first build ${a1.outcome}, ${seenList(a1.saw)}, wrote a1`,
    `zekno-check-cache-b, the same step: ${b1.outcome}, ${sawWords(b1.saw, "a1")}`,
    `zekno-check-cache-a again: ${a2.outcome}, ${sawWords(a2.saw, "a1")}`,
  ].join("; ")
}

/** L4 observed: the image's identity, and the same pack again. */
export async function observeImageIdentity(
  run: InStandIn,
  made: Made
): Promise<string> {
  const root = "/tmp/zekno-check-image-identity"
  const started = await begin(run, made, root)
  if ("none" in started) return started.none
  const { home, base, buildx } = started
  const files = identityPack(base, newRunToken().slice(0, 12))
  const options = (work: string): Rb7Options => ({
    app: "check-identity",
    key: "k1",
    dockerfile: "Dockerfile",
    network: "default",
    work: `${root}/${work}`,
  })
  const inspect = async (name: string) =>
    digestIn(
      (await run(["docker", "image", "inspect", "--format", "{{.Id}}", name]))
        .stdout
    )
  const once = async (work: string) => {
    const iid = `${root}/${work}/iid`
    const { built, progress } = await build(
      run,
      made,
      home,
      options(work),
      files,
      ["--iidfile", iid]
    )
    const iidfile = built.built
      ? digestIn((await run(["cat", iid])).stdout)
      : undefined
    const id = built.built ? await inspect(builtName(options(work))) : undefined
    return { built, progress, iidfile, id }
  }
  const first = await once("first")
  if (!first.built.built)
    return `${buildx}; the build ${outcomeWords(first.built)}`
  const seen = identityWords({
    iidfile: first.iidfile,
    id: first.id,
    ...metadataDigests(first.built.metadata),
  })
  const second = await once("second")
  if (!second.built.built)
    return `${buildx}; the first build built: ${seen}; the same pack again ${outcomeWords(second.built)}`
  const same = (now?: string, then?: string) =>
    now === undefined
      ? "unread"
      : now === then
        ? "unchanged"
        : `changed to ${shortDigest(now)}`
  return [
    buildx,
    `the first build built: ${seen}`,
    `the same pack again built: ${cachedWords(stepsOf(second.progress))}, .Id ${same(second.id, first.id)}, the iidfile ${same(second.iidfile, first.iidfile)}`,
  ].join("; ")
}
