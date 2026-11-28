/**
 * The helpers of the scenarios of what is signed and what stays
 * (signed-builds.ts; specs/016-build-from-source, T100): the search for
 * bytes finds them where they are and only there, links never followed; the
 * timed start of a pack is found at its second; a payload signed again
 * keeps the key it was signed with; and a printed step is two lines of
 * `rawjson` holding the text in base64. Temporary folders only.
 */
import { describe, expect, test } from "bun:test"
import {
  createSigner,
  generateMemberKeyPair,
  PAYLOAD_TYPES,
} from "@workspace/core"
import {
  chmodSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { sha256, timedTar } from "./client-packs"
import { packOf, project } from "./code-packs"
import { payloadOf, signPayload } from "./deploy-v2"
import { tempDir } from "./helpers"
import {
  filesHolding,
  newMarker,
  printedStep,
  resigned,
  signedDocker,
  timedPrefixAt,
} from "./signed-builds"

describe("filesHolding", () => {
  test("finds each file holding a needle, the whole folder down, sorted; a link is never followed", () => {
    const marker = newMarker()
    const dir = tempDir("holding")
    const outside = tempDir("outside")
    mkdirSync(join(dir, "a", "b"), { recursive: true })
    writeFileSync(join(dir, "a", "b", "deep"), `before ${marker} after`)
    writeFileSync(join(dir, "top"), Buffer.from([0, 1, ...Buffer.from(marker)]))
    writeFileSync(join(dir, "clean"), "nothing here")
    writeFileSync(join(outside, "held"), marker)
    symlinkSync(join(outside, "held"), join(dir, "link"))
    symlinkSync(outside, join(dir, "folder-link"))
    expect(filesHolding(dir, [marker])).toEqual([
      join(dir, "a", "b", "deep"),
      join(dir, "top"),
    ])
    expect(filesHolding(dir, ["not there"])).toEqual([])
    expect(filesHolding(join(dir, "missing"), [marker])).toEqual([])
    expect(newMarker()).not.toBe(marker)
  })
})

describe("timedPrefixAt", () => {
  test("the second at which the timed pack begins with the bytes received; none for bytes of another pack or another second", () => {
    const { tar } = packOf(project())
    const timed = timedTar(tar, 1_800_000_005)
    const received = { bytes: 700, sha256: sha256(timed.subarray(0, 700)) }
    expect(timedPrefixAt(tar, received, 1_800_000_000, 1_800_000_009)).toBe(
      1_800_000_005
    )
    expect(
      timedPrefixAt(tar, received, 1_800_000_006, 1_800_000_009)
    ).toBeUndefined()
    // Another pack: one byte of the first file's data differs.
    const other = tar.map((byte, at) => (at === 600 ? byte ^ 1 : byte))
    expect(
      timedPrefixAt(other, received, 1_800_000_000, 1_800_000_009)
    ).toBeUndefined()
  })
})

describe("resigned", () => {
  test("the change made to the first build, the key and the Compose text as signed, signed again by the member", () => {
    const signer = createSigner(generateMemberKeyPair().secretKey)
    const payload = {
      app: "web",
      compose: "services: {}\n",
      builds: [{ key: "k".repeat(64), network: "default" }],
    }
    const envelope = signPayload(
      PAYLOAD_TYPES.deployV2,
      JSON.stringify(payload),
      signer
    )
    const changed = resigned(envelope, signer, (build) => {
      build.network = "none"
    })
    expect(payloadOf(changed)).toEqual({
      ...payload,
      builds: [{ key: "k".repeat(64), network: "none" }],
    })
    expect(changed.payloadType).toBe(PAYLOAD_TYPES.deployV2)
    expect(changed.signature.keyId).toBe(envelope.signature.keyId)
    expect(changed.signature.sig).not.toBe(envelope.signature.sig)
  })
})

describe("signedDocker", () => {
  test("each call with the state it found; the held call waits for go, then runs; the wait has a bound, so a failed test leaves no call waiting", async () => {
    const home = tempDir("signed-home")
    writeFileSync(join(home, "state.json"), '{"n":1}')
    const target = join(tempDir("signed-target"), "docker")
    writeFileSync(target, '#!/bin/sh\necho "ran $*"\n')
    chmodSync(target, 0o755)
    const docker = signedDocker(home, target)
    expect(readFileSync(docker.path, "utf8")).toContain(
      'while [ ! -f "$d/go" ] && [ "$i" -lt 3000 ]'
    )

    docker.hold("image inspect")
    const call = Bun.spawn([docker.path, "image", "inspect", "x"], {
      stdout: "pipe",
    })
    for (let waited = 0; !docker.held(); waited += 20) {
      if (waited > 30_000) throw new Error("the call was never held")
      await Bun.sleep(20)
    }
    await Bun.sleep(200)
    expect(call.exitCode).toBeNull()
    docker.go()
    expect(await new Response(call.stdout).text()).toBe("ran image inspect x\n")
    expect(await call.exited).toBe(0)
    expect(docker.seen()).toEqual([
      { args: "image inspect x", state: { n: 1 } },
    ])
  })
})

describe("printedStep", () => {
  test("a step, its line in base64, and its end, as rawjson lines", () => {
    const printed = printedStep("hello")
    const [vertex, log, done] = printed.lines
      .split("\n")
      .map((line) => JSON.parse(line))
    expect(printed.base64).toBe(Buffer.from("hello\n").toString("base64"))
    expect(log.logs[0]).toMatchObject({
      vertex: vertex.vertexes[0].digest,
      stream: 1,
      data: printed.base64,
    })
    expect(vertex.vertexes[0].digest).toMatch(/^sha256:[0-9a-f]{64}$/)
    expect(done.vertexes[0].completed).toBe(vertex.vertexes[0].started)
  })
})
