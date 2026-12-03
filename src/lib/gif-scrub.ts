const GIF87A = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61];
const GIF89A = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];
const ALLOWED_APP_IDS = new Set(['NETSCAPE2.0', 'ANIMEXTS1.0']);

function matchesBytes(buf: Uint8Array, expected: number[]): boolean {
	if (buf.length < expected.length) return false;
	for (let i = 0; i < expected.length; i += 1) {
		if (buf[i] !== expected[i]) return false;
	}
	return true;
}

function skipSubBlocks(data: Uint8Array, offset: number): number {
	let pos = offset;
	while (pos < data.length) {
		const size = data[pos];
		pos += 1;
		if (size === 0) {
			return pos;
		}
		if (pos + size > data.length) {
			throw new Error('Malformed GIF sub-block');
		}
		pos += size;
	}
	throw new Error('Unexpected end of GIF sub-blocks');
}

/**
 * Validates GIF87a/GIF89a structure and losslessly strips all Comment, Plain Text,
 * and non-looping Application Extensions (such as XMP, Photoshop, or software metadata)
 * while preserving animation frames, timing, transparency, and looping.
 */
export function scrubGifBytes(input: Uint8Array): Uint8Array {
	if (input.length < 14 || (!matchesBytes(input, GIF87A) && !matchesBytes(input, GIF89A))) {
		throw new Error('File is not a valid GIF image.');
	}

	const chunks: Uint8Array[] = [];

	// Header (6 bytes) + Logical Screen Descriptor (7 bytes)
	let pos = 13;
	const packed = input[10];
	if (packed & 0x80) {
		const gctSize = 3 * (1 << ((packed & 0x07) + 1));
		pos += gctSize;
	}
	if (pos > input.length) {
		throw new Error('Malformed GIF header.');
	}
	chunks.push(input.subarray(0, pos));

	let hasImage = false;
	let hasTrailer = false;

	while (pos < input.length) {
		const introducer = input[pos];

		// Skip stray null padding bytes occasionally emitted by some GIF encoders
		if (introducer === 0x00) {
			pos += 1;
			continue;
		}

		// GIF Trailer (end of stream)
		if (introducer === 0x3b) {
			chunks.push(input.subarray(pos, pos + 1));
			hasTrailer = true;
			break;
		}

		// Image Descriptor
		if (introducer === 0x2c) {
			hasImage = true;
			const start = pos;
			if (pos + 10 > input.length) {
				throw new Error('Malformed GIF image descriptor.');
			}
			const imgPacked = input[pos + 9];
			pos += 10;
			if (imgPacked & 0x80) {
				const lctSize = 3 * (1 << ((imgPacked & 0x07) + 1));
				pos += lctSize;
			}
			// LZW minimum code size byte
			if (pos >= input.length) {
				throw new Error('Malformed GIF image data.');
			}
			pos += 1;
			pos = skipSubBlocks(input, pos);
			chunks.push(input.subarray(start, pos));
			continue;
		}

		// Extension block
		if (introducer === 0x21) {
			const start = pos;
			if (pos + 2 > input.length) {
				throw new Error('Malformed GIF extension.');
			}
			const label = input[pos + 1];

			// Graphic Control Extension (frame delay & transparency) — keep
			if (label === 0xf9) {
				pos = skipSubBlocks(input, pos + 2);
				chunks.push(input.subarray(start, pos));
				continue;
			}

			// Application Extension — keep ONLY looping extensions (NETSCAPE2.0 / ANIMEXTS1.0)
			if (label === 0xff) {
				const blockSize = input[pos + 2];
				let appId = '';
				if (blockSize === 11 && pos + 3 + 11 <= input.length) {
					appId = String.fromCharCode(...input.subarray(pos + 3, pos + 14));
				}
				pos = skipSubBlocks(input, pos + 2);
				if (ALLOWED_APP_IDS.has(appId)) {
					chunks.push(input.subarray(start, pos));
				}
				continue;
			}

			// Comment Extension (0xFE), Plain Text (0x01), or unknown metadata — strip
			pos = skipSubBlocks(input, pos + 2);
			continue;
		}

		throw new Error(`Unexpected GIF block byte: 0x${introducer.toString(16)}`);
	}

	if (!hasImage) {
		throw new Error('GIF contains no image frames.');
	}

	if (!hasTrailer) {
		chunks.push(new Uint8Array([0x3b]));
	}

	const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
	const output = new Uint8Array(totalLength);
	let writePos = 0;
	for (const chunk of chunks) {
		output.set(chunk, writePos);
		writePos += chunk.length;
	}
	return output;
}
