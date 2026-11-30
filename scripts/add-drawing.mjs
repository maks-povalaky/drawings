#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const BUCKET_NAME = 'drawings-pravylo';
const CATALOG_PATH = resolve(process.cwd(), 'src/data/drawings.json');

function slugify(value) {
	return value
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

function hasCommand(command) {
	try {
		execFileSync('which', [command], { stdio: 'ignore' });
		return true;
	} catch {
		return false;
	}
}

function scrubGifMetadata(inputPath, outputPath) {
	if (hasCommand('exiftool')) {
		execFileSync('exiftool', ['-all=', '-o', outputPath, inputPath], { stdio: 'inherit' });
		return 'exiftool';
	}

	if (hasCommand('ffmpeg')) {
		execFileSync(
			'ffmpeg',
			[
				'-y',
				'-loglevel',
				'error',
				'-i',
				inputPath,
				'-map_metadata',
				'-1',
				'-vf',
				'split[s0][s1];[s0]palettegen=reserve_transparent=1[p];[s1][p]paletteuse',
				outputPath,
			],
			{ stdio: 'inherit' },
		);
		return 'ffmpeg';
	}

	throw new Error(
		'No metadata scrubbing tool found. Install either `exiftool` or `ffmpeg` (e.g., `brew install exiftool` or `brew install ffmpeg`).',
	);
}

const { values } = parseArgs({
	options: {
		file: { type: 'string', short: 'f' },
		author: { type: 'string', short: 'a' },
		title: { type: 'string', short: 't' },
		alt: { type: 'string' },
		id: { type: 'string' },
		local: { type: 'boolean', default: false },
		remote: { type: 'boolean', default: false },
		help: { type: 'boolean', short: 'h', default: false },
	},
});

if (values.help || !values.file || !values.author) {
	console.log(`Usage:
  pnpm add-drawing --file ./path/to/cat.gif --author "Maya" [--title "Space Cat"] [--alt "Description"] [--remote | --local]

Options:
  -f, --file    Path to the source .gif file (required)
  -a, --author  Child's first name only (required)
  -t, --title   Optional short title for the drawing
      --alt     Optional accessible description of the drawing
      --id      Optional custom slug ID (auto-generated from author + title/filename)
      --remote  Upload to the live Cloudflare R2 bucket (${BUCKET_NAME})
      --local   Upload to the local Wrangler R2 simulation (default if neither --remote nor --local is passed)
`);
	process.exit(values.help ? 0 : 1);
}

if (values.local && values.remote) {
	console.error('Choose either --local or --remote, not both.');
	process.exit(1);
}

const inputPath = resolve(values.file);
if (!existsSync(inputPath)) {
	console.error(`File not found: ${inputPath}`);
	process.exit(1);
}
if (extname(inputPath).toLowerCase() !== '.gif') {
	console.error('Only .gif files are supported.');
	process.exit(1);
}

const author = values.author.trim();
if (/\s/.test(author)) {
	console.warn(
		`Warning: "${author}" contains a space. Remember to use first names only (no surnames).`,
	);
}

const baseSlug =
	values.id?.trim() ||
	slugify(
		values.title
			? `${author}-${values.title}`
			: `${author}-${basename(inputPath, extname(inputPath))}`,
	);

if (!baseSlug || !/^[a-z0-9-]+$/.test(baseSlug)) {
	console.error(`Could not build a valid slug ID from "${baseSlug}". Pass --id explicitly.`);
	process.exit(1);
}

const objectKey = `${baseSlug}.gif`;
const catalog = JSON.parse(readFileSync(CATALOG_PATH, 'utf8'));

if (catalog.some((entry) => entry.id === baseSlug || entry.file === objectKey)) {
	console.error(`A drawing with id "${baseSlug}" or file "${objectKey}" already exists in src/data/drawings.json.`);
	process.exit(1);
}

const workDir = mkdtempSync(join(tmpdir(), 'drawings-scrub-'));
const cleanPath = join(workDir, objectKey);

try {
	const tool = scrubGifMetadata(inputPath, cleanPath);
	console.log(`Scrubbed GIF metadata with ${tool}: ${objectKey}`);

	const targetFlag = values.remote ? '--remote' : '--local';
	execFileSync(
		'pnpm',
		[
			'exec',
			'wrangler',
			'r2',
			'object',
			'put',
			`${BUCKET_NAME}/${objectKey}`,
			`--file=${cleanPath}`,
			'--content-type=image/gif',
			targetFlag,
		],
		{ stdio: 'inherit' },
	);

	const nextEntry = {
		id: baseSlug,
		author,
		file: objectKey,
		...(values.title ? { title: values.title.trim() } : {}),
		...(values.alt ? { alt: values.alt.trim() } : {}),
	};

	catalog.unshift(nextEntry);
	writeFileSync(CATALOG_PATH, `${JSON.stringify(catalog, null, '\t')}\n`, 'utf8');
	console.log(`Added "${baseSlug}" to src/data/drawings.json (${targetFlag.slice(2)} R2).`);
} finally {
	rmSync(workDir, { recursive: true, force: true });
}
