/**
 * The check of pins.json's Ubuntu packages against what apt offers
 * (`apt-pins.ts`), run with `sh` here: `apt-cache` and `dpkg-query` are
 * small scripts the test writes, first on PATH, answering as apt answers
 * (`apt-cache show git=<version>` prints the package's record, with its
 * `Version:` line, when apt has that version, and prints nothing and ends
 * with status 0 when it has not, as apt 2.8 and 3.2 do: GitHub's run
 * 48809441849 of 2026-12-11 passed an outdated git pin on that status;
 * `apt-cache policy` names the candidate). Then where the plan's install
 * calls it. Nothing here reaches the network or runs Docker.
 */
import { afterAll, describe, expect, test } from "bun:test"
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { installedLines, offeredLines, PIN_FUNCTIONS } from "./apt-pins"
import { loadPins, UBUNTU_PACKAGES } from "../pins"
import { planStandIn } from "./plan"

const OFFERED = "1:2.43.0-1ubuntu7.5"
const STALE = "1:2.43.0-1ubuntu7.4"

const BIN = mkdtempSync(join(tmpdir(), "zekno-apt-pins-"))
afterAll(() => rmSync(BIN, { recursive: true, force: true }))

/** apt's two programs, as apt answers on a stand-in that offers git OFFERED and curl 8.5.0-2ubuntu10.16. */
writeFileSync(
  join(BIN, "apt-cache"),
  [
    "#!/bin/sh",
    'case "$1 $2" in',
    `  "show git=${OFFERED}" | "show curl=8.5.0-2ubuntu10.16") printf 'Package: %s\\nVersion: %s\\n' "\${2%%=*}" "\${2#*=}" ;;`,
    // A package apt does not know at all.
    '  show\\ gone=* | show\\ unknown=*) echo "E: No packages found" >&2; exit 100 ;;',
    // A version apt does not have: nothing said, status 0.
    "  show\\ *) exit 0 ;;",
    `  "policy git") printf 'git:\\n  Installed: (none)\\n  Candidate: ${OFFERED}\\n  Version table:\\n' ;;`,
    `  "policy gone") printf 'gone:\\n  Installed: (none)\\n  Candidate: (none)\\n' ;;`,
    // A package `show` does not find by version, though it is the candidate.
    `  "policy shy") printf 'shy:\\n  Installed: (none)\\n  Candidate: 2.0-1\\n' ;;`,
    '  policy\\ *) echo "N: Unable to locate package $2" >&2 ;;',
    "esac",
  ].join("\n")
)
/** dpkg-query --show --showformat='${Version}' <name>: the version in INSTALLED_<name>, else not installed. */
writeFileSync(
  join(BIN, "dpkg-query"),
  [
    "#!/bin/sh",
    '[ "$1 $2" = "--show --showformat=\\${Version}" ] || exit 2',
    'name=$(printf "%s" "$3" | tr -c "A-Za-z0-9\\n" _)',
    'eval "found=\\${INSTALLED_$name:-}"',
    'if [ -z "$found" ]; then echo "dpkg-query: no packages found matching $3" >&2; exit 1; fi',
    'printf "%s" "$found"',
  ].join("\n")
)
for (const name of ["apt-cache", "dpkg-query"])
  chmodSync(join(BIN, name), 0o755)

function run(
  lines: readonly string[],
  installed: Readonly<Record<string, string>> = {}
): { code: number; said: string } {
  const result = Bun.spawnSync(
    ["sh", "-c", ["set -eu", PIN_FUNCTIONS, ...lines].join("\n")],
    {
      env: {
        PATH: `${BIN}:/usr/bin:/bin`,
        ...Object.fromEntries(
          Object.entries(installed).map(([name, version]) => [
            `INSTALLED_${name.replace(/[^A-Za-z0-9]/g, "_")}`,
            version,
          ])
        ),
      },
      stdout: "pipe",
      stderr: "pipe",
    }
  )
  return {
    code: result.exitCode,
    said: result.stderr.toString() + result.stdout.toString(),
  }
}

