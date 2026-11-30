/**
 * Whether an image Railpack built from `node-railpack` holds its server and
 * answers on 8080 (specs/016-build-from-source, T219; checks R1 and R2).
 * One script in the stand-in: a container is made from the image, the app's
 * file is looked for with `docker cp` before it starts, the container is
 * started on Docker's default network, and `curl` asks its address on 8080
 * every half second for 30 seconds; its last lines are read, and it is
 * removed. Nothing is published on the stand-in's ports. Where the image
 * keeps the app is Railpack's `/app` (the plan's own paths, `/app/node_modules`).
 */
import type { Answer } from "../host/host-docker"

export const APP_CONTAINER = "zekno-check-railpack-app"
/** The fixture's server, where Railpack's image keeps the app. */
export const APP_FILE = "/app/server.js"
export const APP_PORT = 8080
/** What the fixture's server answers. */
export const APP_ANSWER = "node-railpack"

/** `$1` the container's name, `$2` the image. Every line it prints starts with what it says. */
export const ANSWER_SCRIPT = [
  "set -u",
  "name=$1; image=$2",
  'docker rm --force "$name" > /dev/null 2>&1 || :',
  'if ! out=$(docker create --name "$name" --label zekno.check=railpack-app "$image" 2>&1); then',
  '  printf "not created: %s\\n" "$(printf "%s" "$out" | head -n 1)"; exit 0',
  "fi",
  `if docker cp "$name:${APP_FILE}" - > /dev/null 2>&1; then echo "file: present"; else echo "file: absent"; fi`,
  'if ! out=$(docker start "$name" 2>&1); then',
  '  printf "not started: %s\\n" "$(printf "%s" "$out" | head -n 1)"',
  "else",
  "  ip=$(docker inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' \"$name\")",
  '  said=""; i=0',
  '  while [ "$i" -lt 60 ]; do',
  `    if body=$(curl --silent --fail --max-time 2 "http://$ip:${APP_PORT}/" 2> /dev/null); then said="answer: $body"; break; fi`,
  '    if [ "$(docker inspect --format \'{{.State.Running}}\' "$name")" != true ]; then',
  '      said="stopped: exit $(docker inspect --format \'{{.State.ExitCode}}\' "$name")"; break',
  "    fi",
  "    i=$((i + 1)); sleep 0.5",
  "  done",
  '  if [ -z "$said" ]; then said="no answer"; fi',
  '  printf "%s\\n" "$said"',
  "fi",
  'docker logs --tail 3 "$name" 2>&1 | sed "s/^/log: /"',
  'docker rm --force "$name" > /dev/null 2>&1 || :',
].join("\n")

/** The command that runs the script for `image`. */
export function answerCommand(image: string): string[] {
  return ["sh", "-c", ANSWER_SCRIPT, "sh", APP_CONTAINER, image]
}

export type AppSeen = {
  /** Whether `docker cp` found the app's file in the image; undefined when no container was made. */
  readonly file: boolean | undefined
  /** Whether the app answered on 8080 with the fixture's words. */
  readonly answered: boolean
  readonly words: string
}

const cut = (text: string, most = 200) =>
  text.length > most ? `${text.slice(0, most - 1)}…` : text

/**
 * What R1's copy shows of FR-049: a `.dockerignore` naming the app's file,
 * and deny-all `.rego` files, in the code folder. `copy` is that build;
 * `file`, whether the app's file was in its image, or in the image of the
 * copy with the `.dockerignore` alone when the first did not build.
 */
export function ignoreFilesWords(
  copy: { readonly built: boolean; readonly error?: string },
  file: boolean | undefined
): string {
  const rego = copy.built
    ? "the .rego files not applied"
    : /\bpolic(?:y|ies)\b/i.test(copy.error ?? "")
      ? "a .rego file applied (the build stopped on a policy)"
      : "the .rego files' effect not known (not built for another reason)"
  const ignore =
    file === undefined
      ? "the .dockerignore's effect not known (no image to look in)"
      : file
        ? "the .dockerignore not applied"
        : "the .dockerignore applied"
  return `${ignore}, ${rego}`
}

/** What the script printed, read. */
export function appSeen(answer: Answer): AppSeen {
  const lines = answer.stdout.split("\n").filter((line) => line !== "")
  const said = (word: string) =>
    lines.find((line) => line.startsWith(`${word}: `))?.slice(word.length + 2)
  const logs = lines
    .filter((line) => line.startsWith("log: "))
    .map((line) => line.slice(5))
  const notMade = said("not created")
  if (notMade !== undefined)
    return {
      file: undefined,
      answered: false,
      words: `no container made from the image: ${cut(notMade)}`,
    }
  const fileWord = said("file")
  const file =
    fileWord === "present" ? true : fileWord === "absent" ? false : undefined
  const where =
    file === undefined
      ? `${APP_FILE} not looked for (exit ${answer.code})`
      : `${APP_FILE} ${file ? "in" : "not in"} the image`
  const body = said("answer")
  const answered = body?.trim() === APP_ANSWER
  const tail =
    logs.length > 0 ? `; its last lines: ${cut(logs.join(" / "))}` : ""
  const run =
    body !== undefined
      ? `answered on ${APP_PORT}: ${cut(body.trim())}`
      : said("not started") !== undefined
        ? `not started: ${cut(said("not started")!)}${tail}`
        : said("stopped") !== undefined
          ? `no answer on ${APP_PORT}, the app stopped (${said("stopped")})${tail}`
          : `no answer on ${APP_PORT} within 30 s${tail}`
  return { file, answered, words: `${where}; ${run}` }
}
