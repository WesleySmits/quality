import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

export interface FeatureMapReader {
  readonly listMarkdownFiles: (prefix: string) => readonly string[];
  readonly readFile: (relativePath: string) => string;
}

const windowsDrivePrefix = /^[A-Za-z]:/;

/** Canonicalize a repo-relative features directory path to Git POSIX form (`a/b/`). */
export function normalizeFeaturesDir(featuresDir: string): string {
  const raw = featuresDir.replaceAll('\\', '/').trim();
  if (raw === '' || raw.startsWith('/') || windowsDrivePrefix.test(raw)) {
    throw new Error('Features directory must be a repo-relative path.');
  }

  const segments = raw.split('/').filter((segment) => segment !== '' && segment !== '.');
  if (segments.length === 0 || segments.includes('..')) {
    throw new Error('Features directory must be a repo-relative path without traversal.');
  }

  return `${segments.join('/')}/`;
}

function isContainedPath(parentRealPath: string, candidateRealPath: string): boolean {
  const relative = path.relative(parentRealPath, candidateRealPath);

  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/** Filesystem reader enforcing strict realpath containment inside the checkout and feature map directory. */
export function createFilesystemReader(root: string, prefix: string): FeatureMapReader {
  const realRoot = realpathSync(path.resolve(root));
  const dirCandidate = path.resolve(realRoot, prefix);
  if (!existsSync(dirCandidate)) {
    throw new Error(`Features directory does not exist: ${prefix}`);
  }

  const realDir = realpathSync(dirCandidate);
  if (!isContainedPath(realRoot, realDir) || !statSync(realDir).isDirectory()) {
    throw new Error(`Features directory escapes checkout or is not a directory: ${prefix}`);
  }

  return {
    listMarkdownFiles: () =>
      readdirSync(realDir)
        .filter((name) => name.endsWith('.md'))
        .sort(),
    readFile: (relativePath) => {
      const fullCandidate = path.resolve(realRoot, relativePath);
      if (!existsSync(fullCandidate)) {
        throw new Error(`Recipe is missing: ${relativePath}`);
      }

      const realFile = realpathSync(fullCandidate);
      if (!isContainedPath(realDir, realFile) || !statSync(realFile).isFile()) {
        throw new Error(`Recipe escapes feature directory or is not a file: ${relativePath}`);
      }

      return readFileSync(realFile, 'utf8');
    },
  };
}

function stripCommentsOutsideFences(
  line: string,
  inComment: boolean,
): { readonly text: string; readonly inComment: boolean } {
  let cursor = 0;
  let commentOpen = inComment;
  let output = '';

  while (cursor < line.length) {
    if (commentOpen) {
      const end = line.indexOf('-->', cursor);
      if (end === -1) {
        return { text: output, inComment: true };
      }

      cursor = end + 3;
      commentOpen = false;
    } else {
      const start = line.indexOf('<!--', cursor);
      if (start === -1) {
        output += line.slice(cursor);

        return { text: output, inComment: false };
      }

      output += line.slice(cursor, start);
      cursor = start + 4;
      commentOpen = true;
    }
  }

  return { text: output, inComment: commentOpen };
}

function splitBlockquotePrefix(line: string): { readonly depth: number; readonly rest: string } {
  let depth = 0;
  let rest = line;
  for (;;) {
    const match = /^\s{0,3}>\s?(.*)$/.exec(rest);
    if (!match) {
      return { depth, rest };
    }

    depth += 1;
    rest = match[1] ?? '';
  }
}

interface FenceState {
  char: string;
  len: number;
  quoteDepth: number;
}

function matchOpeningFence(line: string): { readonly char: string; readonly len: number } | null {
  const open = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
  if (!open?.[1]) {
    return null;
  }

  const marker = open[1];
  const char = marker[0] ?? '';
  const info = line.slice(open[0].length);
  if (char === '`' && info.includes('`')) {
    return null;
  }

  return { char, len: marker.length };
}

function isClosingFence(line: string, fence: FenceState): boolean {
  const close = new RegExp(`^\\s{0,3}${fence.char}{${String(fence.len)},}\\s*$`);

  return close.test(line);
}

/** Remove Markdown HTML comments and fenced code blocks (including inside blockquotes) in context. */
export function stripIgnoredMarkdown(markdown: string): string {
  const lines = markdown.replaceAll('\r\n', '\n').split('\n');
  const kept: string[] = [];
  let fence: FenceState | null = null;
  let inComment = false;

  for (const rawLine of lines) {
    const { depth, rest } = splitBlockquotePrefix(rawLine);
    if (fence !== null && depth >= fence.quoteDepth) {
      if (isClosingFence(rest, fence)) {
        fence = null;
      }

      continue;
    }

    // Leaving the blockquote implicitly terminates any unclosed fence inside it.
    fence = null;

    if (!inComment) {
      const opening = matchOpeningFence(rest);
      if (opening !== null) {
        fence = { char: opening.char, len: opening.len, quoteDepth: depth };
        continue;
      }
    }

    const stripped = stripCommentsOutsideFences(rawLine, inComment);
    inComment = stripped.inComment;
    kept.push(stripped.text);
  }

  return kept.join('\n');
}
