/**
 * Between two builds, and after the answer (specs/016-build-from-source,
 * T083, T086; contracts/runner.md RB3 B1, RB10; core.md CO11). The team list
 * watch runs before each build, so a `sync` that lands once a build has
 * ended and removes the signer stops the next build before its client
 * starts. And nothing is said after the answer: a builder's line read late,
 * from a client whose record still ran after the wait, is dropped.
 *
 * The deploy runs in this process against the stand-in for Docker, as
 * `deploy-build.test.ts` runs it, behind a script that can hold one call
 * until the test lets it go, and that can leave a process writing the
 * builder's lines on a build's error output after the client has gone.
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  builtImageName,
  createSigner,
  generateMemberKeyPair,
  proposeRoster,
} from "@workspace/core"
import { chmodSync, existsSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { APP, type Ready } from "../support/build-checks"
import {
  BOUNDS,
  deployOf,
  failedAndClean,
  keepEnv,
  send,
  states,
  world,
} from "../support/build-in-process"
import { runner, tempDir, waitFor } from "../support/helpers"

afterEach(keepEnv())
/** The folders of this test's scripts: a writer left behind stops at its next line once `stop` is there. */
const scripts: string[] = []
afterEach(() => {
  for (const dir of scripts.splice(0)) writeFileSync(join(dir, "stop"), "")
})

/**
 * The stand-in of `w` behind a script, made the runner's Docker. With
 * `hold`, the first call whose words hold that text waits until `go`. With
 * `late`, each build's client leaves a process that writes one builder line
 * every 100 ms on its error output, after the client is gone, until `stop`
 * or 30 seconds.
 */
function wrapped(w: Ready, { hold, late }: { hold?: string; late?: boolean }) {
  const dir = tempDir("between")
  scripts.push(dir)
  const path = join(dir, "docker")
  const holding =
    hold === undefined
      ? ""
      : `case "$*" in
  *"${hold}"*)
    if [ ! -f "$d/held" ]; then
      touch "$d/held"
      while [ ! -f "$d/go" ]; do sleep 0.05; done
    fi ;;
esac`
  const writer = `(
  i=0
  while [ ! -f "$d/stop" ] && [ $i -lt 300 ]; do
    printf '{"vertexes":[{"digest":"sha256:late%s","name":"late line %s","started":"2026-11-28T00:00:00Z"}]}\\n' "$i" "$i" >&2 || exit 0
    i=$((i+1))
    sleep 0.1
  done
) </dev/null >/dev/null &`
  writeFileSync(
    path,
    `#!/bin/sh
d="${dir}"
${holding}
${late === true ? `if [ "$1 $2 $3" = "buildx build --builder" ]; then\n  ${writer}\nfi` : ""}
exec "${w.docker.path}" "$@"
`
  )
  chmodSync(path, 0o755)
  process.env.ZEKNO_DOCKER = path
  return {
    held: () => existsSync(join(dir, "held")),
    go: () => writeFileSync(join(dir, "go"), ""),
  }
}

describe("the team list watch before each build (RB10)", () => {
  test("a sync once the first build has ended that removes the signer: the second build is team_changed before its client starts, and the first image is removed", async () => {
    const w = await world()
    const bea = createSigner(generateMemberKeyPair().secretKey)
    const withBea = await proposeRoster({
      trust: w.newer.trust,
      members: [
        ...w.newer.trust.members,
        { name: "Bea", publicKey: bea.publicKey, role: "deployer" },
      ],
      signer: w.signer,
    })
    const rosters = [...w.newer.rosters, withBea.envelope]
    const { input, keys } = await deployOf(w, [{}, { network: "none" }], {
      signer: bea,
      trust: { trust: withBea.trust, rosters },
    })
    // The first build's image check, once its client has ended and the watches with it.
    const script = wrapped(w, { hold: "{{.Id}} {{.Architecture}}" })
    const sent = send(w, input)
    await waitFor(script.held, "the first build's image check", 20_000)
    const without = await proposeRoster({
      trust: withBea.trust,
      members: w.newer.trust.members,
      signer: w.signer,
    })
    expect(
      (
        await runner(w.home, w.docker.path, "sync", {
          rosters: [...rosters, without.envelope],
        })
      ).json
    ).toEqual({ outcome: "ok" })
    script.go()
    const { answer, events, made } = await sent
    expect(answer).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: {
        key: keys[1]!,
        reason: "team_changed",
        team: { version: without.trust.version },
      },
    })
    expect(states(events)).toEqual([
      { event: "build", key: keys[0]!, state: "building" },
      { event: "build", key: keys[0]!, state: "built" },
      { event: "build", key: keys[1]!, state: "failed" },
    ])
    // One client: the second build never started one (`buildx build --help` is K14b's).
    const clients = made.filter((args) =>
      args.startsWith("buildx build --builder ")
    )
    expect(clients).toHaveLength(1)
    expect(made).toContain(`image rm ${builtImageName(APP, keys[0]!)}`)
    failedAndClean(w, made, "team_changed")
  }, 30_000)
})

describe("nothing is said after the answer (CO11)", () => {
  test("a builder's line read after a deploy whose record still ran is dropped", async () => {
    const w = await world({ hang: true, recordRuns: "forever" })
    const { input, keys } = await deployOf(w, [{ timeout: 1 }])
    wrapped(w, { late: true })
    const { answer, events } = await send(w, input, {
      bounds: { ...BOUNDS, waitMs: 1500 },
    })
    expect(answer).toMatchObject({
      outcome: "build_failed",
      build: { key: keys[0]!, reason: "time_limit" },
    })
    const said = events.length
    // The writer goes on for seconds after the client is gone, and the runner reads its lines for up to 10.
    await Bun.sleep(2000)
    expect(events.slice(said)).toEqual([])
    expect(states(events).at(-1)).toEqual({
      event: "build",
      key: keys[0]!,
      state: "failed",
    })
  }, 30_000)
})
