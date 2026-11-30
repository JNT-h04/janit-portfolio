import { useMemo, useState } from 'react'
import CyberLayout from './layout/CyberLayout'
import { TerminalContext } from './terminal/context'

export default function App() {
  const [terminalOpen, setTerminalOpen] = useState(false)
  const terminal = useMemo(() => ({ open: terminalOpen, setOpen: setTerminalOpen }), [terminalOpen])

  return (
    <TerminalContext.Provider value={terminal}>
      <CyberLayout />
    </TerminalContext.Provider>
  )
}
