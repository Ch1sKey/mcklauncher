/**
 * Generate launcher icons from a PNG (default: icons/Logo.png).
 *
 * Uses `tauri icon` for platform bundles (ico, icns, AppX squares, Android, iOS, …)
 * and copies icon.ico → favicon.ico (Tauri does not emit favicon.ico).
 *
 * macOS `apple.icon` (liquid glass) still uses its own SVG in
 * icons/apple.icon/Assets/ — update that asset manually if needed.
 */

import { execSync } from 'node:child_process'
import { copyFileSync, existsSync, unlinkSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const iconsDir = join(appRoot, 'icons')
const defaultSource = join(iconsDir, 'Logo.png')

const sourceArg = resolve(process.argv[2] ?? defaultSource)

if (!existsSync(sourceArg)) {
	console.error(`Source icon not found: ${sourceArg}`)
	process.exit(1)
}

/** Tauri `icon` requires a square PNG; letterbox non-square sources on transparent canvas. */
async function ensureSquarePng(path) {
	const sharp = (await import('sharp')).default
	const meta = await sharp(path).metadata()
	const w = meta.width ?? 0
	const h = meta.height ?? 0
	if (w === h && w > 0) {
		return path
	}

	const side = Math.max(w, h, 1)
	const padded = sharp({
		create: {
			width: side,
			height: side,
			channels: 4,
			background: { r: 0, g: 0, b: 0, alpha: 0 },
		},
	}).composite([
		{
			input: await sharp(path)
				.png()
				.toBuffer(),
			top: Math.floor((side - h) / 2),
			left: Math.floor((side - w) / 2),
		},
	])

	const tmp = join(
		os.tmpdir(),
		`tauri-icon-source-${Math.random().toString(36).slice(2)}.png`,
	)
	await padded.png().toFile(tmp)
	console.log(`Source was ${w}×${h}; padded to ${side}×${side} square for generation.\n`)
	return tmp
}

let source = sourceArg
let tmpSquare = null
try {
	source = await ensureSquarePng(sourceArg)
	if (source !== sourceArg) {
		tmpSquare = source
	}
} catch (e) {
	console.error('Could not preprocess image for square sizing.', e)
	process.exit(1)
}

let tauriCli
try {
	const require = createRequire(join(appRoot, 'package.json'))
	tauriCli = require.resolve('@tauri-apps/cli/tauri.js')
} catch {
	console.error(
		'@tauri-apps/cli is not installed. Run `pnpm install` from the monorepo root, then retry.',
	)
	process.exit(1)
}

console.log(`Generating icons from:\n  ${sourceArg}${source !== sourceArg ? ` (normalized from non-square Logo.png)` : ''}\n`)

const sourceForCli = source.replaceAll('\\', '/')

try {
	execSync(`node "${tauriCli}" icon "${sourceForCli}" -o icons`, {
		cwd: appRoot,
		stdio: 'inherit',
	})

	const iconIco = join(iconsDir, 'icon.ico')
	const faviconIco = join(iconsDir, 'favicon.ico')

	if (!existsSync(iconIco)) {
		console.error(`Expected ${iconIco} after tauri icon`)
		process.exit(1)
	}

	copyFileSync(iconIco, faviconIco)
	console.log(`\nWrote ${faviconIco} (copy of icon.ico)`)
} finally {
	if (tmpSquare) {
		try {
			unlinkSync(tmpSquare)
		} catch {
			// ignore temp cleanup failures
		}
	}
}

console.log(
	'\nReminder: for macOS liquid-glass dock icons, replace icons/apple.icon/Assets/Modrinth logo.svg if you use apple.icon in the bundle.',
)
