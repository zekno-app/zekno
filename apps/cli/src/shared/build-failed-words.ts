/**
 * The words of a failed build and of what ends a deploy that waits for
 * another app's build (specs/016-build-from-source, design/lines.md part E;
 * boards `BuildFailed`, `BuildFailedWhy` and `BuildNewLines`; tasks T145,
 * T153, T154): the lead of each reason (E1, E2, E7 to E13, E20), the panel's
 * rows and its first line (E3, E4), the line on where the whole output is
 * (E6), the busy server once the wait ran out (E15, E15a) and `zekno logs
 * --build` with nothing saved (E17). Split from build-words.ts, which would
 * pass 500 lines with them. Each sentence is its row's, word for word;
 * test/shared/build-failed-words.test.ts pins each one against lines.md.
 *
 * A lead is given as its parts: its first sentence, drawn bold after `✖`;
 * which deploy the app still runs, after it on the same line in the text
 * colour; and the row's own line of what to do, drawn dim last (E7 to E13,
 * E20). After E1 and E2 that last line is E6 at a terminal, where the
 * builder's output is saved, and nothing with no terminal (E18).
 */
import { type Arch, LIMITS } from "@workspace/core"

import { includeList, looksLike } from "../pack/words"
import type { LineOf } from "./build-lines"
import { count, refusal } from "./build-words"
import type { FailedLead } from "./deploy-build"
import { gigabytes } from "./sizes"
import { limitWords } from "./start-limit"

/** A failed build's lead and its line of what to do, as part E draws them. */
export type FailedWords = {
  /** The first sentence, alone bold. */
  first: string
  /** Which deploy the app still runs; none for E8 with a deploy running, whose server may have stopped it. */
  runs?: string
  /** The row's own line of what to do; none for E1 and E2, which E6 follows at a terminal. */
  next?: string
}

/** Which deploy the app still runs, after a failed build's first sentence: E1's form, or E2's when nothing runs yet. */
const stillRuns = (app: string, running: number | null): string =>
  running === null
    ? `${app} has no deploy running yet.`
    : `${app} still runs deploy ${running}.`

/**
 * A processor as E11 names it: `x86-64`, `ARM64`. One the runner reports
 * as `other` has no word: E11 says it in its own forms (`E11First`).
 */
export const archWords = (arch: Exclude<Arch, "other">): string =>
  arch === "amd64" ? "x86-64" : "ARM64"

/**
 * E11's first sentence: the image's processor and the server's, or, for one
 * the runner reports as `other`, the image's, the server's or both, each in
 * its form approved on 2026-11-30.
 */
function E11First(service: string, server: string, image: Arch, host: Arch) {
  const built = `The image built for ${service}`
  if (image === "other")
    return host === "other"
      ? `${built} is not for the processor of ${server}.`
      : `${built} is not for ${archWords(host)}, the processor of ${server}.`
  if (host === "other")
    return `${built} is for ${archWords(image)}, which is not the processor of ${server}.`
  return `${built} is for ${archWords(image)}, and ${server} is ${archWords(host)}.`
}

/** The line of what to do of a reason whose lead says the deploy can simply be run again once fixed. */
const again = (fix: string): string =>
  `${fix}, then run \`zekno deploy\` again.`

/**
 * E8's line of what to do. It names the app among the programs stopped, and
 * the deploy it still runs; with none running yet, both are left out (its
 * form approved on 2026-11-30).
 */
function outOfMemory(server: string, app: string, running: number | null) {
  const stops = `A build shares ${server}'s memory, processor and disk with the apps running there, and one that runs out of memory can make ${server} stop other programs`
  return [
    running === null ? `${stops}.` : `${stops}, ${app} among them.`,
    ...(running === null
      ? []
      : [
          `\`zekno status\` shows whether ${app} still runs deploy ${running}.`,
        ]),
    again(`Give ${server} more memory or swap space`),
  ].join(" ")
}

/**
 * E7's line of what to do: a file of values goes to the running app; a
 * private key is sent with B8's advice (approved on 2026-11-30), which names
 * B8's whole list (approved on 2026-12-01).
 */
function leftOutCopied(line: LineOf<"E7">): string {
  const { service, path, kind, include } = line
  const copies = `Its Dockerfile copies ${path}, which zekno left out: it looks like ${looksLike(kind)}.`
  return kind === "private_key"
    ? `${copies} To send it, run \`zekno settings set ${service}.include ${includeList(include, path)}\`, then run \`zekno deploy\` again.`
    : `${copies} Remove that COPY line, and run \`zekno secret import ${path}\` to give its values to the running app.`
}

