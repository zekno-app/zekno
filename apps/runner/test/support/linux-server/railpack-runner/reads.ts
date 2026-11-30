/**
 * What the Railpack checks read in the stand-in after a deploy through the
 * runner (specs/016-build-from-source, T246): what the app answers on 8080
 * at its container's address, a file of its running container, what is left
 * in the runner's work folders' parent (RB8: each build's folder is deleted
 * when it ends), the image store Docker says it uses, and what a file of
 * the check's holds. Every call runs in the stand-in through `inStandIn`.
 */
import type { InStandIn } from "../build-runs/rb7"
import { firstLine } from "../host/host-lists"
import { UNPACKED } from "../../real-build"
import { appContainer } from "../through-runner/calls"

/** The port the Railpack apps of the checks listen on. */
export const APP_PORT = 8080

/** The first IPv4 address among `inspect`'s words. */
export const addressIn = (text: string): string | undefined =>
  text.split(/\s+/).find((word) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(word))

/**
 * What `app`'s one running container of `web` answers on 8080 at its
 * address, asked every second for up to `tries` seconds while it gives no
 * answer: the body, or `(no answer: ...)` with the last reason.
 */
export async function answerOf(
  run: InStandIn,
  app: string,
  tries = 30
): Promise<string> {
  const container = await appContainer(run, app)
  const inspect = await run([
    ...["docker", "inspect", "--format"],
    "{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}",
    container,
  ])
  const address = addressIn(inspect.stdout)
  if (address === undefined)
    return `(no answer: the container has no address; ${firstLine(inspect)})`
  let last = ""
  for (let at = 0; at < tries; at++) {
    const answer = await run([
      ...["curl", "--silent", "--show-error", "--max-time", "2"],
      `http://${address}:${APP_PORT}/`,
    ])
    if (answer.code === 0) return answer.stdout
    last = firstLine(answer)
    await Bun.sleep(1000)
  }
  return `(no answer: ${last})`
}

/** The text of `path` in `app`'s running container of `web`, or undefined when it has none. */
export async function fileOf(
  run: InStandIn,
  app: string,
  path: string
): Promise<string | undefined> {
  if (!/^\/[A-Za-z0-9._/-]+$/.test(path) || path.split("/").includes(".."))
    throw new Error(`${JSON.stringify(path)} is not a plain absolute path`)
  const container = await appContainer(run, app)
  const answer = await run(["docker", "exec", container, "cat", path])
  return answer.code === 0 ? answer.stdout : undefined
}

/** The names in the runner's work folders' parent now: none once every build's folder is gone. */
export async function unpackedNow(run: InStandIn): Promise<string[]> {
  const answer = await run([
    "sh",
    "-c",
    'if [ -d "$1" ]; then ls -A "$1"; fi',
    "sh",
    UNPACKED,
  ])
  if (answer.code !== 0)
    throw new Error(`${UNPACKED} could not be listed: ${firstLine(answer)}`)
  return answer.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
}

/** What Docker says of its storage driver (`DriverStatus`), for a record: the runner reads its image store from it (RB5). */
export async function storeSaid(run: InStandIn): Promise<string> {
  const answer = await run([
    ...["docker", "info", "--format", "{{json .DriverStatus}}"],
  ])
  return answer.code === 0
    ? answer.stdout.trim()
    : `docker info failed: ${firstLine(answer)}`
}

/** A file of the check's folder, or empty when it is not there. */
export async function textOf(run: InStandIn, path: string): Promise<string> {
  const answer = await run([
    "sh",
    "-c",
    'if [ -f "$1" ]; then cat "$1"; fi',
    "sh",
    path,
  ])
  if (answer.code !== 0)
    throw new Error(`${path} could not be read: ${firstLine(answer)}`)
  return answer.stdout
}

/** Writes each script in the stand-in with mode 755, making its folder. */
export async function placeScripts(
  run: InStandIn,
  scripts: readonly { readonly path: string; readonly text: string }[]
): Promise<void> {
  for (const script of scripts) {
    const answer = await run(
      [
        "sh",
        "-c",
        'mkdir -p "$(dirname "$1")" && cat > "$1" && chmod 755 "$1"',
        "sh",
        script.path,
      ],
      { stdin: { text: script.text } }
    )
    if (answer.code !== 0)
      throw new Error(
        `${script.path} could not be written: ${firstLine(answer)}`
      )
  }
}
