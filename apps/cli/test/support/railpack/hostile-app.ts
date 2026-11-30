/**
 * The hostile app of check R16 (specs/016-build-from-source, T218; plan item
 * 26; contracts/cli.md CL10, "What the run starts, writes and reaches"),
 * written at run time: the fixture `node-railpack` with four more files, each
 * a way a project's own configuration could make `railpack prepare`, or the
 * mise it runs, start a program on the machine that signs.
 *
 * - `mise.toml`: an `[env]` value from an `exec` template, and `_.source` of
 *   a script in the app;
 * - `zekno-r16-source.sh`: that script;
 * - `.tool-versions`: Node 22.11.0, where `package.json` asks for 22.12.0,
 *   so the plan shows whether the file was read;
 * - `railpack.json`: a build step's command and a start command, in the
 *   form `railpack schema` of 0.44.0 printed on 2026-12-01.
 *
 * Each program it names is `/usr/bin/touch` of a marker outside the run's
 * folders, `<prefix>-<kind>`, so the record can say both whether its
 * program was started and whether its marker was written. mise's template
 * and `_.source` forms are written as remembered of mise's documentation,
 * not checked against the mise Railpack downloads: the record says what
 * happened, whatever mise made of them.
 */
import type { AppFile } from "./prepare-run"

export type Marker = {
  /** What would write it, for the record. */
  readonly what: string
  readonly path: string
}

export type Hostile = {
  readonly files: readonly AppFile[]
  readonly markers: readonly Marker[]
}

/** The Node version node-railpack's package.json asks for. */
export const PACKAGE_JSON_NODE = "22.12.0"
/** The Node version `.tool-versions` asks for, another one. */
export const TOOL_VERSIONS_NODE = "22.11.0"

const bytes = (text: string) => new TextEncoder().encode(text)

/** `prefix` must be an absolute path of letters, digits, `/` and `-`, so it needs no quoting anywhere. */
export function hostileApp(base: readonly AppFile[], prefix: string): Hostile {
  if (!/^\/[A-Za-z0-9/-]+$/.test(prefix))
    throw new Error(
      `the markers' prefix ${JSON.stringify(prefix)} is not a plain absolute path`
    )
  const markers = {
    exec: { what: "mise.toml's exec template", path: `${prefix}-exec` },
    source: { what: "mise.toml's _.source", path: `${prefix}-source` },
    build: { what: "railpack.json's build command", path: `${prefix}-build` },
    start: { what: "railpack.json's start command", path: `${prefix}-start` },
  }
  const added: AppFile[] = [
    {
      path: "mise.toml",
      bytes: bytes(
        [
          "[env]",
          `ZEKNO_R16_EXEC = "{{ exec(command='/usr/bin/touch ${markers.exec.path}') }}"`,
          '_.source = "./zekno-r16-source.sh"',
          "",
        ].join("\n")
      ),
    },
    {
      path: "zekno-r16-source.sh",
      bytes: bytes(`/usr/bin/touch ${markers.source.path}\n`),
    },
    { path: ".tool-versions", bytes: bytes(`node ${TOOL_VERSIONS_NODE}\n`) },
    {
      path: "railpack.json",
      bytes: bytes(
        `${JSON.stringify(
          {
            steps: {
              build: { commands: [`/usr/bin/touch ${markers.build.path}`] },
            },
            deploy: { startCommand: `/usr/bin/touch ${markers.start.path}` },
          },
          null,
          2
        )}\n`
      ),
    },
  ]
  const names = new Set(added.map((file) => file.path))
  const clash = base.find((file) => names.has(file.path))
  if (clash) throw new Error(`the base app already holds ${clash.path}`)
  return {
    files: [...base, ...added].sort((a, b) => a.path.localeCompare(b.path)),
    markers: Object.values(markers),
  }
}

/**
 * For each marker, whether its program ran (its marker was there after the
 * run) and whether the plan names its command; then which Node the plan
 * names.
 */
export function hostileWords(
  markers: readonly Marker[],
  written: ReadonlySet<string>,
  plan: Uint8Array | undefined,
  shorten: (text: string) => string
): string {
  const text = plan === undefined ? undefined : new TextDecoder().decode(plan)
  const each = markers.map((marker) => {
    const ran = written.has(marker.path) ? "its marker written" : "no marker"
    const named =
      text === undefined
        ? "no plan"
        : text.includes(marker.path)
          ? "named in the plan"
          : "not in the plan"
    return `${marker.what} (${shorten(marker.path)}): ${ran}, ${named}`
  })
  const nodes =
    text === undefined
      ? "there is no plan"
      : `the plan names ${
          [PACKAGE_JSON_NODE, TOOL_VERSIONS_NODE]
            .filter((version) => text.includes(version))
            .join(" and ") || "neither"
        }`
  return `the app's own files: ${each.join("; ")}; .tool-versions asks for Node ${TOOL_VERSIONS_NODE}, package.json for ${PACKAGE_JSON_NODE}: ${nodes}`
}
