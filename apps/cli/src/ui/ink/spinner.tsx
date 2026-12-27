/**
 * Work in progress at a terminal (`Ui.step`): a spinner in the brand's blue,
 * as the boards draw it and as a deploy's stage has it (ui/parts/stages.tsx),
 * then the step's label.
 */
import { Text } from "ink"
import { useEffect, useState } from "react"

import { useTheme } from "../terminal/theme"

const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]

export function Spinner({ label }: { label: string }) {
  const theme = useTheme()
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    const timer = setInterval(
      () => setFrame((current) => (current + 1) % FRAMES.length),
      80
    )
    return () => clearInterval(timer)
  }, [])
  return (
    <Text>
      <Text color={theme.brand}>{FRAMES[frame]}</Text> {label}…
    </Text>
  )
}
