/**
 * The full-screen app's own lines of feature 016 (specs/016-build-from-source,
 * design/lines.md part J; board `BuildAppScreens`; tasks T149): `d` in a
 * folder that needs `zekno deploy` once (J10), a deploy whose build failed on
 * the app screen (J13), the built services of the selected deploy (J14), and
 * the image emptied on the settings screen (J19). Each is its row's, word for
 * word; test/app/build-words.test.ts pins each one against lines.md. The
 * other rows of part J say lines of parts B, D and E, written beside them
 * (shared/build-text.ts).
 *
 * A command is in backticks where lines.md puts it there: the app drops them
 * when it draws the line (app/notice.tsx), as a terminal does.
 */

/** J10, `d` in a folder with a Dockerfile and no settings file (choice J-a (a)): the single command sets it up. */
export const J10 =
  "This folder has a Dockerfile and no settings file. Run `zekno deploy` here once to set it up."

/** J13, after its `✖`: the result of a deploy whose build failed, in the app screen's list of deploys. */
export const J13 = "build failed"

/**
 * J14: the services one build of the selected deploy runs, and the
 * Dockerfile it was built with, `web, worker (built with Dockerfile)`. Names
 * that passed their rule, and a path the deploy signed, already cleaned.
 */
export const builtWith = (
  services: readonly string[],
  dockerfile: string
): string => `${services.join(", ")} (built with ${dockerfile})`

/** J19: the image of a service with no build, emptied on the settings screen. */
export const J19 = "A service needs an image or a build."
