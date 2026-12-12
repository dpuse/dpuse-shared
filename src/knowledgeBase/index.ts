// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One page as it is searched, as dpuse-kb's ingest script prepares it: its words without their markup.
export interface KnowledgeBaseSearchDocument {
    slug: string;
    title: string;
    headings: string; // The page's section headings, one to a line.
    text: string;
}

// The parts of MiniSearch's 'Options' the knowledge base sets, written out so this package doesn't depend on
// MiniSearch.
interface KnowledgeBaseSearchIndexOptions {
    fields: (keyof KnowledgeBaseSearchDocument)[];
    idField: keyof KnowledgeBaseSearchDocument;
    searchOptions: { boost: Partial<Record<keyof KnowledgeBaseSearchDocument, number>>; combineWith: 'AND'; fuzzy: number; prefix: boolean };
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The app's library and the DPUse website both build their search index with these options, so a search gives the same
// pages in the same order in each. A word matches from its first letters and with a letter or two wrong, and a page
// must match every word typed, so the list narrows as the user types. A match in a page's title counts most, then one
// in its headings.
export const KNOWLEDGE_BASE_SEARCH_INDEX_OPTIONS: KnowledgeBaseSearchIndexOptions = {
    fields: ['title', 'headings', 'text'],
    idField: 'slug',
    searchOptions: { boost: { title: 4, headings: 2 }, combineWith: 'AND', fuzzy: 0.2, prefix: true }
};
