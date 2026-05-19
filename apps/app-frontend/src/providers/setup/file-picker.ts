import { provideFilePicker } from '@modrinth/ui'
import { convertFileSrc } from '@tauri-apps/api/core'
import { open } from '@tauri-apps/plugin-dialog'
import { readFile } from '@tauri-apps/plugin-fs'

import { getInstanceIconPicker } from '@/providers/instance-icon-picker'

function getFileName(path: string, fallback: string) {
	return path.split(/[\\/]/).pop() || fallback
}

function mimeTypeForFileName(fileName: string): string | undefined {
	const extension = fileName.split('.').pop()?.toLowerCase()
	switch (extension) {
		case 'png':
			return 'image/png'
		case 'jpg':
		case 'jpeg':
			return 'image/jpeg'
		case 'gif':
			return 'image/gif'
		case 'webp':
			return 'image/webp'
		case 'svg':
			return 'image/svg+xml'
		default:
			return undefined
	}
}

async function createFileFromPath(path: string, fallbackName: string, type?: string) {
	const bytes = await readFile(path)
	const name = getFileName(path, fallbackName)
	return new File([bytes], name, type ? { type } : undefined)
}

async function pickImageFromDialog() {
	const result = await open({
		multiple: false,
		filters: [{ name: 'Image', extensions: ['png', 'jpeg', 'jpg', 'svg', 'webp', 'gif'] }],
	})
	if (!result) return null
	const path = result.path ?? result
	if (!path) return null
	const file = await createFileFromPath(path, 'icon')
	return { file, path, previewUrl: convertFileSrc(path) }
}

export function setupFilePickerProvider() {
	provideFilePicker({
		async pickImage() {
			const picker = getInstanceIconPicker()
			if (picker) {
				const result = await picker.pick()
				if (!result) return null

				if (result.source === 'file') {
					const file = await createFileFromPath(result.path, 'icon')
					return { file, path: result.path, previewUrl: convertFileSrc(result.path) }
				}

				const type = mimeTypeForFileName(result.fileName)
				const file = new File([result.bytes], result.fileName, type ? { type } : undefined)
				return {
					file,
					previewUrl: URL.createObjectURL(file),
				}
			}

			return pickImageFromDialog()
		},
		async pickModpackFile() {
			const result = await open({
				multiple: false,
				filters: [{ name: 'Modpack', extensions: ['mrpack'] }],
			})
			if (!result) return null
			const path = result.path ?? result
			if (!path) return null
			const file = await createFileFromPath(
				path,
				'modpack.mrpack',
				'application/x-modrinth-modpack+zip',
			)
			return { file, path, previewUrl: '' }
		},
	})
}
