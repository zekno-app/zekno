/**
 * Check L8 through the runner (specs/016-build-from-source, T162; FR-036,
 * plan items 3 (a) and 13): the runner's Docker configuration, the
 * check's own folder that stands in for the server's, logged in to the
 * check's registry and given `proxies.default` with marker values; the
 * pack FROM the registry's private base; and the step's environment read
 * back from the deploy's build lines. Pure but for `withDockerConfig`,
 * which wraps the stand-in's calls. `client-config.ts` holds the markers,
 * the login and the reading of the environment.
 *
 *   const asRunner = withDockerConfig(run, world.places.docker)
 *   await asRunner(loginArgs(user, REGISTRY), { stdin: { text: password } })
 *   const output = stepOutputOf(sent.lines)
 *   proxyFindings(output, linesBetween(output, ENV_BEGIN, ENV_END)!, markers)
 */
import { file, type PackFile } from "../../code-packs"
import type { InStandIn } from "../build-runs/rb7"
import { checkFolder } from "../build-runs/rb7-args"
import { proxyDockerfile } from "./client-config"
import { stepText, withKeepRunning } from "./reuse-runner"

/** `run`, each call with `DOCKER_CONFIG` set to `folder`, a folder of the check's: the runner's Docker configuration. */
export function withDockerConfig(run: InStandIn, folder: string): InStandIn {
  const config = `DOCKER_CONFIG=${checkFolder(folder, "the Docker configuration")}`
  return (args, options) => run(["env", config, ...args], options)
}

/** The runner's `config.json` in that folder. */
export const configIn = (folder: string): string =>
  `${checkFolder(folder, "the Docker configuration")}/config.json`

/** L8's pack: `proxyDockerfile` from the private base, kept running once the runner starts it. */
export function proxyFiles(base: string, token: string): PackFile[] {
  return [file("Dockerfile", withKeepRunning(proxyDockerfile(base, token)))]
}

/**
 * What the steps printed, from a deploy's build lines in the plain form
 * (`#7 0.214 HOME=/root`): each line's text after its number and time, a
 * line a line. A vertex's own name line is kept too; it never is a line
 * the step printed whole.
 */
export function stepOutputOf(lines: readonly string[]): string {
  return lines
    .map(stepText)
    .filter((text): text is string => text !== undefined)
    .join("\n")
}
