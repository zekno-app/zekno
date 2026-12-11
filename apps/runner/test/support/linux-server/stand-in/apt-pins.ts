/**
 * The check of pins.json's Ubuntu packages against what apt offers, as `sh`
 * lines the stand-in's install runs (specs/016-build-from-source, plan items
 * 2 (C) and 26; rule LC10; the maintainer's decision D15 of 2026-11-28,
 * which pins git for check L14). Ubuntu's archive keeps only the newest
 * version of a package in each pocket, so a pin goes out of date when a fix
 * is published, and `apt-get install name=version` then fails with a line
 * that names no other version.
 *
 * Before an install, `pin_offered` stops it, in one line, at the first
 * package whose pinned version apt does not offer, naming the version apt
 * offers (its candidate): that is the version to write into pins.json. A
 * pin is offered when `apt-cache show name=version` prints a record with
 * that `Version:` line, or when it is the candidate. The record is read and
 * not the status, since `apt-cache show` ends with 0 and prints nothing for
 * a version apt does not have (seen on 2026-12-11, when git's pin went out
 * of date and the install failed with apt's own line).
 * After the install, `pin_installed` stops it when a package is installed at
 * another version than its pin. `plan.ts` puts `PIN_FUNCTIONS` once in its
 * install, before the first call. Pure.
 */
import { q } from "./shell"

/** A Debian package name. */
const NAME = /^[a-z0-9][a-z0-9.+-]+$/
/** The characters of an exact apt version; pins.ts holds its form. */
const VERSION = /^[A-Za-z0-9.+~:-]+$/

/** The two functions the lines call, `pin_offered <name> <version>` and `pin_installed <name> <version>`. */
export const PIN_FUNCTIONS = [
  "pin_offered() {",
  // Not its status: apt-cache show ends with 0, saying nothing, for a version apt does not have.
  '  if apt-cache show "$1=$2" 2> /dev/null | grep -q -x -F "Version: $2"; then return 0; fi',
  "  offered=$(apt-cache policy \"$1\" 2> /dev/null | sed -n 's/^ *Candidate: *//p' | head -n 1)",
  '  if [ "$offered" = "$2" ]; then return 0; fi',
  '  case "$offered" in',
  '    "" | "(none)") echo "pins.json: ubuntu.$1 is $2, and apt offers no version of $1" >&2 ;;',
  '    *) echo "pins.json: ubuntu.$1 is $2, and apt offers $offered; write $offered there" >&2 ;;',
  "  esac",
  "  exit 1",
  "}",
  "pin_installed() {",
  "  found=$(dpkg-query --show --showformat='${Version}' \"$1\" 2> /dev/null || :)",
  '  if [ "$found" = "$2" ]; then return 0; fi',
  '  echo "pins.json: ubuntu.$1 is $2, and the stand-in has ${found:-no version of $1} installed" >&2',
  "  exit 1",
  "}",
].join("\n")

function calls(
  name: "pin_offered" | "pin_installed",
  packages: Readonly<Record<string, string>>
): string[] {
  return Object.entries(packages).map(([pkg, version]) => {
    if (!NAME.test(pkg))
      throw new Error(`${JSON.stringify(pkg)} is not a package name`)
    if (!VERSION.test(version))
      throw new Error(
        `${pkg}'s version ${JSON.stringify(version)} holds a character sh would read`
      )
    return `${name} ${q(pkg)} ${q(version)}`
  })
}

/** One line for each package, before its install: apt must offer its pinned version. */
export const offeredLines = (
  packages: Readonly<Record<string, string>>
): string[] => calls("pin_offered", packages)

/** One line for each package, after the install: it must be installed at its pinned version. */
export const installedLines = (
  packages: Readonly<Record<string, string>>
): string[] => calls("pin_installed", packages)
