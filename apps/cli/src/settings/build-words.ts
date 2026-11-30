/**
 * The words of the settings file of a build (specs/016-build-from-source,
 * design/lines.md parts A, C, F and G; contracts/cli.md CL1, CL6; tasks
 * T140, T142, T146, T152): the first deploy in a folder with a Dockerfile
 * and `zekno settings init` there (A1, A3, A4, A7 to A12, A14, A15, A18,
 * G25), a Dockerfile the settings name that is not there or not named among
 * several (C20, C21a), a root that is or holds the home folder (C21b), the
 * faults of a build's settings read from the file in today's form (C22 to
 * C29), the Railpack builder named to a zekno of step 1 (F5), and the Build
 * section's rows, change lines and refusals (G1 to G8, G10, G12, G13,
 * G16 to G20; G7 and G18's step-1b form, T200), and the notes of `zekno
 * settings compose` (G22, T153; its step-1b note, T204). Step 1b's faults
 * of the build secrets: C31 read from the file, H14 at `set` (T203). Step
 * 2's refusals of `set` for a Railpack build: G21, G49, H16 and I38 (T243,
 * T245), and G20's step-2 builder rule. Each
 * sentence is its row's, word for word, filled in with real values;
 * test/settings/build-words.test.ts, build-setting-words.test.ts,
 * build-compose-words.test.ts and test/shared/build-secrets-words.test.ts
 * pin each one against lines.md.
 *
 * A name in a sentence passed its rule; a path is cleaned where the line was
 * made. A11, the port asked, is today's `settingWords("port")`, and A13,
 * A16 and A17 are today's lines, said where they are said today.
 */
import type { LineOf } from "../shared/build-lines"
import { andList, NOTHING_SIGNED, refusal } from "../shared/build-words"
import { railpackOwnName } from "../shared/build-words-step2"
import { limitWords } from "../shared/start-limit"
import type { BuildSettingName } from "./build-faults"
import { DEFAULT_DOCKERFILE, DEFAULT_TIMEOUT } from "./build-shape"
import { notSettings, SV7 } from "./fault-words"
import { portShown } from "./setting-words"
import type { BuildSettings } from "./types"
import { CS17, IN3 } from "./words"

// A. The first deploy in a folder with a Dockerfile and no settings file.

/** A1, a note before the block. */
export const A1 =
  "This folder has a Dockerfile, and no zekno.app.json or compose.yaml."

/** A row as `zekno settings` draws it: its section on the section's first row, its label, its value. */
export type SettingsWordsRow = { section: string; label: string; value: string }

/**
 * A3: the block of the settings file the first deploy would write, its title
 * and the rows `zekno settings` will show for its service: `root`, the
 * builder and the Dockerfile, and the port when it has one.
 */
export function A3(
  service: string,
  dockerfile: string | null,
  port: number | null
): { title: string; service: string; rows: SettingsWordsRow[] } {
  // Step 2 (I8): a Railpack build's Build rows read `builder  Railpack`, with no Dockerfile.
  const rows: SettingsWordsRow[] = [
    { section: "Source", label: "root", value: "." },
    ...(dockerfile === null
      ? [{ section: "Build", label: "builder", value: "Railpack" } as const]
      : [
          { section: "Build", label: "builder", value: "Dockerfile" } as const,
          { section: "", label: "dockerfile", value: dockerfile } as const,
        ]),
  ]
  if (port !== null)
    rows.push({ section: "Networking", label: "port", value: portShown(port) })
  return { title: "Writes zekno.app.json", service, rows }
}

/** A4, a note under A3: the service is given `PORT`. */
export const A4 = ({ service, port }: LineOf<"A4">): string =>
  `${service} is given PORT=${port}, to match its port.`

/** A7, the question; A18 asks it word for word. `ignore`: it writes a `.dockerignore` too. */
export const A7 = ({ ignore }: { ignore: boolean }): string =>
  `Build this folder on your server? This writes zekno.app.json${ignore ? " and .dockerignore" : ""}.`

/** One answer of A7: its label, and its detail drawn dim. */
export type AnswerWords = { label: string; detail?: string }

/** A8's answers, the Dockerfile naming `port`. */
export const A8 = (port: number) =>
  ({
    port: {
      label: `Build, port ${port}`,
      detail: "the port the Dockerfile names",
    },
    another: { label: "Build, another port" },
    none: {
      label: "Build, no port",
      detail: "for a worker that nothing reaches",
    },
    no: { label: "Don't build", detail: "nothing is written" },
  }) satisfies Record<string, AnswerWords>

