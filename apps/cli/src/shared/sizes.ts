/**
 * A size in bytes as the boards write it: "27 MB". The app's add-server
 * screen and `zekno deploy`'s first run both say the runner's size so.
 */
export const megabytes = (bytes: number): string =>
  `${Math.max(1, Math.round(bytes / 1_000_000))} MB`

/**
 * A size of a server's disk in decimal GB, as `zekno doctor` writes it
 * (ops/doctor-words.ts, `freeText`; specs/016-build-from-source,
 * design/lines.md, "Example values": 3 GiB is 3 GB): whole gigabytes.
 */
export const gigabytes = (bytes: number): string =>
  `${Math.max(1, Math.round(bytes / 1e9))} GB`

/**
 * Free disk below a floor, in decimal GB to one place (R14's `1.4 GB`), a
 * last `.0` left out, rounded down. `freeAndFloor` keeps it below the floor
 * as shown.
 */
export const freeGigabytes = (bytes: number): string =>
  `${String(Math.floor(bytes / 1e8) / 10)} GB`

/**
 * Free disk and the floor it fell below, as R14 says them: the free disk
 * by `freeGigabytes`, the floor whole by `gigabytes`. When the free disk so
 * shown is not below the floor so shown (3.0 GB up to a floor of 3 GiB,
 * which is 3.22 GB, or a little past it to an upload, whose piece is taken
 * off first), both to one place, the free disk rounded down and the floor
 * up (`3.2 GB` below `3.3 GB`), so the free disk always reads below the
 * floor.
 */
export function freeAndFloor(
  free: number,
  floor: number
): { free: string; floor: string } {
  const tenths = Math.floor(free / 1e8)
  const whole = Math.max(1, Math.round(floor / 1e9))
  if (tenths < whole * 10)
    return { free: freeGigabytes(free), floor: gigabytes(floor) }
  const up = Math.ceil(floor / 1e8)
  return {
    free: `${(tenths / 10).toFixed(1)} GB`,
    floor: `${(up / 10).toFixed(1)} GB`,
  }
}
