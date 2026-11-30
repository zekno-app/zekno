/**
 * The words of the faults of a build's settings said by ids of their own
 * (settings/build-faults.ts), approved on 2026-11-30
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29",
 * part A: C39 to C45, F5a, H22 and H23; tasks T156). Their neighbours, C22
 * to C29, C31 and F5, are in build-words.ts.
 *
 * Read from the file, a fault is in today's form (`<file> could not be read
 * as settings.` then `<place>: <rule>`, `notSettings`), and F5a in F5's
 * pattern: a stop, exit status 1. Refused by `zekno settings set`, it is in
 * CS7's form (`That is not …` then the rule) or CS17's (`That change cannot
 * be written.` then the place and the rule), and C39 in its own sentence, as
 * G16 and G17 are: exit status 2. A fault names a service only once its
 * name passed its rule, and never a value of the file.
 * test/settings/build-fault-words.test.ts pins each one against lines.md.
 */
import { refusal } from "../shared/build-words"
import type {
  BuildFault,
  BuildSettingName,
  OwnBuildLine,
  OwnRefusedLine,
} from "./build-faults"
import { F5, faultOf, manySecrets } from "./build-words"
import { notSettings, type PlaceRule } from "./fault-words"
import { CS17, CS7 } from "./words"

/** Each setting of the Build section by its place in the file, as G16 and G17 name theirs (C39). */
const PLACE: Record<BuildSettingName, string> = {
  root: "source.root",
  include: "source.include",
  builder: "build.builder",
  dockerfile: "build.dockerfile",
  stage: "build.stage",
  "build-timeout": "build.timeout",
  "build-network": "build.network",
  "build-secrets": "build.secrets",
}

/** C40's rule read from the file: `source.include` is not a list of paths inside the folder sent. */
const INCLUDE_FORM =
  'use a list of paths inside the folder sent, such as ["certs/server.key"].'

/** C41's rule, read and at `set`: more than 64 paths. */
const INCLUDE_TOO_MANY = "at most 64 paths."

/** C42's rule, read and at `set`. */
const INCLUDE_TWICE = "a path is there twice."

/** H23's rule, read and at `set`. */
const SECRETS_TWICE = "a name is there twice."

/** The place and the rule of a fault read from the file, after `<file> could not be read as settings.` */
function readFault(
  line: OwnBuildLine & { id: Exclude<OwnBuildLine["id"], "builder_unknown"> }
): PlaceRule {
  const { service } = line
  const at = (key: BuildSettingName, rule: string): PlaceRule => ({
    place: `${service}, ${PLACE[key]}`,
    rule,
  })
  switch (line.id) {
    // C39: `source.root` or `source.include` on a service with no build.
    case "needs_build":
      return line.setting === "include"
        ? at(
            "include",
            "only a service with build sends files. Leave it out, or replace source.image with build."
          )
        : at(
            "root",
            "only a service with build sends a folder. Leave it out, or replace source.image with build."
          )
    case "include_form":
      return at("include", INCLUDE_FORM)
    case "include_too_many":
      return at("include", INCLUDE_TOO_MANY)
    case "include_twice":
      return at("include", INCLUDE_TWICE)
    // H22 (step 1b): a credential name passes this rule, and is H10 or H11.
    case "secrets_form":
      return at(
        "build-secrets",
        'use a list of secret names, such as ["NPM_TOKEN"]. A name uses letters, digits and underscore, does not start with a digit, and is at most 128 characters.'
      )
    case "secrets_twice":
      return at("build-secrets", SECRETS_TWICE)
    // C43, C44, C45: found beside the list.
    case "builder_missing":
      return at("builder", "a build needs a builder. Use dockerfile.")
    case "root_form":
      return at(
        "root",
        "use a relative path with / between its folders, such as apps/web."
      )
    case "stage_form":
      return at(
        "stage",
        "use the name after AS in a FROM line of the Dockerfile."
      )
  }
}

