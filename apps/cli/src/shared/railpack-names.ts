/**
 * The plain variables a Railpack build is never given and that stop its
 * deploy (specs/016-build-from-source, pick 3 of 2026-12-01; contracts/core.md
 * CO6; contracts/cli.md CL1 and CL10, I37 and I38): a name starting
 * `RAILPACK_` or `MISE_`, in any case, which Railpack or mise may read as a
 * setting, and one starting `XDG_`, which tells mise where its own
 * configuration is (security review part 3, S3-3). Core's `isNeverGivenArg(name, "railpack")` is true for each such
 * name too (test/shared/railpack-names.test.ts holds the two together); the
 * other names it keeps from a Railpack build are left out with I16, B16 or
 * B17 by their reason (security review part 3, S3-14), and the
 * deploy goes on.
 */

/** CO6's pattern for Railpack's and mise's own names (pick 3; S3-3). */
const RAILPACK_OWN = /^(?:RAILPACK_|MISE_|XDG_)/i

/** Whether `name` is one Railpack or mise may read as a setting (I37, I38). */
export const isRailpackOwn = (name: string): boolean => RAILPACK_OWN.test(name)
