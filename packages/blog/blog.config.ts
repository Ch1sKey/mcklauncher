import * as path from 'path'

import { repoPath } from './utils'

/**
 * The glob pattern to find all markdown articles which should be compiled.
 */
export const ARTICLES_GLOB = repoPath('packages/blog/articles/**/*.md')

/**
 * The directory where compiled articles are stored.
 */
export const COMPILED_DIR = repoPath('packages/blog/compiled')
export const ROOT_FILE = path.join(COMPILED_DIR, 'index.ts')

/**
 * The source directory for public assets used in articles.
 */
export const PUBLIC_SRC = repoPath('packages/blog/public')

/**
 * Optional copy targets for article public assets (e.g. website static dirs).
 * Empty when no web frontend is present in the monorepo.
 */
export const PUBLIC_LOCATIONS: string[] = []

/**
 * Feed output paths under packages/blog/public (used by compile tooling).
 */
export const RSS_PATH = repoPath('packages/blog/public/feed/rss.xml')
export const JSON_PATH = repoPath('packages/blog/public/feed/articles.json')

/**
 * The base URL of the Modrinth site, used for the RSS feed.
 */
export const SITE_URL = 'https://modrinth.com'
