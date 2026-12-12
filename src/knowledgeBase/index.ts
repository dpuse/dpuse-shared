// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The parts of MiniSearch's 'Options' the knowledge base sets, written out so this package doesn't depend on
// MiniSearch.
interface KnowledgeBaseSearchIndexOptions {
    fields: string[];
    storeFields: string[];
    searchOptions: { boost: Record<string, number>; fuzzy: number; prefix: boolean };
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The DPUse website's search index is built by VitePress, with one entry for each section of each page, and the app's
// library loads that same index. 'fields' and 'storeFields' are the shape VitePress gives the index, which a saved
// index must be loaded with. 'searchOptions' are VitePress's own defaults: a word matches from its first letters and
// with a letter or two wrong, and a match in a section's heading counts most. The website is given them from here,
// so a search gives the same sections in the same order in each.
export const KNOWLEDGE_BASE_SEARCH_INDEX_OPTIONS: KnowledgeBaseSearchIndexOptions = {
    fields: ['title', 'titles', 'text'],
    storeFields: ['title', 'titles'],
    searchOptions: { boost: { title: 4, text: 2, titles: 1 }, fuzzy: 0.2, prefix: true }
};
