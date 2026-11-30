/**
 * The names a Railpack build is never given and that stop its deploy
 * (specs/016-build-from-source, pick 3; contracts/core.md CO6; I37, I38): a
 * name starting `RAILPACK_`, `MISE_` or `XDG_` (security review part 3,
 * S3-3), in any case, and no other; core keeps
 * each such name from a Railpack build too, and a Dockerfile build may still
 * be given it.
 */
import { describe, expect, test } from "bun:test"

import { isNeverGivenArg } from "@workspace/core"

import { isRailpackOwn } from "../../src/shared/railpack-names"

const OWN = [
  "RAILPACK_BUILD_CMD",
  "railpack_x",
  "Railpack_Install_Cmd",
  "MISE_ENV",
  "mise_data_dir",
  "MISE_",
  "RAILPACK_",
  // Security review part 3, S3-3: where mise finds its own configuration.
  "XDG_CONFIG_HOME",
  "xdg_data_home",
  "XDG_",
]
const NOT = [
  "API_URL",
  "MY_RAILPACK_X",
  "RAILPACKX",
  "MISE",
  "MISEX",
  "PORT",
  "XDG",
  "MY_XDG_CONFIG_HOME",
]

describe("RAILPACK_ and MISE_ names (pick 3)", () => {
  test("each starting RAILPACK_ or MISE_, in any case, is one; core never gives it to a Railpack build", () => {
    for (const name of OWN) {
      expect({ name, own: isRailpackOwn(name) }).toEqual({ name, own: true })
      expect(isNeverGivenArg(name, "railpack")).toBe(true)
    }
  })

  test("any other name is not, and a Dockerfile build may take an own one", () => {
    for (const name of NOT)
      expect({ name, own: isRailpackOwn(name) }).toEqual({ name, own: false })
    for (const name of ["RAILPACK_BUILD_CMD", "MISE_ENV"])
      expect(isNeverGivenArg(name, "dockerfile")).toBe(false)
  })
})
