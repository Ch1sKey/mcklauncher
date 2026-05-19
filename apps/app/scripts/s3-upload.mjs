import { readFileSync } from 'node:fs'
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

const CONTENT_TYPES = {
	'.json': 'application/json',
	'.exe': 'application/vnd.microsoft.portable-executable',
	'.zip': 'application/zip',
}

function contentTypeFor(fileName) {
	const dot = fileName.lastIndexOf('.')
	const ext = dot === -1 ? '' : fileName.slice(dot)
	return CONTENT_TYPES[ext] ?? 'application/octet-stream'
}

/** @param {Record<string, string>} pipeline */
export function createS3Client(pipeline) {
	/** @type {import('@aws-sdk/client-s3').S3ClientConfig} */
	const config = {
		region: pipeline.AWS_REGION,
		credentials: {
			accessKeyId: pipeline.AWS_ACCESS_KEY_ID,
			secretAccessKey: pipeline.AWS_SECRET_ACCESS_KEY,
		},
		requestChecksumCalculation: 'WHEN_REQUIRED',
		responseChecksumValidation: 'WHEN_REQUIRED',
	}

	if (pipeline.AWS_ENDPOINT_URL) {
		config.endpoint = pipeline.AWS_ENDPOINT_URL
	}

	if (pipeline.AWS_S3_FORCE_PATH_STYLE === 'true') {
		config.forcePathStyle = true
	}

	return new S3Client(config)
}

/**
 * @param {S3Client} client
 * @param {string} bucket
 * @param {string} key
 * @param {string} filePath
 */
export async function putLocalFile(client, bucket, key, filePath) {
	const body = readFileSync(filePath)
	const fileName = key.split('/').pop() ?? key

	console.log(`Uploading s3://${bucket}/${key} (${body.length} bytes)`)

	await client.send(
		new PutObjectCommand({
			Bucket: bucket,
			Key: key,
			Body: body,
			ContentType: contentTypeFor(fileName),
		}),
	)
}
