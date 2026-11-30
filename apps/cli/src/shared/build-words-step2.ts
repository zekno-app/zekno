/**
 * The words of step 2's lines that a deploy, `zekno settings` and the first
 * questions say (specs/016-build-from-source, design/lines.md part I, F2,
 * G24, H15, R12c, and its section "Written on 2026-12-01, step 2", whose
 * rows were approved as written that night; tasks T243 to T245), split from
 * build-words.ts by subject, which is near its 500 lines. Each sentence is
 * its row's, word for word, filled in with real values;
 * test/shared/build-words-step2.test.ts pins each one against lines.md. The
 * words of `zekno settings set`'s refusals of a Railpack build (G21, G49,
 * H16, I38) are settings/build-words.ts's, the doctor's rows (G40, G50)
 * ops/doctor-words.ts's, and Railpack's own run's railpack/words.ts's.
 *
 * A refusal is its two parts as one text; a command keeps its backticks,
 * which a terminal and the app drop. A question is its words without `? `
 * and `(y/N)`, which the interface draws.
 */
import type { LineOf } from "./build-lines"
import type { NotForRailpack } from "./build-lines-step2"
import { andList, count, NOTHING_SIGNED, refusal } from "./build-words"
import { megabytes } from "./sizes"

/** The first questions' end: why zekno asks at all. */
const NO_DOCKERFILE =
  "to find out how to build this folder? There is no Dockerfile here."

/** Each program as I1 names it. */
const PROGRAM: Record<LineOf<"I1">["programs"][number], string> = {
  railpack: "Railpack",
  mise: "mise",
}

/**
 * I1, in its form of 2026-12-01: what zekno would fetch, Railpack and mise,
 * or the one missing, and the size of their files together (pick 1).
 */
export const I1 = ({ programs, bytes }: LineOf<"I1">): string =>
  `Fetch ${andList(programs.map((program) => PROGRAM[program]))} (${megabytes(bytes)}) ${NO_DOCKERFILE}`

/** I2: both programs already on this machine. */
export const I2 = `Run Railpack ${NO_DOCKERFILE}`

/** I3, under I1 and I2, dim, in its form of 2026-12-01 that names mise once. */
export const I3 =
  "Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send, and Railpack runs mise, a program that looks up language versions online."

/** I8, the second question; `ignore`, it writes a `.dockerignore` too (A7's two endings). */
export const I8 = ({ ignore }: { ignore: boolean }): string =>
  `Build this folder on your server with Railpack? This writes zekno.app.json${ignore ? " and .dockerignore" : ""}.`

/** I8's first answer's detail, under `Build, port 3000` (choice I-b (B)). */
export const I8_DEFAULT_PORT = "a default: zekno sets PORT to it"

/** I15, a note: what the signature does not cover, for Railpack. */
export const I15 =
  "This signature does not cover what the build downloads while it runs, such as packages and language tools."

/** I16, a warning after its mark: a name core keeps from a Railpack build (FR-037b). */
export const I16 = ({ service, name }: LineOf<"I16">): string =>
  `The build of ${service} is not given ${name}: the builder would send it to the hosts it fetches from.`

/** Systems as I23 names them; another, as Node names it. */
const PLATFORM: Record<string, string> = { linux: "Linux", darwin: "macOS" }
const ARCH: Record<string, string> = { x64: "x86-64", arm64: "ARM64" }

/** I23: the pin has no Railpack for the system zekno runs on. */
export const I23 = ({ platform, arch }: LineOf<"I23">): string =>
  refusal(
    `This zekno has no Railpack for ${PLATFORM[platform] ?? platform} on ${ARCH[arch] ?? arch}, so it cannot plan a build here.`,
    `Add a Dockerfile to build this folder. ${NOTHING_SIGNED}`
  )

/** I26: `--fresh` with a Railpack build. */
export const I26 = ({ service }: LineOf<"I26">): string =>
  refusal(
    `${service} is built with Railpack, and this version of zekno cannot make a fresh Railpack build yet.`,
    `Deploy without --fresh, or build ${service} with a Dockerfile. ${NOTHING_SIGNED}`
  )

