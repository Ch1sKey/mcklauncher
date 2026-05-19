/**
 * Build MCKLauncher for Windows and upload to S3 (installer + in-app updater).
 *
 * Configuration: apps/app/pipeline-envs.json (copy from pipeline-envs-example.json).
 *
 * Usage (from repo root):
 *   node apps/app/scripts/publish-windows-release.mjs
 *   node apps/app/scripts/publish-windows-release.mjs --no-build
 *   node apps/app/scripts/publish-windows-release.mjs --no-upload
 *   node apps/app/scripts/publish-windows-release.mjs --config path/to/pipeline-envs.json
 */

import { spawnSync } from 'node:child_process'
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createS3Client, putLocalFile } from './s3-upload.mjs'

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = join(appRoot, '..', '..')
const defaultConfigPath = join(appRoot, 'pipeline-envs.json')
const exampleConfigPath = join(appRoot, 'pipeline-envs-example.json')

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const configFlagIndex = args.indexOf('--config')
const configPath =
	configFlagIndex !== -1 ? args[configFlagIndex + 1] : defaultConfigPath

const skipBuild = flags.has('--no-build')
const skipUpload = flags.has('--no-upload')

const PLACEHOLDER_PATTERN = /^(REPLACE_ME|CHANGEME|TODO)$/i

function loadPipelineConfig(filePath) {
	if (!existsSync(filePath)) {
		console.error(`Pipeline config not found: ${filePath}`)
		if (existsSync(exampleConfigPath)) {
			console.error(
				`Copy the example and fill in your values:\n  cp apps/app/pipeline-envs-example.json apps/app/pipeline-envs.json`,
			)
		}
		process.exit(1)
	}

	let parsed
	try {
		parsed = JSON.parse(readFileSync(filePath, 'utf8'))
	} catch (error) {
		console.error(`Failed to parse ${filePath}: ${error.message}`)
		process.exit(1)
	}

	const config = {}
	for (const [key, value] of Object.entries(parsed)) {
		if (key.startsWith('_') || key.startsWith('$')) continue
		if (value === null || value === undefined) continue
		if (typeof value !== 'string') {
			console.error(`Invalid value for "${key}" in ${filePath}: expected a string`)
			process.exit(1)
		}
		config[key] = value.trim()
	}

	return config
}

function requireConfig(config, key, { when = true } = {}) {
	if (!when) return undefined

	const value = config[key]
	if (value === undefined || value === '') {
		console.error(`Missing required pipeline config: ${key}`)
		console.error(`Set it in ${configPath}`)
		process.exit(1)
	}
	if (PLACEHOLDER_PATTERN.test(value)) {
		console.error(`Pipeline config "${key}" still has placeholder value: ${value}`)
		process.exit(1)
	}
	return value
}

function applyConfigToProcessEnv(config) {
	for (const [key, value] of Object.entries(config)) {
		if (value !== '') {
			process.env[key] = value
		}
	}
}

function run(command, options = {}) {
	console.log(`\n> ${command}`)
	const result = spawnSync(command, {
		shell: true,
		stdio: 'inherit',
		cwd: options.cwd ?? repoRoot,
		env: { ...process.env, ...options.env },
	})
	if (result.status !== 0) {
		process.exit(result.status ?? 1)
	}
}

function readTrimmed(path) {
	return readFileSync(path, 'utf8').trim()
}

