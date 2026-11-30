/**
 * What the Railpack checks expect of the runner on a leg of the stand-in
 * (specs/016-build-from-source, T246; research/step2-decisions.md, pick 7;
 * results/step2-mac.md). Pure.
 *
 * On the overlay2 store every Railpack build of T221 failed at once, the
 * builder saying `requested experimental feature mergeop has been disabled
 * on the build server: only enabled with containerd image store backend`.
 * So the runner refuses a Railpack build there before the number
 * (`no_containerd_store`), and a check asserts that refusal where it would
 * assert a build. A check that drives the builder itself (R2, R4) asserts
 * on overlay2 the builder's own error as T221 recorded it.
 *
 *   railpackOn("containerd")   // { builds: true }
 *   railpackOn("overlay2")     // { builds: false, reason: "no_containerd_store" }
 *   refusalFaults(result, "pack_mismatch")   // [] when refused so, with no number
 */

/** The image store on which the builder gives Railpack's frontend what it needs. */
export const RAILPACK_STORE = "containerd"

/** The builder's error for a Railpack build on another store, as T221 recorded it. */
export const MERGEOP_ERROR = /mergeop[\s\S]*containerd image store/

export type Expected =
  | { readonly builds: true }
  | { readonly builds: false; readonly reason: "no_containerd_store" }

/** What a Railpack build through the runner meets on `store`; a store not known throws. */
export function railpackOn(store: string): Expected {
  if (store === RAILPACK_STORE) return { builds: true }
  if (store === "overlay2")
    return { builds: false, reason: "no_containerd_store" }
  throw new Error(
    `the store of this leg is ${JSON.stringify(store)}, neither containerd nor overlay2, so what the runner answers is not known`
  )
}

/** A deploy's last result in a record's words: `started, deploy 2` or `refused: <reason>`. */
export function resultWords(result: Record<string, unknown>): string {
  if (result.outcome === "started")
    return `started, deploy ${String(result.sequence)}`
  if (result.outcome === "refused") return `refused: ${String(result.reason)}`
  return JSON.stringify(result)
}

/**
 * What differs from a refusal with `reason` before the number: an outcome
 * other than `refused`, another reason, or a number in the answer. Empty
 * when the result is that refusal.
 */
export function refusalFaults(
  result: Record<string, unknown>,
  reason: string
): string[] {
  const faults: string[] = []
  if (result.outcome !== "refused")
    faults.push(`answered ${resultWords(result)}, not refused: ${reason}`)
  else if (result.reason !== reason)
    faults.push(`refused with ${String(result.reason)}, not ${reason}`)
  if ("sequence" in result)
    faults.push(`its answer names deploy ${String(result.sequence)}`)
  return faults
}

/** What differs from a deploy of `app` that started as deploy `sequence`. Empty when it did. */
export function startedFaults(
  result: Record<string, unknown>,
  app: string,
  sequence: number
): string[] {
  if (
    result.outcome === "started" &&
    result.app === app &&
    result.sequence === sequence
  )
    return []
  return [
    `${app} answered ${resultWords(result)}, not started as deploy ${sequence}`,
  ]
}