/** A9's answers, the Dockerfile naming no port. */
export const A9 = {
  port: { label: "Build, with a port" },
  none: {
    label: "Build, no port",
    detail: "for a worker that nothing reaches",
  },
  no: { label: "Don't build", detail: "nothing is written" },
} satisfies Record<string, AnswerWords>

/** A10: what the answer leaves, `✔ Build  port 3000` or `✔ Build  no port`. */
export const A10 = ({ port }: LineOf<"A10">) => ({
  collapsed: "Build",
  label: port === null ? "no port" : `port ${port}`,
})

/** A12: the files written, after `✔`. */
export const A12 = ({ ignore }: LineOf<"A12">): string =>
  `Written zekno.app.json${ignore ? " and .dockerignore" : ""}`

/**
 * G25: what `zekno settings init` says once it wrote a built service, in
 * IN3's pattern (`✔ Written zekno.app.json  Run zekno deploy to use it.`),
 * its text in A12's words and IN3's dim detail after it.
 */
export const G25 = ({ ignore }: LineOf<"G25">) => ({
  text: A12({ id: "A12", ignore }),
  detail: IN3.detail,
})

/** A14: which Dockerfile, its rows the paths, each with the port it names when it names one. */
export const A14 = {
  question: "Build from which Dockerfile?",
  detail: (port: number | null): string | undefined =>
    port === null ? undefined : `names port ${port}`,
}

/** A15: what A14 leaves, `✔ Dockerfile  Dockerfile.dev`. */
export const A15_COLLAPSED = "Dockerfile"

/** A18's last answer, in place of `Don't build` at `zekno settings init`. */
export const A18_IMAGE: AnswerWords = {
  label: "Run an image instead",
  detail: "asks for its name",
}

// C. Stops before signing, and the faults of the settings file.

/** C20: the Dockerfile `build.dockerfile` names is not there. */
export const C20 = ({
  file,
  service,
  dockerfile,
  folder,
}: LineOf<"C20">): string =>
  refusal(
    `${file} names ${dockerfile}, and there is no such file in ${folder}.`,
    `Set the Dockerfile with \`zekno settings set ${service}.dockerfile <path>\`. ${NOTHING_SIGNED}`
  )

/** The place and the rule of each fault of a build's settings, said after `<file> could not be read as settings.` */
export function faultOf(
  line: LineOf<"C22" | "C23" | "C24" | "C25" | "C26" | "C27" | "C28" | "C29">
): { place: string; rule: string } {
  const { service } = line
  switch (line.id) {
    case "C22":
      return {
        place: `${service}, source.root`,
        rule: line.repository
          ? `use a folder inside the git repository that holds ${line.file}.`
          : `use the folder of ${line.file} or one inside it.`,
      }
    case "C23":
      return {
        place: `${service}, source.root`,
        rule: "it leads outside the repository through a link. zekno does not follow it there.",
      }
    case "C24":
      return {
        place: `${service}, build.dockerfile`,
        rule: "use a path inside the folder sent, such as Dockerfile.",
      }
    case "C25":
      return { place: service, rule: "set source.image or build, not both." }
    case "C26":
      return SV7(service)
    case "C27":
      return {
        place: `${service}, build.timeout`,
        rule: "use a number of seconds from 1 to 7200.",
      }
    case "C28":
      return {
        place: `${service}, build.network`,
        rule: "use internet or none.",
      }
    case "C29":
      return {
        place: `${service}, source.image`,
        rule: "zekno.invalid is reserved for the images zekno builds.",
      }
  }
}

/** C21a, in C18's pattern: the settings name no Dockerfile, and the folder sent holds several (plan item 23). */
export const C21a = ({ file, service, dockerfiles }: LineOf<"C21a">): string =>
  refusal(
    `${file} names no Dockerfile for ${service}, and the folder sent holds several.`,
    `They are ${andList(dockerfiles)}. Set one with \`zekno settings set ${service}.dockerfile <path>\`. ${NOTHING_SIGNED}`
  )

/** What C21b's first sentence says the root is, or holds. */
const C21B_FOLDER: Record<LineOf<"C21b">["whose"], string> = {
  home: "your home folder",
  zekno: "zekno's own folder",
}

/** C21b: `source.root` is, or holds, the home folder or zekno's own (plan item 23); `folder` as the person knows it, cleaned. */
export const C21b = ({
  service,
  folder,
  relation,
  whose,
}: LineOf<"C21b">): string =>
  refusal(
    `The source.root of ${service} ${relation} ${C21B_FOLDER[whose]}, ${folder}.`,
    `zekno never sends your home folder or its own. Set the project's folder with \`zekno settings set ${service}.root <folder>\`. ${NOTHING_SIGNED}`
  )

