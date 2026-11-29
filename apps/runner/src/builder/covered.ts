/**
 * The newest Docker the Linux check covered for a build with secrets
 * (specs/016-build-from-source, contracts/runner.md RB5 last bullet; core.md
 * CO10 `docker_unchecked`, CO12 `covered`; plan item 12 (i); FR-037d).
 *
 * A step built with a named secret is kept from other builds by the salt
 * host of item 12 (a) (`args.ts`), which rests on BuildKit putting
 * `--add-host` in its cache key, something Docker does not document. Check
 * L15 showed it on 2026-11-28 at the floor and at the newest engine, on both
 * image stores. On a newer Docker it is not known, so a build with secrets
 * there is refused before the number (`canBuild` in `facts.ts`), and
 * `builder` sends these versions so zekno can stop before signing.
 *
 * Raised only with a passing check: `test/builder/covered.test.ts` holds
 * this value to the `newest` leg of the stand-in's `pins.json`, where L12 to
 * L15 run.
 */

/** Docker Engine 29.10.1 with buildx 0.39.1: the newest leg check L15 passed on (2026-11-28). */
export const COVERED: Readonly<{ engine: string; buildx: string }> =
  Object.freeze({ engine: "29.10.1", buildx: "0.39.1" })
