/**
 * The Railpack checks' runner world (T246): the stand-in's lists compared
 * before and after leave out Railpack's images once they are removed, and
 * keep them while one is still there.
 */
import { describe, expect, test } from "bun:test"

import { leftBesides } from "./world"

const LEFT = [
  "images: + ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12 sha256:1",
  "images: + ghcr.io/railwayapp/railpack-frontend:<none> sha256:2",
  "containers: + zekno-check-rp-web-1",
]

describe("leftBesides", () => {
  test("once none of Railpack's images is left, only the other lines", () => {
    expect(leftBesides(LEFT, [])).toEqual([
      "containers: + zekno-check-rp-web-1",
    ])
  })

  test("while one of them could not be removed, every line", () => {
    expect(
      leftBesides(LEFT, ["ghcr.io/railwayapp/railpack-runtime: in use"])
    ).toEqual(LEFT)
  })

  test("an image of anyone else is never left out", () => {
    expect(leftBesides(["images: + ghcr.io/other/x:1 sha256:3"], [])).toEqual([
      "images: + ghcr.io/other/x:1 sha256:3",
    ])
  })
})
