/**
 * How a deploy's lines from the server are held (shared/deploy.ts): the last
 * of Docker's lines kept during a deploy, and lines drawn one at a time,
 * however fast they come, without filling memory. Split from
 * shared/deploy.ts, which would pass 500 lines with the plain view of a
 * deploy that builds (specs/016-build-from-source); it gives them on.
 */

/** The most of Docker's lines kept during a deploy (research R5): the last ones, where it says what went wrong. */
export const HELD_LINES = 500

/** How long, once a deploy has its answer, Docker's lines may take to be written after a failed start. */
export const LAST_LINES_MS = 1000

/** The last `limit` lines handed over, and how many came before them. Nothing else is held. */
export function keptLines(limit = HELD_LINES) {
  const lines: string[] = []
  let dropped = 0
  return {
    push(line: string): void {
      if (lines.length >= limit) {
        lines.shift()
        dropped++
      }
      lines.push(line)
    },
    get lines(): readonly string[] {
      return lines
    },
    /** How many lines came before the ones kept. */
    get dropped(): number {
      return dropped
    },
  }
}

/** Runs `work`, and lets a line that could not be written be lost: the command goes on. */
export async function quietly(work: () => unknown): Promise<void> {
  try {
    await work()
  } catch {
    // Lost, like a line nobody reads.
  }
}

/**
 * Draws lines one at a time, in order. While `draw` is still busy with one,
 * at most `limit` newer lines are held; past that the oldest held line is
 * dropped and counted. A terminal or pipe slower than the lines must not fill
 * memory instead. `dropped` hears how many were left out before the next line
 * is drawn.
 */
export function heldLines(
  draw: (line: string) => unknown,
  dropped: (count: number) => unknown,
  limit = HELD_LINES
) {
  const held: string[] = []
  let lost = 0
  let pumping: Promise<void> | undefined

  const report = async () => {
    if (lost === 0) return
    const count = lost
    lost = 0
    await quietly(() => dropped(count))
  }

  async function pump(): Promise<void> {
    for (let line = held.shift(); line !== undefined; line = held.shift()) {
      // Whatever was dropped came before this line.
      await report()
      const next = line
      await quietly(() => draw(next))
    }
    pumping = undefined
  }

  return {
    push(line: string): void {
      if (held.length >= limit) {
        held.shift()
        lost++
      }
      held.push(line)
      pumping ??= pump()
    },
    /** Waits until every held line is drawn, for `ms` at most. Lines still held then are left out and counted. */
    async finish(ms: number): Promise<void> {
      if (pumping) {
        let timer: ReturnType<typeof setTimeout> | undefined
        await Promise.race([
          pumping,
          new Promise((resolve) => (timer = setTimeout(resolve, ms))),
        ])
        clearTimeout(timer)
      }
      lost += held.length
      held.length = 0
      await report()
    },
  }
}
