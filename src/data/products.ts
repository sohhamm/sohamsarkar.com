import type {ImageMetadata} from 'astro'
import ritua from '../assets/products/marks/ritua.svg'
import superslate from '../assets/products/marks/superslate.svg'
import testerswap from '../assets/products/marks/testerswap.svg'
import superdivide from '../assets/products/marks/superdivide.svg'
import ratelimitbar from '../assets/products/marks/ratelimitbar.svg'
import saasclub from '../assets/products/marks/saasclub.svg'
import deploychecklist from '../assets/products/marks/deploychecklist.svg'
import ctcinhand from '../assets/products/marks/ctcinhand.svg'
import badgerdr from '../assets/products/marks/badgerdr.svg'
import reviewswap from '../assets/products/marks/reviewswap.svg'
import thirtylights from '../assets/products/marks/thirtylights.svg'
import spendtherest from '../assets/products/marks/spendtherest.svg'
import temporaryChat from '../assets/products/marks/temporary-chat-enforcer.png'
import type {Sculpture} from '../components/effects/sculptures'

export interface Product {
  title: string
  description: string
  mark: ImageMetadata
  link: string
  category: string
  status: 'Live' | 'Beta' | 'Coming Soon'
  stack: string[]
  sculpture: Sculpture
  accent: string
}

export const products: Product[] = [
  {
    title: 'Ritua',
    description:
      'A habit tracker with a score that recovers after a missed day. Plan rest days or pause for a trip.',
    mark: ritua,
    link: 'https://getritua.com',
    category: 'Habit tracker',
    status: 'Live',
    stack: ['React Native', 'Expo', 'SQLite'],
    sculpture: 'bloom',
    accent: '#ff905c',
  },
  {
    title: 'Superslate',
    description:
      'TypeScript starters for React, TanStack Start and Expo with sign-in, team invites and billing built in.',
    mark: superslate,
    link: 'https://superslate.dev',
    category: 'Developer tools',
    status: 'Live',
    stack: ['Bun', 'Hono', 'TanStack Start', 'Expo'],
    sculpture: 'layers',
    accent: '#78b5ff',
  },
  {
    title: 'TesterSwap',
    description:
      'Test another developer’s app to earn credits. Use them for feedback on your own Android or iOS build.',
    mark: testerswap,
    link: 'https://testerswap.com',
    category: 'App testing',
    status: 'Live',
    stack: ['React', 'Hono', 'PostgreSQL'],
    sculpture: 'helix',
    accent: '#71d9ca',
  },
  {
    title: 'SuperDivide',
    description:
      'Split a dinner bill or a whole trip. Scan a receipt, assign items to friends and see who owes whom.',
    mark: superdivide,
    link: 'https://superdivide.com',
    category: 'Shared expenses',
    status: 'Live',
    stack: ['React', 'Bun', 'PostgreSQL'],
    sculpture: 'split',
    accent: '#ffbb62',
  },
  {
    title: 'RateLimitBar',
    description:
      'Claude Code and Codex usage in the Mac menu bar, with alerts as you approach each limit and when it resets.',
    mark: ratelimitbar,
    link: 'https://ratelimitbar.com',
    category: 'macOS utility',
    status: 'Live',
    stack: ['Swift', 'SwiftUI', 'AppKit'],
    sculpture: 'pulse',
    accent: '#bb8bff',
  },
  {
    title: 'SaaS Club',
    description:
      'An AI search audit that shows which products get recommended to your buyers and which pages get cited.',
    mark: saasclub,
    link: 'https://saasclub.app',
    category: 'Search analytics',
    status: 'Live',
    stack: ['TanStack Start', 'Workers', 'D1'],
    sculpture: 'iris',
    accent: '#ff8152',
  },
  {
    title: 'Deploy Checklist',
    description:
      'Scan a site for launch blockers, from broken redirects to a stray noindex tag. Run the same checks in CI.',
    mark: deploychecklist,
    link: 'https://deploychecklist.dev',
    category: 'Developer tools',
    status: 'Live',
    stack: ['Astro', 'TypeScript', 'Workers'],
    sculpture: 'flight',
    accent: '#88caff',
  },
  {
    title: 'CTC in Hand',
    description:
      'Turn an Indian salary offer into monthly take-home pay. Compare deductions under the old and new tax regimes.',
    mark: ctcinhand,
    link: 'https://ctcinhand.in',
    category: 'Personal finance',
    status: 'Live',
    stack: ['TanStack Start', 'React', 'D1'],
    sculpture: 'print',
    accent: '#78e3b0',
  },
  {
    title: 'BadgerDR',
    description:
      'Track your site’s Ahrefs Domain Rating over time. Embed a live badge that updates with your score.',
    mark: badgerdr,
    link: 'https://badgerdr.com',
    category: 'Domain tracking',
    status: 'Live',
    stack: ['TanStack Start', 'Workers', 'D1'],
    sculpture: 'badger',
    accent: '#ffa868',
  },
  {
    title: 'ReviewSwap',
    description:
      'Ask another founder to try one task in your product. Get private notes on where they got stuck.',
    mark: reviewswap,
    link: 'https://reviewswap.app',
    category: 'Product feedback',
    status: 'Beta',
    stack: ['TanStack Start', 'Workers', 'D1'],
    sculpture: 'exchange',
    accent: '#c9a2ff',
  },
  {
    title: 'Temporary Chat Enforcer',
    description:
      'Start new chats in temporary mode on ChatGPT, Claude, Gemini, Grok and Perplexity. Get a warning if it’s off.',
    mark: temporaryChat,
    link: 'https://github.com/sohhamm/temporary-chat-enforcer',
    category: 'Browser extension',
    status: 'Live',
    stack: ['WXT', 'TypeScript', 'React'],
    sculpture: 'hourglass',
    accent: '#67dced',
  },
  {
    title: 'Thirty Lights',
    description:
      'Quit a habit or cut down. Every clear day turns on a light in your house, and a slip never turns one off.',
    mark: thirtylights,
    link: 'https://thirtylights.com',
    category: 'Quitting habits',
    status: 'Coming Soon',
    stack: ['React Native', 'Expo', 'SQLite'],
    sculpture: 'house',
    accent: '#cdf556',
  },
  {
    title: 'Spend the Rest',
    description:
      'A budget app with one number: what you can spend until payday. Bills and savings come out first.',
    mark: spendtherest,
    link: 'https://spendtherest.com',
    category: 'Payday budget',
    status: 'Coming Soon',
    stack: ['React Native', 'Expo', 'SQLite'],
    sculpture: 'purse',
    accent: '#ffcf5c',
  },
]

/** Attribute visits from the portfolio. */
export function productUrl(link: string) {
  const url = new URL(link)
  url.searchParams.set('ref', 'sohamsarkar.com')
  return url.href
}

export function productDomain(link: string) {
  return new URL(link).hostname.replace(/^www\./, '')
}
