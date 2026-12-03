-- Seed the existing 11 drawings preserving their exact display order (newest first)
INSERT OR IGNORE INTO drawings (id, author, file, title, alt, created_at) VALUES
	('aaliyah-animated-green-monster-blowing-bubbles', 'Aaliyah', 'aaliyah-animated-green-monster-blowing-bubbles.gif', 'Green Monster Blowing Bubbles', NULL, 1796260011000),
	('kira-turtle-by-kira', 'Kira', 'kira-turtle-by-kira.gif', 'Turtle', NULL, 1796260010000),
	('kira-flowers-by-kira', 'Kira', 'kira-flowers-by-kira.gif', 'Flowers', NULL, 1796260009000),
	('kira-fish-by-kira', 'Kira', 'kira-fish-by-kira.gif', 'Fish', NULL, 1796260008000),
	('kira-creature-by-kira', 'Kira', 'kira-creature-by-kira.gif', 'Creature', NULL, 1796260007000),
	('emma-caticorn-by-emma', 'Emma', 'emma-caticorn-by-emma.gif', 'Caticorn', NULL, 1796260006000),
	('kira-bees-by-kira', 'Kira', 'kira-bees-by-kira.gif', 'Bees', NULL, 1796260005000),
	('emma-orange-paper-dog-wag-gif', 'Emma', 'emma-orange-paper-dog-wag-gif.gif', 'Orange Paper Dog', NULL, 1796260004000),
	('emma-walking-creature', 'Emma', 'emma-walking-creature.gif', 'Walking Creature', NULL, 1796260003000),
	('emma-blinking-cat', 'Emma', 'emma-blinking-cat.gif', 'Blinking Cat', NULL, 1796260002000),
	('maya-silly-cat', 'Emma', 'maya-silly-cat.gif', 'Silly Cat', NULL, 1796260001000);