/** The words of each failed build's lead, by its reason (CL7, "The answer"; lines.md part E). */
export function failedWords(line: FailedLead): FailedWords {
  const { service, server, app } = line
  const failed = `The build of ${service} failed on ${server}.`
  switch (line.id) {
    case "E1":
      return { first: failed, runs: stillRuns(app, line.running) }
    case "E2":
      return { first: failed, runs: stillRuns(app, null) }
    case "E7":
      return {
        first: failed,
        runs: stillRuns(app, line.running),
        next: leftOutCopied(line),
      }
    case "E8":
      // With a deploy running, the lead does not say it: the server may have stopped it. With none, it says so, as E2.
      return {
        first: `The build of ${service} ran out of memory on ${server} and was stopped.`,
        ...(line.running === null ? { runs: stillRuns(app, null) } : {}),
        next: outOfMemory(server, app, line.running),
      }
    case "E9":
      return {
        first: `The build of ${service} was stopped on ${server} at its time limit of ${limitWords(line.limit)}.`,
        runs: stillRuns(app, line.running),
        next: `Raise the limit with \`zekno settings set ${service}.build-timeout <seconds>\`, up to ${LIMITS.buildSeconds}, or make the build faster.`,
      }
    case "E10":
      return {
        first: `The build of ${service} was stopped on ${server}: free disk fell below ${gigabytes(LIMITS.diskFloorBytes)}.`,
        runs: stillRuns(app, line.running),
        next: again(`Free some space on ${server}`),
      }
    case "E11":
      return {
        first: E11First(service, server, line.image, line.host),
        runs: stillRuns(app, line.running),
        next: again("Remove --platform from the FROM lines of the Dockerfile"),
      }
    case "E12":
      return {
        first: `The fresh build of ${service} used a cached step, so it counts as failed.`,
        runs: stillRuns(app, line.running),
        next: "Run `zekno deploy --fresh` again. If it says so again, run `zekno doctor`.",
      }
    case "E13":
      return {
        first: `${server} built ${service}, but team list v${line.team} no longer lets ${line.signer} deploy there.`,
        runs: stillRuns(app, line.running),
        next: `Deploy ${line.deploy} was not started. A member whom team list v${line.team} lets deploy to ${server} can run \`zekno deploy\` again.`,
      }
    // `reserved_image` (plan item 17 (c), (a) beside it, as check L9 settled it on 2026-11-28).
    case "E20":
      return {
        first: `The build of ${service} named an image built for another app, so it failed.`,
        runs: stillRuns(app, line.running),
        next: "One of its base images names an image under zekno.invalid, such as in an ONBUILD line. Start from other base images, then run `zekno deploy` again.",
      }
  }
}

/** A lead as one text: its first sentence, then which deploy runs. The app's result line (J6), and the line said with no terminal before what to do. */
export const leadText = ({ first, runs }: FailedWords): string =>
  runs === undefined ? first : `${first} ${runs}`

/**
 * A failed build with no terminal (E18): its lead and the row's own line of
 * what to do, as one line on standard error. E1 and E2 say the lead alone:
 * nothing is saved with no terminal, so E6 is not said.
 */
export function failedPlain(line: FailedLead): string {
  const words = failedWords(line)
  return words.next === undefined
    ? leadText(words)
    : `${leadText(words)} ${words.next}`
}

/** E20's lead and its line of what to do (T154), as `failedWords` gives them. */
export const E20 = (line: LineOf<"E20">): { lead: string; next: string } => {
  const words = failedWords(line)
  return { lead: leadText(words), next: words.next! }
}

/** The labels of the rows of the panel "Docker said" (E3, choice E-a (a)): the failing step and its error. */
export const STEP_LABEL = "step"
export const ERROR_LABEL = "error"

/** The width of E3's labels, as the board draws them: the longer one and two spaces. */
export const PANEL_LABEL_WIDTH = ERROR_LABEL.length + 2

/** E3's rows as plain output prints them after `remote:` (E18): `step   RUN npm ci  (Dockerfile, line 9)`. */
export const panelRow = (label: string, value: string): string =>
  `${label.padEnd(PANEL_LABEL_WIDTH)}${value}`

/** E4, first and dim in the panel, when the builder wrote more than the lines shown. */
export const E4 = ({ shown, total }: LineOf<"E4">): string =>
  `Showing the last ${shown} of the builder's ${count(total)} lines.`

/** E6, last and dim after E1 and E2: the one line that names `zekno logs --build` (choice E-b (a)). */
export const E6 =
  "Read the whole output with `zekno logs --build`. Fix the build, then run `zekno deploy` again."

/** How long ago a build started, as E15 says it: `4 minutes`, in seconds under one minute. */
const builtFor = (seconds: number): string =>
  seconds < 60
    ? `${seconds} second${seconds === 1 ? "" : "s"}`
    : `${Math.floor(seconds / 60)} minute${seconds < 120 ? "" : "s"}`

/** E15: the wait ran out and another app's build runs within its limit; its times from the runner's seconds and limit. */
export const E15 = ({ server, app, seconds, limit }: LineOf<"E15">): string =>
  refusal(
    `${server} is busy building ${app}, which started ${builtFor(seconds)} ago and may run up to ${limitWords(limit)}.`,
    "Nothing of this deploy ran. Run `zekno deploy` again once that build ends."
  )

/** E15a: the wait ran out and that build is being stopped, or the app is starting after it (written after the approval of 2026-11-27). */
export const E15a = ({ server, app, phase }: LineOf<"E15a">): string =>
  refusal(
    phase === "stopping"
      ? `${server} is still stopping a build of ${app}.`
      : `${server} is starting ${app} after its build.`,
    "Nothing of this deploy ran. Run `zekno deploy` again in a few minutes."
  )

/** E17: `zekno logs --build` when this machine saved nothing for the app. */
export const E17 = ({ app }: LineOf<"E17">): string =>
  refusal(
    `This machine has no build output for ${app}.`,
    "zekno saves the output of an app's last build when you deploy it at a terminal."
  )
