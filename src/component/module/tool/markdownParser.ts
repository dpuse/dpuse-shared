// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// What every markdown parser tool implements. The HTML is not sanitised, so the caller must sanitise it before putting it
// in the page.
export interface MarkdownParserInterface {
    render: (markdown: string, options?: MarkdownRenderOptions) => string;
}

// A markdown parser that also turns HTML, such as a rich text editor's content, back into markdown.
export interface ReversibleMarkdownParserInterface extends MarkdownParserInterface {
    toMarkdown: (html: string | HTMLElement) => string;
}

// A markdown parser that also highlights the code blocks it rendered, once the caller has put them in the page.
export interface HighlightingMarkdownParserInterface extends MarkdownParserInterface {
    // 'colorModeId' is passed here as well as to 'setColorMode', because a tool constructed after the caller's colour mode
    // was set has not been told it.
    highlight: (renderTo: HTMLElement, colorModeId: string) => Promise<void>;
    setColorMode: (colorModeId: string) => void; // Changes the theme of code blocks already highlighted.
}

// Syntax beyond standard markdown. A parser ignores an option for syntax it does not support, or always supports.
export interface MarkdownRenderOptions {
    directives?: boolean;
    tables?: boolean;
}
