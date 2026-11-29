export interface FeatureMapReader {
    readonly listMarkdownFiles: (prefix: string) => readonly string[];
    readonly readFile: (relativePath: string) => string;
}
/** Canonicalize a repo-relative features directory path to Git POSIX form (`a/b/`). */
export declare function normalizeFeaturesDir(featuresDir: string): string;
/** Filesystem reader enforcing strict realpath containment inside the checkout and feature map directory. */
export declare function createFilesystemReader(root: string, prefix: string): FeatureMapReader;
/** Remove Markdown HTML comments and fenced code blocks (including inside blockquotes) in context. */
export declare function stripIgnoredMarkdown(markdown: string): string;