/**
 * F5a, in F5's pattern: a builder this zekno does not know, other than
 * `railpack`, read from the file. It says to update zekno (FR-008) and names
 * `dockerfile`, since a misspelt builder ends here too; never the value read.
 */
export const F5a = ({ file, service }: { file: string; service: string }) =>
  refusal(
    `${file} builds ${service} with a builder this version of zekno does not know.`,
    "Use dockerfile, or update zekno to use another."
  )

/** What a fault read from the settings file `file` says, a stop of exit status 1. */
export function ownFaultText(line: OwnBuildLine & { file: string }): string {
  if (line.id === "builder_unknown") return F5a(line)
  const { place, rule } = readFault({ ...line, id: line.id })
  return notSettings(line.file, place, rule)
}

/**
 * What `zekno settings set` says when it refuses a value with an id of its
 * own, exit status 2: C39 for any setting of the Build section but
 * `builder` on a service that runs an image, named by its place; C40 and
 * H22 in CS7's form, the list typed whole; C41, C42 and H23 in CS17's.
 */
export function ownRefusedText(line: OwnRefusedLine): string {
  const { service } = line
  switch (line.id) {
    case "needs_build":
      return `${service} runs an image, so ${PLACE[line.setting ?? "root"]} cannot be set. To build it instead, run \`zekno settings set ${service}.builder dockerfile\`.`
    case "include_form":
      return CS7(
        "That is not a list of files to send.",
        "Use paths inside the folder sent, separated by commas, such as certs/server.key."
      )
    case "include_too_many":
      return CS17(`${service}, ${PLACE.include}`, INCLUDE_TOO_MANY)
    case "include_twice":
      return CS17(`${service}, ${PLACE.include}`, INCLUDE_TWICE)
    case "secrets_form":
      return CS7(
        "That is not a list of secret names.",
        "A secret name uses letters, digits and underscore, does not start with a digit, and is at most 128 characters."
      )
    case "secrets_twice":
      return CS17(`${service}, ${PLACE["build-secrets"]}`, SECRETS_TWICE)
  }
}

/**
 * The place and the rule of a fault of a build's settings, as the file is
 * read (after `<file> could not be read as settings.`): C22 to C29, C31,
 * and the ids of its own but F5a; none for F5 and F5a, whose rows are
 * sentences of their own.
 */
export function faultPlaceRule(
  fault: BuildFault,
  file: string
): PlaceRule | undefined {
  switch (fault.id) {
    case "F5":
    case "builder_unknown":
      return undefined
    case "C31":
      return manySecrets(fault.service)
    case "C22":
      return faultOf({ ...fault, id: "C22", file })
    case "C23":
    case "C24":
    case "C25":
    case "C26":
    case "C27":
    case "C28":
    case "C29":
      return faultOf({ id: fault.id, service: fault.service, file })
    default:
      return readFault({ ...fault, id: fault.id })
  }
}

/**
 * What `zekno settings set` says when the file with its change, read back
 * as the reader reads a file, breaks a rule of a build's settings the value
 * typed passed (review of 2026-11-30): CS17's form with the place and the
 * rule, as lines.md ("Written on 2026-11-29", part A) says such a rule is
 * refused at `set`; F5 and F5a by their rows. Exit status 2.
 */
export function readBackText(fault: BuildFault, file: string): string {
  const found = faultPlaceRule(fault, file)
  return found === undefined
    ? builderSentence(fault, file)
    : CS17(found.place, found.rule)
}

/** F5's or F5a's row: a builder this zekno does not know, a sentence of its own. */
function builderSentence(fault: BuildFault, file: string): string {
  const { service } = fault
  return fault.id === "F5"
    ? F5({ id: "F5", file, service })
    : F5a({ file, service })
}

/**
 * A fault of a build's settings as a place and a rule, for a sentence that
 * says one: its place and rule, or F5's or F5a's row whole, with no place.
 */
export function faultSaid(fault: BuildFault, file: string): PlaceRule {
  return (
    faultPlaceRule(fault, file) ?? {
      place: "",
      rule: builderSentence(fault, file),
    }
  )
}
