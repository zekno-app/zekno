/**
 * zekno's own files in a folder sent (specs/016-build-from-source,
 * contracts/cli.md CL2, "Entries"; SC-004): the settings file a deploy
 * reads, the zekno.json beside it, and the zekno.json in use where the
 * command runs. They are not the app's code, so pass 1 never sends them
 * (`pack/walk.ts`): a change to a setting that is not a build's then leaves
 * the pack, and the key, as they were.
 *
 * Each is given by its real path, which the walk compares with the path it
 * found an entry at, so a link or another spelling of the path names the
 * same file.
 */
import { realpathSync } from "node:fs"
import { basename, dirname, join } from "node:path"

import { findProject, listsExactly, PROJECT_FILE } from "../project/file"

/** A file's real path; when it is not there yet, its folder's real path with its name; undefined when neither is found. */
function realOf(path: string): string | undefined {
  try {
    return realpathSync(path)
  } catch {
    try {
      return join(realpathSync(dirname(path)), basename(path))
    } catch {
      return undefined
    }
  }
}

/** The zekno.json in `folder`, when the folder lists one under exactly that name. */
function besideIn(folder: string): string | undefined {
  try {
    return listsExactly(folder, PROJECT_FILE)
      ? join(folder, PROJECT_FILE)
      : undefined
  } catch {
    return undefined
  }
}

/** The zekno.json in use in `cwd`, as `findProject` finds it. One it cannot read stops the command elsewhere. */
function inUseFrom(cwd: string): string | undefined {
  try {
    return findProject(cwd)?.path
  } catch {
    return undefined
  }
}

/**
 * The real paths of zekno's own files for a deploy run in `cwd` whose
 * settings file is `settings` (it may not be written yet, as at a first
 * deploy): that file, the zekno.json beside it, and the zekno.json in use in
 * `cwd`, each once.
 */
export function ownFiles(settings: string, cwd: string): string[] {
  const paths = [settings, besideIn(dirname(settings)), inUseFrom(cwd)]
  const real = paths.flatMap((path) => {
    const found = path === undefined ? undefined : realOf(path)
    return found === undefined ? [] : [found]
  })
  return [...new Set(real)]
}
