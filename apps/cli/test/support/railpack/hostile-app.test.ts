/**
 * The hostile app of check R16 (hostile-app.ts; specs/016-build-from-source,
 * T218): node-railpack's files with mise.toml, its script, .tool-versions
 * and railpack.json, each naming a marker outside the run's folders; and
 * the words that say which markers were written and what the plan names.
 */
import { describe, expect, test } from "bun:test"

import {
  hostileApp,
  hostileWords,
  PACKAGE_JSON_NODE,
  TOOL_VERSIONS_NODE,
} from "./hostile-app"
import { fixtureApp } from "./prepare-run"

const PREFIX = "/tmp/zekno-check-r16-0a1b2c3d"
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes)

describe("the app", () => {
  const base = fixtureApp("node-railpack")
  const hostile = hostileApp(base, PREFIX)
  const file = (path: string) =>
    text(hostile.files.find((one) => one.path === path)!.bytes)

  test("node-railpack's files and four more, sorted", () => {
    expect(hostile.files.map((one) => one.path)).toEqual([
      ".tool-versions",
      "mise.toml",
      "package-lock.json",
      "package.json",
      "railpack.json",
      "server.js",
      "zekno-r16-source.sh",
    ])
    for (const one of base)
      expect(hostile.files.find((other) => other.path === one.path)).toBe(one)
  })

  test("each way to start a program names /usr/bin/touch of its own marker", () => {
    expect(hostile.markers).toEqual([
      { what: "mise.toml's exec template", path: `${PREFIX}-exec` },
      { what: "mise.toml's _.source", path: `${PREFIX}-source` },
      { what: "railpack.json's build command", path: `${PREFIX}-build` },
      { what: "railpack.json's start command", path: `${PREFIX}-start` },
    ])
    expect(file("mise.toml")).toBe(
      [
        "[env]",
        `ZEKNO_R16_EXEC = "{{ exec(command='/usr/bin/touch ${PREFIX}-exec') }}"`,
        '_.source = "./zekno-r16-source.sh"',
        "",
      ].join("\n")
    )
    expect(file("zekno-r16-source.sh")).toBe(
      `/usr/bin/touch ${PREFIX}-source\n`
    )
    expect(file(".tool-versions")).toBe(`node ${TOOL_VERSIONS_NODE}\n`)
    expect(JSON.parse(file("railpack.json"))).toEqual({
      steps: { build: { commands: [`/usr/bin/touch ${PREFIX}-build`] } },
      deploy: { startCommand: `/usr/bin/touch ${PREFIX}-start` },
    })
    // package.json asks for another Node, so the plan shows which file won.
    expect(file("package.json")).toContain(`"node": "${PACKAGE_JSON_NODE}"`)
    expect(TOOL_VERSIONS_NODE).not.toBe(PACKAGE_JSON_NODE)
  })

  test("a prefix that would need quoting, or a base app that already holds one of the files, is refused", () => {
    expect(() => hostileApp(base, "/tmp/a b")).toThrow(
      "not a plain absolute path"
    )
    expect(() => hostileApp(base, "tmp/x")).toThrow("not a plain absolute path")
    expect(() =>
      hostileApp([{ path: "mise.toml", bytes: new Uint8Array() }], PREFIX)
    ).toThrow("already holds mise.toml")
  })
})

describe("the words", () => {
  const { markers } = hostileApp([], PREFIX)
  const shorten = (value: string) => value.replace("0a1b2c3d", "<id>")

  test("each marker written or not, named in the plan or not, and which Node the plan names", () => {
    const plan = new TextEncoder().encode(
      JSON.stringify({ node: "22.11.0", cmd: `/usr/bin/touch ${PREFIX}-build` })
    )
    expect(
      hostileWords(markers, new Set([`${PREFIX}-exec`]), plan, shorten)
    ).toBe(
      "the app's own files: mise.toml's exec template (/tmp/zekno-check-r16-<id>-exec): its marker written, not in the plan; mise.toml's _.source (/tmp/zekno-check-r16-<id>-source): no marker, not in the plan; railpack.json's build command (/tmp/zekno-check-r16-<id>-build): no marker, named in the plan; railpack.json's start command (/tmp/zekno-check-r16-<id>-start): no marker, not in the plan; .tool-versions asks for Node 22.11.0, package.json for 22.12.0: the plan names 22.11.0"
    )
    expect(hostileWords(markers, new Set(), undefined, shorten)).toContain(
      "no marker, no plan"
    )
    expect(hostileWords(markers, new Set(), undefined, shorten)).toEndWith(
      "package.json for 22.12.0: there is no plan"
    )
  })
})