describe("before an install: the version apt offers", () => {
  test("passes, saying nothing, when apt offers every pinned version", () => {
    expect(
      run(offeredLines({ curl: "8.5.0-2ubuntu10.16", git: OFFERED }))
    ).toEqual({ code: 0, said: "" })
  })

  test("stops on an outdated pin with one line naming the version apt offers", () => {
    const { code, said } = run(
      offeredLines({ curl: "8.5.0-2ubuntu10.16", git: STALE })
    )
    expect(code).toBe(1)
    expect(said).toBe(
      `pins.json: ubuntu.git is ${STALE}, and apt offers ${OFFERED}; write ${OFFERED} there\n`
    )
  })

  test("stops at the first package apt does not offer, before the next is asked", () => {
    const { code, said } = run(offeredLines({ git: STALE, curl: "0.0.1-1" }))
    expect(code).toBe(1)
    expect(said.trimEnd().split("\n")).toHaveLength(1)
    expect(said).toContain("ubuntu.git")
  })

  test("passes a pin that is apt's candidate, even when show does not find it by version", () => {
    expect(run(offeredLines({ shy: "2.0-1" }))).toEqual({ code: 0, said: "" })
    expect(run(offeredLines({ shy: "1.9-1" })).said).toBe(
      "pins.json: ubuntu.shy is 1.9-1, and apt offers 2.0-1; write 2.0-1 there\n"
    )
  })

  test("says so when apt offers no version of the package at all", () => {
    for (const name of ["gone", "unknown"])
      expect(run(offeredLines({ [name]: "1.0-1" }))).toEqual({
        code: 1,
        said: `pins.json: ubuntu.${name} is 1.0-1, and apt offers no version of ${name}\n`,
      })
  })
})

describe("after the install: the version installed", () => {
  test("passes when each package is installed at its pin", () => {
    expect(run(installedLines({ git: OFFERED }), { git: OFFERED })).toEqual({
      code: 0,
      said: "",
    })
  })

  test("stops when a package is installed at another version, or not at all", () => {
    expect(run(installedLines({ git: OFFERED }), { git: STALE })).toEqual({
      code: 1,
      said: `pins.json: ubuntu.git is ${OFFERED}, and the stand-in has ${STALE} installed\n`,
    })
    expect(run(installedLines({ git: OFFERED }))).toEqual({
      code: 1,
      said: `pins.json: ubuntu.git is ${OFFERED}, and the stand-in has no version of git installed\n`,
    })
  })

  test("a name or version holding a character sh would read is refused before any line is written", () => {
    expect(() => offeredLines({ git: "1:2.43.0'; touch /x; '" })).toThrow(
      "holds a character sh would read"
    )
    expect(() => installedLines({ "git $(id)": OFFERED })).toThrow(
      "is not a package name"
    )
  })
})

describe("in the plan's install", () => {
  const pins = loadPins()
  const text = planStandIn(
    pins,
    { engine: "floor", store: "containerd", memory: false },
    { id: "a1b2c3d4", port: 24680, keyFolder: BIN }
  ).install.at(-1)!
  const lines = text.split("\n")
  const at = (line: string) => lines.indexOf(line)
  const installs = lines.flatMap((line, index) =>
    line.startsWith("apt-get install") ? [index] : []
  )

  test("every Ubuntu pin, git among them, is asked of apt before its install and checked after", () => {
    expect(UBUNTU_PACKAGES).toContain("git")
    expect(installs).toHaveLength(2)
    expect(lines[installs[1]!]).toContain(`git=${pins.ubuntu.git}`)
    expect(text.split(PIN_FUNCTIONS)).toHaveLength(2)
    expect(text.indexOf(PIN_FUNCTIONS)).toBeLessThan(
      text.indexOf("pin_offered '")
    )
    const first = ["ca-certificates", "curl"] as const
    for (const name of UBUNTU_PACKAGES) {
      const [offered] = offeredLines({ [name]: pins.ubuntu[name] })
      const [installed] = installedLines({ [name]: pins.ubuntu[name] })
      const before = (first as readonly string[]).includes(name)
        ? installs[0]!
        : installs[1]!
      const asked = at(offered!)
      expect({ name, asked: asked > -1 && asked < before }).toEqual({
        name,
        asked: true,
      })
      if (before === installs[1]) expect(asked).toBeGreaterThan(installs[0]!)
      expect({ name, checked: at(installed!) > installs[1]! }).toEqual({
        name,
        checked: true,
      })
    }
  })

  test("its check lines run here, with the committed pins, as apt would answer them", () => {
    const pinned = { git: pins.ubuntu.git }
    const stale = run(
      offeredLines(pinned).map((line) => line.replace(pins.ubuntu.git, STALE))
    )
    expect(stale.code).toBe(1)
    expect(stale.said).toContain(`and apt offers ${OFFERED}`)
    expect(run(installedLines(pinned), pinned).code).toBe(0)
  })
})
