import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup, configure } from '@testing-library/react'

// Pages are loaded on demand: on a cold or busy machine (the publishing runner) the first import of one
// takes longer than the one second `findBy…` waits by default. The wait ends as soon as the page is there.
configure({ asyncUtilTimeout: 20000 })

afterEach(() => {
  cleanup()
})
