/**
 * A runner in the stand-in for a Railpack check (specs/016-build-from-
 * source, T246): `throughRunner`'s world, and around it the images of
 * Railpack the runner's builds put in the image store (its frontend, its
 * builder and runtime images), which were not there before and are removed
 * after, as the R checks of T219 and T220 removed theirs. The world's own
 * removal compares the stand-in's lists before and after; the lines it gives
 * for those images are left out once the images are gone.
 *
 *   const seen = await throughRailpack(run, { root, apps }, async (world) => {
 *     const sent = await deployRailpack(world, "check-rp-x", files, { plan })
 *     return { result: sent.result }
 *   })
 */
import type { InStandIn } from "../build-runs/rb7"
import { railpackImages } from "../railpack-inputs/rb8"
import { removeImages } from "../build-runs/rb7"
import {
  type RailpackInput,
  runnerWorld,
  type RunnerWorld,
  type WorldInput,
} from "../through-runner/world"
import type { PackFile } from "../../code-packs"

/** A line of the world's removal that names one of Railpack's images in the lists. */
const RAILPACK_LINE = /^images: [+-] ghcr\.io\/railwayapp\//

/** Of the world's removal lines, those that do not name a Railpack image, once none of them is left. */
export function leftBesides(
  left: readonly string[],
  stillThere: readonly string[]
): string[] {
  return stillThere.length > 0
    ? [...left]
    : left.filter((line) => !RAILPACK_LINE.test(line))
}

/**
 * `throughRunner` for Railpack builds: sets the world up, runs `observe`,
 * removes what the world made, then the Railpack images that came with it;
 * fails with `observe`'s error, or with what stayed.
 */
export async function throughRailpack<T>(
  run: InStandIn,
  input: WorldInput,
  observe: (world: RunnerWorld) => Promise<T>
): Promise<T> {
  const world = runnerWorld(run, input)
  let before: string[] | undefined
  let seen: { value: T } | undefined
  let failure: { error: unknown } | undefined
  try {
    before = await railpackImages(run)
    await world.setUp()
    seen = { value: await observe(world) }
  } catch (error) {
    failure = { error }
  }
  const left = await world.cleanUp()
  let still: string[] = []
  if (before !== undefined) {
    const was = before
    const pulled = (await railpackImages(run)).filter(
      (ref) => !was.includes(ref)
    )
    still = await removeImages(run, pulled)
  }
  if (failure !== undefined) throw failure.error
  const stayed = [...leftBesides(left, still), ...still]
  if (stayed.length > 0)
    throw new Error(`${input.root} left in the stand-in: ${stayed.join("; ")}`)
  return seen!.value
}

/** A deploy of `app` with one Railpack build of `files` and `railpack`'s plan, on a session of its own. */
export function deployRailpack(
  world: RunnerWorld,
  app: string,
  files: readonly PackFile[],
  railpack: RailpackInput,
  options: {
    readonly prefix?: readonly string[]
    readonly values?: Readonly<Record<string, string>>
    readonly send?: boolean
  } = {}
) {
  return world.deployWith(
    app,
    {
      builds: [{ files, railpack }],
      ...(options.values === undefined ? {} : { values: options.values }),
    },
    {
      ...(options.prefix === undefined ? {} : { prefix: options.prefix }),
      ...(options.send === undefined ? {} : { send: options.send }),
    }
  )
}
