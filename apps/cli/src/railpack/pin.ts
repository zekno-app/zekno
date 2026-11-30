/**
 * The pin this zekno carries (specs/016-build-from-source, contracts/cli.md
 * CL10, "The pin"; data-model.md, "The Railpack plan and pins"; FR-051,
 * FR-057): `railpack-release.json`, read once by the strict reader of
 * release.ts, as version/runner-release.ts reads the runner's.
 * test/railpack/release-file.test.ts holds that the committed file reads; the
 * values come from it and never from a download.
 */
import pin from "./railpack-release.json"
import { RailpackReleaseSchema, type RailpackRelease } from "./release"

export const RAILPACK_PIN: RailpackRelease = RailpackReleaseSchema.parse(pin)