function setPackageVersions(version) {
	const targets = [
		join(appRoot, 'Cargo.toml'),
		join(repoRoot, 'packages', 'app-lib', 'Cargo.toml'),
		join(repoRoot, 'apps', 'app-frontend', 'package.json'),
	]
	for (const file of targets) {
		if (file.endsWith('.json')) {
			const json = JSON.parse(readFileSync(file, 'utf8'))
			json.version = version
			writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`)
		} else {
			const content = readFileSync(file, 'utf8')
			writeFileSync(
				file,
				content.replace(/^version = ".*"$/m, `version = "${version}"`),
			)
		}
	}
}

function artifactPaths(productName, version) {
	const nsisDir = join(repoRoot, 'target', 'release', 'bundle', 'nsis')
	const base = `${productName}_${version}_x64-setup`
	return {
		nsisDir,
		installerExe: join(nsisDir, `${base}.exe`),
		updateZip: join(nsisDir, `${base}.nsis.zip`),
		updateSig: join(nsisDir, `${base}.nsis.zip.sig`),
	}
}

function buildUpdatesJson({ productName, version, baseUrl, signature, notes }) {
	const updateFileName = `${productName}_${version}_x64-setup.nsis.zip`
	const installerFileName = `${productName}_${version}_x64-setup.exe`
	const versionPrefix = `${baseUrl}/versions/${version}/windows`

	return {
		version,
		notes: notes ?? `${productName} ${version}`,
		pub_date: new Date().toISOString(),
		platforms: {
			'windows-x86_64': {
				signature,
				url: `${versionPrefix}/${encodeURIComponent(updateFileName)}`,
				install_urls: [
					`${versionPrefix}/${encodeURIComponent(installerFileName)}`,
				],
			},
		},
	}
}

async function uploadReleaseToS3(pipeline, { bucket, version, stagingDir, windowsStaging }) {
	const client = createS3Client(pipeline)
	const windowsPrefix = `versions/${version}/windows`

	await putLocalFile(client, bucket, 'updates.json', join(stagingDir, 'updates.json'))

	for (const fileName of readdirSync(windowsStaging)) {
		const filePath = join(windowsStaging, fileName)
		await putLocalFile(client, bucket, `${windowsPrefix}/${fileName}`, filePath)
	}
}

async function main() {
	const pipeline = loadPipelineConfig(configPath)

	requireConfig(pipeline, 'VERSION')
	requireConfig(pipeline, 'RELEASE_BASE_URL')
	if (!skipBuild) {
		requireConfig(pipeline, 'TAURI_SIGNING_PRIVATE_KEY')
	}
	if (!skipUpload) {
		requireConfig(pipeline, 'AWS_ACCESS_KEY_ID')
		requireConfig(pipeline, 'AWS_SECRET_ACCESS_KEY')
		requireConfig(pipeline, 'AWS_BUCKET')
		requireConfig(pipeline, 'AWS_REGION')
	}

	applyConfigToProcessEnv(pipeline)

	const productName = pipeline.PRODUCT_NAME || 'MCKLauncher'
	const releaseConfig =
		pipeline.TAURI_RELEASE_CONFIG || 'tauri-release.mcklauncher.conf.json'
	const version = pipeline.VERSION.replace(/^v/, '')
	const releaseBaseUrl = pipeline.RELEASE_BASE_URL.replace(/\/$/, '')
	const bucket = pipeline.AWS_BUCKET

	console.log(`Pipeline config: ${configPath}`)
	console.log(`Product: ${productName}`)
	console.log(`Version: ${version}`)
	console.log(`Release base URL: ${releaseBaseUrl}`)

	setPackageVersions(version)

	if (!skipBuild) {
		run(
			`pnpm --filter=@modrinth/app exec tauri build --config ${releaseConfig} --bundles nsis,updater`,
		)
	}

	const paths = artifactPaths(productName, version)
	for (const path of [paths.installerExe, paths.updateZip, paths.updateSig]) {
		if (!existsSync(path)) {
			console.error('Build artifacts not found. Expected:')
			console.error(`  ${paths.installerExe}`)
			console.error(`  ${paths.updateZip}`)
			console.error(`  ${paths.updateSig}`)
			process.exit(1)
		}
	}

	const stagingDir = join(repoRoot, 'dist', 'mcklauncher-release', version)
	const windowsStaging = join(stagingDir, 'windows')
	mkdirSync(windowsStaging, { recursive: true })

	copyFileSync(
		paths.installerExe,
		join(windowsStaging, `${productName}_${version}_x64-setup.exe`),
	)
	copyFileSync(
		paths.updateZip,
		join(windowsStaging, `${productName}_${version}_x64-setup.nsis.zip`),
	)

	const notesPath = join(repoRoot, 'dist', 'mcklauncher-release', 'release-notes.md')
	let notes
	try {
		notes = readFileSync(notesPath, 'utf8').trim()
	} catch {
		notes = `${productName} ${version}`
	}

	const updatesJson = buildUpdatesJson({
		productName,
		version,
		baseUrl: releaseBaseUrl,
		signature: readTrimmed(paths.updateSig),
		notes,
	})

	const updatesJsonPath = join(stagingDir, 'updates.json')
	writeFileSync(updatesJsonPath, `${JSON.stringify(updatesJson, null, 2)}\n`)

	console.log('\n--- Staged for upload ---')
	console.log(stagingDir)
	console.log('\nupdates.json:')
	console.log(readFileSync(updatesJsonPath, 'utf8'))

	console.log('\n--- S3 layout (after upload) ---')
	console.log(`s3://${bucket}/updates.json`)
	console.log(
		`s3://${bucket}/versions/${version}/windows/${productName}_${version}_x64-setup.exe`,
	)
	console.log(
		`s3://${bucket}/versions/${version}/windows/${productName}_${version}_x64-setup.nsis.zip`,
	)

	if (skipUpload) {
		console.log('\nSkipping upload (--no-upload).')
		return
	}

	console.log('\n--- Uploading to S3 ---')
	try {
		await uploadReleaseToS3(pipeline, {
			bucket,
			version,
			stagingDir,
			windowsStaging,
		})
	} catch (error) {
		console.error('\nS3 upload failed:', error.message ?? error)
		process.exit(1)
	}

	console.log('\nUpload complete.')
	console.log(`Updater endpoint: ${releaseBaseUrl}/updates.json`)
}

main().catch((error) => {
	console.error(error)
	process.exit(1)
})
