import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup, configure } from '@testing-library/react'

// The pages are written in French unless a test file asks for English before it imports anything (see lib/i18n.test.ts).
try { if (typeof document !== 'undefined' && !localStorage.getItem('atlas-lang')) localStorage.setItem('atlas-lang', 'fr') } catch { /* no storage */ }

// Pages are loaded on demand: on a cold or busy machine (the publishing runner) the first import of one
// takes longer than the one second `findBy…` waits by default. The wait ends as soon as the page is there.
configure({ asyncUtilTimeout: 20000 })

afterEach(() => {
  cleanup()
})
