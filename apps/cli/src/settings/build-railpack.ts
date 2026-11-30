/**
 * What `zekno settings set` refuses of a Railpack build (specs/016-build-from-source,
 * step 2; contracts/cli.md CL1, "Values refused by set"; tasks T239), each
 * by its row, exit status 2: G21 for no network, G49 for a Dockerfile or a
 * stage, H16 for a build secret, and I38 for a plain variable named
 * `RAILPACK_…` or `MISE_…`, in any case (pick 3). What a file already holds
 * is read, and stops the deploy instead (I36, H15, I37). build-values.ts and
 * change.ts ask here; the words are settings/build-words.ts's (T243, T245).
 */
import { sanitize } from "../server/sanitize"
import type { LineOf } from "../shared/build-lines"
import { isRailpackOwn } from "../shared/railpack-names"
import type { BuildSettingName } from "./build-faults"
import { DEFAULT_DOCKERFILE } from "./build-shape"
import { builderShown } from "./build-words"
import type { BuildSettings, ServiceSettings } from "./types"

/** The lines a Railpack build refuses at `set`. */
export type RailpackRefused = LineOf<"G21" | "G49" | "H16" | "I38">

/** What G12 and G13 say a build is made from: its Dockerfile, or `Railpack` as G10 reads the builder. */
export const builtFrom = (build: BuildSettings): string =>
  build.builder === "railpack"
    ? builderShown("railpack")
    : sanitize(build.dockerfile ?? DEFAULT_DOCKERFILE)

/**
 * A value of the Build section a Railpack build cannot take: G21 for
 * `build-network none`, G49 for a Dockerfile or a stage, H16 for build
 * secrets. Undefined for a Dockerfile build, and for any other value.
 */
export function railpackLine(
  service: string,
  build: BuildSettings,
  key: BuildSettingName,
  value: string
): RailpackRefused | undefined {
  if (build.builder !== "railpack") return undefined
  if (key === "build-network" && value === "none") return { id: "G21", service }
  if (key === "dockerfile" || key === "stage")
    return { id: "G49", service, setting: key }
  if (key === "build-secrets") return { id: "H16", service }
  return undefined
}

/** I38: a plain variable named `RAILPACK_…` or `MISE_…` set on a Railpack service; undefined for any other. */
export const railpackPlainLine = (
  service: string,
  settings: ServiceSettings,
  name: string
): LineOf<"I38"> | undefined =>
  settings.build?.builder === "railpack" && isRailpackOwn(name)
    ? { id: "I38", service, name }
    : undefined
