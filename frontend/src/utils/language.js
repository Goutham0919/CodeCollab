const EXT_TO_LANG = {
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  ts: 'typescript', tsx: 'typescript',
  py: 'python', pyw: 'python',
  java: 'java',
  cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp',
  c: 'c', h: 'c',
  go: 'go',
  rs: 'rust',
  rb: 'ruby',
  php: 'php',
  kt: 'kotlin', kts: 'kotlin',
  cs: 'csharp',
  sh: 'bash', bash: 'bash',
  html: 'html', htm: 'html',
  css: 'css', scss: 'css', less: 'css',
  json: 'json',
  sql: 'sql',
  yaml: 'yaml', yml: 'yaml',
  md: 'markdown', mdx: 'markdown',
};

const KNOWN_LANGS = new Set(Object.values(EXT_TO_LANG));

/**
 * Given a stored language value (may be a raw extension like 'py', a full name
 * like 'python', or null) and an optional filename, returns the canonical
 * language name understood by Monaco and the execution service.
 */
export function resolveLanguage(storedLang, filename) {
  if (storedLang && KNOWN_LANGS.has(storedLang)) return storedLang;
  if (storedLang && EXT_TO_LANG[storedLang])     return EXT_TO_LANG[storedLang];
  const ext = filename?.split('.').pop()?.toLowerCase();
  return (ext && EXT_TO_LANG[ext]) || 'javascript';
}

/** Map a filename directly to its canonical language. */
export function languageFromFilename(filename) {
  return resolveLanguage(null, filename);
}
