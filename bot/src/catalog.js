const fs = require("node:fs");
const path = require("node:path");

const REPO_ROOT = path.resolve(__dirname, "../..");
const PLUGIN_ROOTS = [
    ["src/plugins", "Vencord + SaifCord"],
    ["src/plugins/_core", "Vencord + SaifCord"],
    ["src/equicordplugins", "Equicord"],
    ["src/equicordplugins/_core", "Equicord"],
    ["src/saifcordplugins", "SaifCord"],
    ["src/userplugins", "User"],
];
const ENTRY_FILES = ["index.ts", "index.tsx", "index.js", "index.jsx"];

function readEntry(folder) {
    for (const filename of ENTRY_FILES) {
        const fullPath = path.join(folder, filename);
        if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) return fullPath;
    }
    return null;
}

function readStringProperty(source, property) {
    const expression = new RegExp("\\b" + property + "\\s*:\\s*([\\\"'\\x60])((?:\\\\\\\\.|(?!\\1)[\\s\\S])*)\\1");
    const match = source.match(expression);
    return match ? match[2].replace(/\\\\(["'\\x60])/g, "$1").trim() : "";
}

function loadPlugins() {
    const byName = new Map();

    for (const [relativeRoot, source] of PLUGIN_ROOTS) {
        const absoluteRoot = path.join(REPO_ROOT, relativeRoot);
        if (!fs.existsSync(absoluteRoot)) continue;

        let entries;
        try {
            entries = fs.readdirSync(absoluteRoot, { withFileTypes: true });
        } catch {
            continue;
        }

        for (const entry of entries) {
            if (!entry.isDirectory() || entry.name.startsWith("_") || entry.name.startsWith(".")) continue;

            const folder = path.join(absoluteRoot, entry.name);
            const entryFile = readEntry(folder);
            if (!entryFile) continue;

            let sourceText = "";
            try {
                sourceText = fs.readFileSync(entryFile, "utf8");
            } catch {
                continue;
            }

            const name = readStringProperty(sourceText, "name") || entry.name;
            const description = readStringProperty(sourceText, "description");
            const key = name.toLowerCase();
            const existing = byName.get(key);

            if (existing) {
                if (!existing.sources.includes(source)) existing.sources.push(source);
                if (!existing.description && description) existing.description = description;
            } else {
                byName.set(key, {
                    name,
                    description,
                    folder: path.relative(REPO_ROOT, folder).replaceAll(path.sep, "/"),
                    sources: [source]
                });
            }
        }
    }

    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function normalize(value) {
    return String(value ?? "")
        .normalize("NFKD")
        .replace(/\\p{Diacritic}/gu, "")
        .toLocaleLowerCase()
        .replace(/[\\s_-]+/g, "");
}

function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;

    let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i++) {
        const current = [i];
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            current[j] = Math.min(
                current[j - 1] + 1,
                previous[j] + 1,
                previous[j - 1] + cost
            );
        }
        previous = current;
    }
    return previous[b.length];
}

function score(query, plugin) {
    const q = normalize(query);
    const name = normalize(plugin.name);
    if (!q || !name) return 0;
    if (q === name) return 1;
    if (name.startsWith(q) || q.startsWith(name)) return 0.96;
    if (name.includes(q) || q.includes(name)) return 0.91;

    const distance = levenshtein(q, name);
    const similarity = 1 - distance / Math.max(q.length, name.length, 1);
    const descriptionWords = normalize(plugin.description).includes(q) ? 0.72 : 0;
    return Math.max(similarity, descriptionWords);
}

const catalog = loadPlugins();

function searchPlugins(query, limit = 5) {
    return catalog
        .map(plugin => ({ ...plugin, score: score(query, plugin) }))
        .filter(plugin => plugin.score >= 0.28)
        .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
        .slice(0, limit);
}

module.exports = { catalog, searchPlugins };
