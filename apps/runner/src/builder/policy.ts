/**
 * A build's source policy (specs/016-build-from-source, contracts/runner.md
 * RB7 "The source policy", "Names and paths the runner uses"; item 17 (c),
 * as check L9 settled it on 2026-11-28; FR-031a).
 *
 * Images the runner built are named `zekno.invalid/<app>:<key>`. A build
 * must never use one of them as a base, by `FROM` or behind another image's
 * `ONBUILD`, since the image of another app or an older deploy would then
 * reach this build. Before each build the runner writes into that build's
 * work folder, outside the pack, a policy with one rule: deny every
 * `docker-image://zekno.invalid/*` source, matched as a wildcard. The client
 * reads it from `EXPERIMENTAL_BUILDKIT_SOURCE_POLICY` (`args.ts`,
 * `buildEnv`). buildx's own `--policy` option cannot carry it: buildx reads
 * that file from the context folder, and a pack on standard input has none.
 *
 * The text is the one check L9 ran at the floor and the newest, on both
 * stores (`test/support/linux-server/checks/materials.ts`): the action is a
 * number, 1 for DENY, which both of buildx's readers of the file take, and
 * the selector's match type is left at its default, 0 for a wildcard. The
 * materials check of `metadata.ts` (item 17 (a)) still fails a build the
 * policy let through.
 *
 *   const policy = writeSourcePolicy(work)   // <work>/source-policy.json
 */
import { closeSync, fchmodSync, openSync, writeFileSync } from "node:fs"
import { isAbsolute, join } from "node:path"

/** The variable the build client reads its source policy's path from. */
export const SOURCE_POLICY_VARIABLE = "EXPERIMENTAL_BUILDKIT_SOURCE_POLICY"

/** The policy file's name in the build's work folder. */
export const SOURCE_POLICY_FILE = "source-policy.json"

/** The policy: DENY (1) of every image under `zekno.invalid/`, as a wildcard. */
export const SOURCE_POLICY = `${JSON.stringify(
  {
    rules: [
      {
        action: 1,
        selector: { identifier: "docker-image://zekno.invalid/*" },
      },
    ],
  },
  null,
  2
)}\n`

/**
 * Writes the source policy into the build's work folder `work` (an absolute
 * path, made by `workFolder`), mode 600, opened exclusive so a file or a
 * link already at its name is never written through, and gives its path.
 * Throws for a relative folder, and when the file cannot be made.
 */
export function writeSourcePolicy(work: string): string {
  if (!isAbsolute(work))
    throw new Error("A build's work folder is an absolute path.")
  const path = join(work, SOURCE_POLICY_FILE)
  const handle = openSync(path, "wx", 0o600)
  try {
    // The process's umask could have taken bits off; 600 whatever it was.
    fchmodSync(handle, 0o600)
    writeFileSync(handle, SOURCE_POLICY)
  } finally {
    closeSync(handle)
  }
  return path
}