/** I27: more than 32 plain variables a Railpack build would be given, C14's first sentence. */
export const I27 = ({ service, count: many }: LineOf<"I27">, bound: number) =>
  refusal(
    `The build of ${service} would read ${count(many)} plain variables, over the ${bound} a build can carry.`,
    `A Railpack build reads every plain variable of ${service}. Remove some, or build ${service} with a Dockerfile. ${NOTHING_SIGNED}`
  )

/** I36's first sentence's end, and its second part's command, for each setting a Railpack build cannot take. */
const NOT_FOR_RAILPACK: Record<
  NotForRailpack,
  (service: string) => { names: string; then: string }
> = {
  network: (service) => ({
    names: "gives its build no network",
    then: `A Railpack build downloads its tools, so it needs the internet. Run \`zekno settings unset ${service}.build-network\`, or build ${service} with a Dockerfile.`,
  }),
  dockerfile: (service) => ({
    names: "also names a Dockerfile for it",
    then: `A Railpack build reads no Dockerfile. Run \`zekno settings unset ${service}.dockerfile\`, or \`zekno settings set ${service}.builder dockerfile\` to build with it.`,
  }),
  stage: (service) => ({
    names: "also names a Dockerfile stage for it",
    then: `A Railpack build reads no Dockerfile. Run \`zekno settings unset ${service}.stage\`, or \`zekno settings set ${service}.builder dockerfile\` to build with a Dockerfile.`,
  }),
}

/** I36: a Railpack service whose file sets `build.network` none, a `build.dockerfile` or a `build.stage`, the first of them. */
export function I36({ file, service, setting }: LineOf<"I36">): string {
  const { names, then } = NOT_FOR_RAILPACK[setting](service)
  return refusal(
    `${service} is built with Railpack, and ${file} ${names}.`,
    `${then} ${NOTHING_SIGNED}`
  )
}

/** The first sentence of I37 and I38 (pick 3). */
export const railpackOwnName = (name: string): string =>
  `${name} cannot be given to a Railpack build: Railpack or mise may read it as a setting.`

/** I37: a plain variable named `RAILPACK_…` or `MISE_…` of a Railpack build, before signing. */
export const I37 = ({ service, name }: LineOf<"I37">): string =>
  refusal(
    railpackOwnName(name),
    `Take it off ${service}'s plain variables, or build ${service} with a Dockerfile. ${NOTHING_SIGNED}`
  )

/** I39: the server's Docker does not use the containerd image store, as `builder` says (pick 7). */
export const I39 = ({ server, service }: LineOf<"I39">): string =>
  refusal(
    `${server}'s Docker does not use the containerd image store, and a Railpack build needs it.`,
    `Build ${service} with a Dockerfile, which works as ${server} is, or read how to turn that store on at https://www.zekno.dev/docs/building#docker-on-the-server. ${NOTHING_SIGNED}`
  )

/** H15: a Railpack build that names a build secret. */
export const H15 = ({ service, secret }: LineOf<"H15">): string =>
  refusal(
    `${service} is built with Railpack, and this version of zekno cannot give a Railpack build a secret yet.`,
    `Take ${secret} off ${service}'s build secrets, or build ${service} with a Dockerfile. ${NOTHING_SIGNED}`
  )

/** F2: a Railpack build to a runner of step 1, in F1's pattern. */
export const F2 = ({ server, version }: LineOf<"F2">): string =>
  refusal(
    `The runner on ${server} is version ${version}, too old to build with Railpack.`,
    `Run \`zekno server update ${server}\`, then run \`zekno deploy\` again. ${NOTHING_SIGNED}`
  )

/** R12c: the runner's `no_containerd_store`, in R12's and R13's pattern (pick 7). */
export const R12c = `The server's Docker does not use the containerd image store, so it cannot build with Railpack. Nothing of this deploy ran. A Dockerfile build still works there; zekno doctor --builds says what to change.`

/** G24: `zekno settings plan` for a service built from a Dockerfile, or one that runs an image. */
export const G24 = ({ service, image }: LineOf<"G24">): string =>
  image === true
    ? `${service} runs an image, so it has no Railpack plan.`
    : `${service} is built from a Dockerfile, so it has no Railpack plan.`
