export type DefaultInstanceIcon = {
	id: string
	name: string
	url: string
}

const iconModules = import.meta.glob<string>('../assets/instance-icons/*.{png,jpg,jpeg,webp,svg,gif}', {
	eager: true,
	query: '?url',
	import: 'default',
})

function formatIconName(filePath: string) {
	const base = filePath.split('/').pop() ?? filePath
	return base.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
}

export function listDefaultInstanceIcons(): DefaultInstanceIcon[] {
	return Object.entries(iconModules)
		.map(([path, url]) => ({
			id: path,
			name: formatIconName(path),
			url,
		}))
		.sort((a, b) => a.name.localeCompare(b.name))
}
