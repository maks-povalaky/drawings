#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	unlinkSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

const BUCKET_NAME = 'drawings-pravylo';
const INBOX_DIR = resolve(process.cwd(), 'assets/images');
const CATALOG_PATH = resolve(process.cwd(), 'src/data/drawings.json');

function slugify(value) {
	return value
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

function toDisplayTitle(raw) {
	const cleaned = raw
		.replace(/\.gif$/i, '')
		.replace(/[_-]+/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	if (!cleaned) return '';
	return cleaned.replace(/\b([a-z])/g, (char) => char.toUpperCase());
}

function parseFilename(filename) {
	const stem = filename.replace(/\.gif$/i, '').trim();

	// Support "Title by FirstName.gif" (spaces, hyphens, or underscores)
	const byMatch = stem.match(/^(.+?)[\s_-]+by[\s_-]+([a-zA-Z\u00C0-\u024F']+)$/i);
	if (byMatch) {
		return {
			suggestedAuthor: toDisplayTitle(byMatch[2]),
			suggestedTitle: toDisplayTitle(byMatch[1]),
		};
	}

	// Support "FirstName - Title.gif" or "FirstName__Title.gif"
	const separatorMatch = stem.match(/^(.+?)(?:\s+-\s+|__)(.+)$/);
	if (separatorMatch) {
		return {
			suggestedAuthor: toDisplayTitle(separatorMatch[1]),
			suggestedTitle: toDisplayTitle(separatorMatch[2]),
		};
	}

	return {
		suggestedAuthor: '',
		suggestedTitle: toDisplayTitle(stem),
	};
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
		'No metadata scrubbing tool found. Install either `exiftool` or `ffmpeg` (`brew install exiftool` or `brew install ffmpeg`).',
	);
}

function makeUniqueSlug(baseSlug, catalog) {
	const existingIds = new Set(catalog.map((entry) => entry.id));
	const existingFiles = new Set(catalog.map((entry) => entry.file));

	let candidate = baseSlug;
	let suffix = 2;
	while (existingIds.has(candidate) || existingFiles.has(`${candidate}.gif`)) {
		candidate = `${baseSlug}-${suffix}`;
		suffix += 1;
	}
	return candidate;
}

const { values } = parseArgs({
	options: {
		author: { type: 'string', short: 'a' },
		local: { type: 'boolean', default: false },
		yes: { type: 'boolean', short: 'y', default: false },
		push: { type: 'boolean', default: false },
		help: { type: 'boolean', short: 'h', default: false },
	},
});

if (values.help) {
	console.log(`Usage:
  Drop .gif files into assets/images/ and run:
  pnpm upload [options]

Filename tip:
  Name files "Emma - Silly Cat.gif" to pre-fill both author and title automatically.

Options:
  -a, --author <name>  Default first name for all files in this batch
  -y, --yes            Accept suggested names/titles without prompting (non-interactive)
      --local          Upload to local Wrangler R2 simulation instead of production
      --push           Commit src/data/drawings.json and push to main after uploading
  -h, --help           Show this help
`);
	process.exit(0);
}

mkdirSync(INBOX_DIR, { recursive: true });

const allEntries = readdirSync(INBOX_DIR)
	.filter((name) => name !== '.gitkeep' && name !== '.DS_Store')
	.sort((a, b) => a.localeCompare(b));

const gifFiles = allEntries.filter((name) => extname(name).toLowerCase() === '.gif');
const skippedFiles = allEntries.filter((name) => extname(name).toLowerCase() !== '.gif');

if (skippedFiles.length > 0) {
	console.warn(`Skipping non-GIF files in assets/images/: ${skippedFiles.join(', ')}`);
}

if (gifFiles.length === 0) {
	console.log('No .gif files found in assets/images/. Drop some GIFs there and run `pnpm upload`.');
	process.exit(0);
}

const interactive = !values.yes && process.stdin.isTTY;
const rl = interactive
	? createInterface({ input: process.stdin, output: process.stdout })
	: null;

const targetFlag = values.local ? '--local' : '--remote';
const catalog = JSON.parse(readFileSync(CATALOG_PATH, 'utf8'));
let lastAuthor = values.author?.trim() || '';
const uploaded = [];

try {
	console.log(
		`Found ${gifFiles.length} GIF${gifFiles.length === 1 ? '' : 's'} in assets/images/ (target: ${targetFlag.slice(2)} R2).\n`,
	);

	for (const [index, filename] of gifFiles.entries()) {
		const sourcePath = join(INBOX_DIR, filename);
		const { suggestedAuthor, suggestedTitle } = parseFilename(filename);
		const defaultAuthor = suggestedAuthor || lastAuthor;

		console.log(`[${index + 1}/${gifFiles.length}] ${filename}`);

		let author = defaultAuthor;
		let title = suggestedTitle;
		let alt = '';

		if (rl) {
			while (!author || true) {
				const promptLabel = defaultAuthor
					? `  First name [${defaultAuthor}]: `
					: '  First name: ';
				const answer = (await rl.question(promptLabel)).trim();
				author = answer || defaultAuthor;
				if (author) break;
				console.log('  Please enter the artist’s first name.');
			}

			if (/\s/.test(author)) {
				console.warn(`  Warning: "${author}" contains a space — remember to use first names only.`);
			}

			const titlePrompt = suggestedTitle
				? `  Title [${suggestedTitle}] (type "-" for none): `
				: '  Title (optional): ';
			const titleAnswer = (await rl.question(titlePrompt)).trim();
			if (titleAnswer === '-') {
				title = '';
			} else if (titleAnswer) {
				title = titleAnswer;
			}

			const autoAlt = title ? `${title}, drawn by ${author}` : `Animated drawing by ${author}`;
			const altAnswer = (await rl.question(`  Alt text [${autoAlt}]: `)).trim();
			alt = altAnswer;
		} else {
			if (!author) {
				throw new Error(
					`Missing author for "${filename}". Pass --author "<FirstName>" or name the file "FirstName - Title.gif".`,
				);
			}
			if (/\s/.test(author)) {
				console.warn(`  Warning: "${author}" contains a space — remember to use first names only.`);
			}
		}

		lastAuthor = author;

		const rawSlug = slugify(title ? `${author}-${title}` : `${author}-${filename.replace(/\.gif$/i, '')}`);
		if (!rawSlug) {
			throw new Error(`Could not generate a valid filename slug for "${filename}".`);
		}

		const id = makeUniqueSlug(rawSlug, catalog);
		const objectKey = `${id}.gif`;

		const workDir = mkdtempSync(join(tmpdir(), 'drawings-scrub-'));
		const cleanPath = join(workDir, objectKey);

		try {
			const tool = scrubGifMetadata(sourcePath, cleanPath);
			console.log(`  Scrubbed metadata with ${tool} -> ${objectKey}`);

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

			const entry = {
				id,
				author,
				file: objectKey,
				...(title ? { title } : {}),
				...(alt ? { alt } : {}),
			};

			catalog.unshift(entry);
			writeFileSync(CATALOG_PATH, `${JSON.stringify(catalog, null, '\t')}\n`, 'utf8');

			unlinkSync(sourcePath);
			uploaded.push(entry);
			console.log(`  Uploaded & cleaned up assets/images/${filename}\n`);
		} finally {
			rmSync(workDir, { recursive: true, force: true });
		}
	}

	console.log(`Done! Uploaded ${uploaded.length} drawing${uploaded.length === 1 ? '' : 's'} to ${targetFlag.slice(2)} R2.`);

	if (!values.local && uploaded.length > 0) {
		let shouldPush = values.push;
		if (!shouldPush && rl) {
			const pushAnswer = (await rl.question('Commit src/data/drawings.json and push to deploy? [y/N]: '))
				.trim()
				.toLowerCase();
			shouldPush = pushAnswer === 'y' || pushAnswer === 'yes';
		}

		if (shouldPush) {
			const message =
				uploaded.length === 1
					? `Add ${uploaded[0].author}'s drawing`
					: `Add ${uploaded.length} new drawings`;
			execFileSync('git', ['add', 'src/data/drawings.json'], { stdio: 'inherit' });
			execFileSync('git', ['commit', '-m', message], { stdio: 'inherit' });
			execFileSync('git', ['push', 'origin', 'main'], { stdio: 'inherit' });
			console.log('Pushed to main — Cloudflare Workers will auto-deploy shortly.');
		} else {
			console.log('Next step: git add src/data/drawings.json && git commit -m "Add new drawings" && git push');
		}
	}
} finally {
	rl?.close();
}