/** C22 to C29: a fault of a build's settings, in today's form (`notSettings`). */
export function buildFault(
  line: LineOf<"C22" | "C23" | "C24" | "C25" | "C26" | "C27" | "C28" | "C29">
): string {
  const { place, rule } = faultOf(line)
  return notSettings(line.file, place, rule)
}

/** The place and the rule of more than 32 build secrets for one build (C31, H14; step 1b). */
export const manySecrets = (service: string) => ({
  place: `${service}, build.secrets`,
  rule: "at most 32 names.",
})

/** C31 (step 1b): more than 32 build secrets for one build, read from the file, in today's form. */
export const C31 = ({ file, service }: LineOf<"C31">): string => {
  const { place, rule } = manySecrets(service)
  return notSettings(file, place, rule)
}

/** H14 (step 1b): the same at `zekno settings set`, in CS17's form (exit status 2). */
export const H14 = ({ service }: LineOf<"H14">): string => {
  const { place, rule } = manySecrets(service)
  return CS17(place, rule)
}

/** F5: a settings file names the Railpack builder, read by a zekno of step 1. */
export const F5 = ({ file, service }: LineOf<"F5">): string =>
  refusal(
    `${file} builds ${service} with Railpack, which this version of zekno does not know.`,
    "Update zekno to use it."
  )

// G. The Build section in `zekno settings`, `set` and `unset`.

/** G10: a builder as a row reads it; step 1 has one. */
export const builderShown = (builder: BuildSettings["builder"]): string =>
  ({ dockerfile: "Dockerfile", railpack: "Railpack" })[builder]

/** G10: a time limit in minutes when whole, else in seconds, as 015's B20 words a limit. */
export const timeLimitShown = (seconds: number): string => limitWords(seconds)

/**
 * G1 to G8: each setting's row label (G9, J16), its change line's label
 * (G14, and H1 for the build secrets), its question on the settings screen
 * (J18), and what it reads as when it is not set, drawn dim. G2 and G3 have
 * no words for that, since a
 * built service has a builder and zekno writes the Dockerfile's path: a file
 * that leaves either out reads as the value that takes effect, as G10 reads
 * it.
 */
export const BUILD_SETTING_WORDS: Record<
  BuildSettingName,
  { row: string; label: string; question: string; notSet: string }
> = {
  root: {
    row: "root",
    label: "root directory",
    question: "Root directory",
    notSet: ". (the folder of zekno.app.json)",
  },
  builder: {
    row: "builder",
    label: "builder",
    question: "Builder",
    notSet: builderShown("dockerfile"),
  },
  dockerfile: {
    row: "dockerfile",
    label: "Dockerfile path",
    question: "Dockerfile path",
    notSet: DEFAULT_DOCKERFILE,
  },
  stage: {
    row: "stage",
    label: "Dockerfile stage",
    question: "Dockerfile stage",
    notSet: "the last stage",
  },
  "build-timeout": {
    row: "time limit",
    label: "build time limit",
    question: "Build time limit (seconds)",
    notSet: timeLimitShown(DEFAULT_TIMEOUT),
  },
  "build-network": {
    row: "network",
    label: "build network",
    question: "Build network",
    notSet: "internet",
  },
  "build-secrets": {
    row: "secrets",
    label: "build secrets",
    question: "Build secrets",
    notSet: "none",
  },
  include: {
    row: "include",
    label: "files sent although they look like secrets",
    question: "Files to send although they look like secrets",
    notSet: "none",
  },
}

/** G12 and G13: the change line's label when an image and a build replace each other. */
export const SOURCE_LABEL = "source"

/** G12 and G13: a built service's source as the change line reads it. */
export const builtWith = (dockerfile: string): string =>
  `built with ${dockerfile}`

/** G12 and G13 as plain output prints the change line: `<svc> · source  <now> → <next>`. */
export function sourceChange(line: LineOf<"G12" | "G13">): string {
  const built = builtWith(line.dockerfile)
  const [now, next] =
    line.id === "G12" ? [line.image, built] : [built, line.image]
  return `${line.service} · ${SOURCE_LABEL}  ${now} → ${next}`
}

/** G16: `unset <svc>.image` on a service with no build (CS15 changed, said to apps that do not build too, plan item 21 (a)). */
export const G16 = ({ service }: LineOf<"G16">): string =>
  `A service needs an image or a build, so source.image cannot be unset. To build it instead, run \`zekno settings set ${service}.builder dockerfile\`.`

