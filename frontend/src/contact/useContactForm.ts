import { useState, type FormEvent } from 'react'
import { EMAIL } from '../data/profile'

/** Builds the mailto URL. Exported separately so the exact string can be tested. */
export function composeMailto({
  address,
  name,
  from,
  message,
}: {
  address: string
  name: string
  from: string
  message: string
}) {
  const subject = `Portfolio enquiry from ${name.trim()}`
  const body = `${message.trim()}\n\n---\n${name.trim()}\n${from.trim()}`
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/**
 * The contact form. The site has no server, so a valid message opens the
 * visitor's own mail app with everything already written in, and the page
 * says so plainly: they still have to press send there.
 */
export function useContactForm() {
  const [name, setName] = useState('')
  const [from, setFrom] = useState('')
  const [message, setMessage] = useState('')
  const [touched, setTouched] = useState(false)
  const [composed, setComposed] = useState(false)
  const [copied, setCopied] = useState(false)

  const problems = {
    name: name.trim().length < 2 ? 'tell me who you are' : '',
    from: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(from.trim()) ? '' : 'a reply address, so I can answer',
    message: message.trim().length < 10 ? 'a line or two about what you need' : '',
  }
  const valid = !problems.name && !problems.from && !problems.message

  function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!valid) return
    window.location.href = composeMailto({ address: EMAIL, name, from, message })
    setComposed(true)
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(EMAIL)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      /* clipboard blocked: the address is on screen anyway */
    }
  }

  function reset() {
    setName('')
    setFrom('')
    setMessage('')
    setTouched(false)
    setComposed(false)
  }

  return {
    name, setName,
    from, setFrom,
    message, setMessage,
    problems, touched, composed,
    submit, reset,
    address: EMAIL, copyAddress, copied,
  }
}
