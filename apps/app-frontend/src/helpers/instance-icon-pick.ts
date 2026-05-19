export type InstanceIconPickResult =
	| { source: 'file'; path: string }
	| { source: 'default'; bytes: Uint8Array; fileName: string }
