import profile from './profile.json'

/** Who I am, what I know and how to reach me. Edit profile.json and the site follows. */
export type Profile = {
  name: string
  role: string
  location: string
  tagline: string
  about: string[]
  highlights: string[]
  skills: { group: string; items: string[] }[]
  experience: {
    company: string
    url?: string
    about: string
    title: string
    period: string
    location?: string
    points: string[]
    stack: string[]
  }[]
  education: { school: string; degree: string; period: string; detail: string }[]
  certifications: string[]
  links: { label: string; url: string }[]
}

export const PROFILE: Profile = profile

/** The plain email address, taken from the mailto link so it is written down once. */
export const EMAIL = PROFILE.links.find((l) => l.url.startsWith('mailto:'))?.url.replace('mailto:', '') ?? ''