/** G17: `unset <svc>.builder` on a built service. */
export const G17 = ({ service }: LineOf<"G17">): string =>
  `A service needs an image or a build, so build.builder cannot be unset. To run an image instead, run \`zekno settings set ${service}.image <image>\`.`

/**
 * G18, and G19 for today's later setting `build`: no such setting, the
 * step-1b list, the step-1 list with `build-secrets` after `build-network`
 * (CS5 changed, plan item 21 (a); T200).
 */
export const G18 =
  "There is no such setting. The settings are image, root, builder, dockerfile, stage, build-timeout, build-network, build-secrets, include, start, restart, memory, cpus, health, health-timeout, port, publish, domains, secrets, plain.<NAME> and volumes.<name>."

/**
 * G20 in CS7's form, `That is not …` then the rule, for each value `set`
 * refuses; the builder in its step-2 rule, since `railpack` is one (T243);
 * `railpack` in F5's words, which a zekno of step 1 said; an image under
 * `zekno.invalid`, its rule in C29's words (written after the approval of
 * 2026-11-27, T153).
 */
export function G20({ refused }: LineOf<"G20">): string | undefined {
  switch (refused) {
    case "builder":
      return "That is not a builder. Use dockerfile or railpack."
    case "railpack":
      return "This version of zekno does not know the builder railpack. Update zekno to use it."
    case "dockerfile":
      return "That is not a Dockerfile path. Use a path inside the folder sent, such as Dockerfile or docker/web.Dockerfile."
    case "stage":
      return "That is not a stage name. Use the name after AS in a FROM line of the Dockerfile."
    case "build-timeout":
      return "That is not a time limit. Use a number of seconds from 1 to 7200."
    case "build-network":
      return "That is not a build network. Use internet or none."
    case "root":
      return "That is not a root directory. Use a folder inside this git repository, such as . or apps/web."
    case "image":
      return "That is not an image name you can set. zekno.invalid is reserved for the images zekno builds."
  }
}

/**
 * G22, the note `zekno settings compose` says on standard error for a built
 * service (plan item 18 (a), written after the approval of 2026-11-27): the
 * name comes from the code in this folder, or, for a fresh build the server
 * reports or (step 1b, T204) a build that reads secrets, it is made at
 * deploy and the text holds the placeholder. In a folder with no zekno.json,
 * where no server is known, a build with secrets names `the server`, and a
 * second note says the name takes the app's at deploy (both approved on
 * 2026-11-30).
 */
export function G22({ service, server, made }: LineOf<"G22">): string {
  switch (made) {
    case "from_code":
      return `${service}'s image name comes from the code in this folder. A fresh build, made from any machine, changes it.`
    case "fresh":
      return `${service}'s image name is made at deploy, since ${service} had a fresh build that ${server} reports.`
    case "secrets":
      return `${service}'s image name is made at deploy, from the versions of its build secrets on ${server === "" ? "the server" : server}.`
    case "no_zekno_json":
      return `${service}'s image name takes the app's name at deploy, since no zekno.json here names the app.`
    // Step 2 (T239; G22's Railpack note, approved on 2026-11-28, T244): the key holds the plan made at deploy.
    case "railpack":
      return `${service}'s image name is made at deploy, from Railpack's plan.`
  }
}

// Step 2: what `zekno settings set` refuses of a Railpack build, in CS17's form (T243, T245), exit status 2.

/** G21: `set <svc>.build-network none` on a Railpack build. */
export const G21 = ({ service }: LineOf<"G21">): string =>
  CS17(
    `${service}, build.network`,
    "a Railpack build downloads its tools, so it needs the internet."
  )

/** G49: `set <svc>.dockerfile` or `.stage` on a Railpack build, in G16's and G17's pattern (2026-12-01). */
export const G49 = ({ service, setting }: LineOf<"G49">): string =>
  CS17(
    `${service}, build.${setting}`,
    `a Railpack build reads no Dockerfile. To build ${service} with one, run \`zekno settings set ${service}.builder dockerfile\` first.`
  )

/** H16: `set <svc>.build-secrets` on a Railpack build. */
export const H16 = ({ service }: LineOf<"H16">): string =>
  CS17(
    `${service}, build.secrets`,
    "a Railpack build cannot read a secret in this version of zekno."
  )

/** I38: a plain variable named `RAILPACK_…` or `MISE_…` set on a Railpack service, in H11's pattern (pick 3). */
export const I38 = ({ name }: LineOf<"I38">): string =>
  refusal(railpackOwnName(name), "Set it under another name.")
