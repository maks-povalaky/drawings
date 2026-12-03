export interface Drawing {
	id: string;
	author: string;
	file: string;
	title: string | null;
	alt: string | null;
	created_at: number;
}

export function slugify(value: string): string {
	return value
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

export function toDisplayTitle(raw: string): string {
	const cleaned = raw
		.replace(/\.gif$/i, '')
		.replace(/[_-]+/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	if (!cleaned) return '';
	return cleaned.replace(/\b([a-z])/g, (char) => char.toUpperCase());
}

export async function listDrawings(db: D1Database): Promise<Drawing[]> {
	const { results } = await db
		.prepare(
			'SELECT id, author, file, title, alt, created_at FROM drawings ORDER BY created_at DESC',
		)
		.all<Drawing>();
	return results ?? [];
}

export async function getDrawingByFile(db: D1Database, file: string): Promise<Drawing | null> {
	return db
		.prepare('SELECT id, author, file, title, alt, created_at FROM drawings WHERE file = ?1 LIMIT 1')
		.bind(file)
		.first<Drawing>();
}

export async function getDrawingById(db: D1Database, id: string): Promise<Drawing | null> {
	return db
		.prepare('SELECT id, author, file, title, alt, created_at FROM drawings WHERE id = ?1 LIMIT 1')
		.bind(id)
		.first<Drawing>();
}

export async function makeUniqueSlug(db: D1Database, baseSlug: string): Promise<string> {
	const clean = baseSlug || 'drawing';
	let candidate = clean;
	let suffix = 2;

	while (true) {
		const existing = await db
			.prepare('SELECT id FROM drawings WHERE id = ?1 OR file = ?2 LIMIT 1')
			.bind(candidate, `${candidate}.gif`)
			.first<{ id: string }>();
		if (!existing) {
			return candidate;
		}
		candidate = `${clean}-${suffix}`;
		suffix += 1;
	}
}

export async function insertDrawing(db: D1Database, drawing: Drawing): Promise<void> {
	await db
		.prepare(
			'INSERT INTO drawings (id, author, file, title, alt, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)',
		)
		.bind(
			drawing.id,
			drawing.author,
			drawing.file,
			drawing.title,
			drawing.alt,
			drawing.created_at,
		)
		.run();
}

export async function updateDrawing(
	db: D1Database,
	id: string,
	fields: { author: string; title: string | null; alt: string | null },
): Promise<boolean> {
	const result = await db
		.prepare('UPDATE drawings SET author = ?1, title = ?2, alt = ?3 WHERE id = ?4')
		.bind(fields.author, fields.title, fields.alt, id)
		.run();
	return (result.meta.changes ?? 0) > 0;
}

export async function deleteDrawing(db: D1Database, id: string): Promise<Drawing | null> {
	const existing = await getDrawingById(db, id);
	if (!existing) return null;
	await db.prepare('DELETE FROM drawings WHERE id = ?1').bind(id).run();
	return existing;
}
