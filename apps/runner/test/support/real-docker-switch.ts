/**
 * The switch of the tests that reach this machine's real Docker
 * (specs/016-build-from-source, tasks.md, open notes, "Tests that reach the
 * Mac's Docker"). Such a test runs only when ZEKNO_REAL_DOCKER is exactly
 * "1". Without it, the test prints one line that names the switch and skips,
 * and no process is started, not even `docker info`. With it, the test
 * decides as it did before the switch: it still skips, with its own line,
 * when Docker does not answer.
 *
 * GitHub's check sets the switch on the steps that run the tests
 * (.github/workflows/pull-request-checks.yml), and turbo.json lets it reach
 * the `test` task. apps/cli has the same switch in its own copy. The Linux
 * checks have their own gate (support/linux-server/gate.ts).
 */

/** The switch's name. */
export const SWITCH = "ZEKNO_REAL_DOCKER"

/** The environment the switch is read from. */
export type Env = Readonly<Record<string, string | undefined>>

/** Whether the switch is on: exactly "1", nothing else. */
export function switchedOn(env: Env = process.env): boolean {
  return env[SWITCH] === "1"
}

/** The one line a test prints when it skips for want of the switch. */
export function offLine(what: string): string {
  if (what === "" || /[\r\n]/.test(what))
    throw new Error("a skip line names its tests in one line")
  return `Skipping ${what}: it runs only with ${SWITCH}=1.`
}

/**
 * Whether the tests of `what` may reach a real Docker. Without the switch it
 * prints `offLine(what)` and gives false, and `look` is never called, so no
 * process starts. With it, it gives what `look` gives: the test's own look
 * at Docker, which prints the test's own line when Docker does not answer.
 */
export async function realDocker(
  what: string,
  look: () => boolean | Promise<boolean>,
  {
    env = process.env,
    say = console.log,
  }: { env?: Env; say?: (line: string) => void } = {}
): Promise<boolean> {
  const off = offLine(what)
  if (!switchedOn(env)) {
    say(off)
    return false
  }
  return await look()
}
