// Validate the documentation pages of a connector and render them for the site.

import path from 'node:path';
import {createSlugger, parseMarkdownHeadingId} from '@docusaurus/utils';
import {directiveFromMarkdown} from 'mdast-util-directive';
import {fromMarkdown} from 'mdast-util-from-markdown';
import {gfmFromMarkdown} from 'mdast-util-gfm';
import {directive} from 'micromark-extension-directive';
import {gfm} from 'micromark-extension-gfm';
import {visit} from 'unist-util-visit';
import {parse, stringify} from 'yaml';
import {namesHiddenRepository, percentDecoded, resolvedUrl} from './connectorCatalog.mjs';
import {svgProblem, svgText as svgReadableText} from './connectorSvg.mjs';
import {
    changelogTable,
    compatibilityTable,
    lifecycleWarning,
    overviewHeader,
    parametersTable,
    sizingTable,
} from './connectorTables.mjs';

/** Directory of the connector pages, relative to the docs directory of the site. */
export const CONNECTOR_PAGES = 'certificate-key/connectors/available-connectors';

/** Page with the versions and the private repository, relative to the docs directory of the site. */
export const VERSIONS_PAGE = 'certificate-key/current-versions.md';

const PRIVATE_REPOSITORY_ANCHOR = 'private-repository';

const REQUIRED_PAGES = ['overview', 'deployment', 'integration-guide'];
const IMAGE_TYPES = ['.svg', '.png', '.jpg'];
const MAX_IMAGE_BYTES = 1024 * 1024;
const FRONT_MATTER_TYPES = {
    sidebar_position: 'number',
    sidebar_label: 'string',
    title: 'string',
    description: 'string',
};

const MARKER_TABLES = new Map([
    ['parameters', parametersTable],
    ['compatibility', compatibilityTable],
    ['sizing', sizingTable],
    ['changelog', changelogTable],
]);

const SYMBOLIC_LINK = '120000';
const SUBMODULE = '160000';

const FRONT_MATTER = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/;
const FRONT_MATTER_START = /^---[ \t]*\r?\n/;
// A browser ends a comment at `<!-->`, `<!--->` and `--!>` as well, so these do not count as one.
const ONLY_COMMENTS_AND_BREAKS = /^(?:\s|<!--(?!-?>)(?:(?!--!?>)[\s\S])*-->|<br\s*\/?>)*$/i;
const COMMENT = /<!--([\s\S]*?)-->/g;
const MARKER = /^(\/?)\s*ilm:(.*)$/is;
// Docusaurus unwraps these code blocks before it parses a page, also inside another code block.
const UNWRAPPED_CODE_BLOCK = /`{3} *mdx-code-block/;
// The site would render the diagram as an SVG with the links of its author.
const DIAGRAM = /(?:`{3}|~{3})[ \t]*plantuml/i;
// Docusaurus copies every other node of a heading unescaped into the HTML of the table of contents.
const HEADING_CONTENT = new Set(['text', 'inlineCode', 'emphasis', 'strong', 'delete', 'link', 'html', 'break']);
// Without `@`, `!` and a leading `_`, which have a meaning for Docusaurus and webpack.
const FILE_SEGMENT = /^[\p{L}\p{N}][\p{L}\p{N}._ -]*$/u;
// Coding agents read these as instructions for the directory they are in.
const AGENT_FILE = /^(?:claude(?:\.local)?|agents?|gemini|copilot-instructions)\.md$/i;
const EXTERNAL_TARGET = /^(?:https?:\/\/|mailto:)/i;
const HEADING_COMMENT_ID = /^<!--\s*#(\S+)[\s\S]*-->$/;
const SCHEME_OR_ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|\/)/i;

/** Documentation of one connector that cannot be shown. The other connectors are not affected. */
export class PageError extends Error {
    name = 'PageError';
}

/**
 * @typedef {object} Page
 * @property {string} path relative to the docs path
 * @property {Record<string, string | number>} frontMatter the authored front matter
 * @property {string} body the authored text after the front matter
 * @property {import('mdast').Root} tree the parsed body; its offsets are offsets in `body`
 * @property {Marker[]} markers in the order of the text
 */

/**
 * @typedef {object} Marker a comment `<!-- ilm:<name> -->`, or `<!-- /ilm:<name> -->` that closes it
 * @property {string} label the text of the comment
 * @property {string} name
 * @property {boolean} closes
 * @property {boolean} isTopLevel
 * @property {number} start offset in the body
 * @property {number} end
 */

/**
 * @typedef {object} Edit
 * @property {number} start offset in the body
 * @property {number} end
 * @property {string} text replaces what is between the offsets
 */

/**
 * @typedef {object} PageSet
 * @property {Page[]} pages
 * @property {Map<string, Buffer>} images by path relative to the docs path
 */

/**
 * Check the directory a manifest names as its documentation.
 * @param {unknown} docsPath
 * @throws {PageError}
 */
export function checkDocsPath(docsPath) {
    if (!isInside(docsPath)) {
        throw new PageError(`${docsPath}: the docs path is not a directory below the repository root`);
    }
}

/**
 * Check the files below the docs path before their content is read.
 * @template {{path: string, mode: string, size: number}} Entry
 * @param {Entry[]} entries with paths relative to the repository root
 * @param {string} docsPath
 * @param {string} connectorId the folder the pages are written to
 * @returns {Entry[]} with paths relative to the docs path
 * @throws {PageError}
 */
export function docsFiles(entries, docsPath, connectorId) {
    if (entries.length === 0) throw new PageError(`${docsPath}: does not exist in the docs commit`);
    if (entries[0].path === docsPath) throw new PageError(`${docsPath}: is not a directory`);

    const files = entries.map((entry) => ({...entry, path: entry.path.slice(docsPath.length + 1)}));
    files.forEach(checkFile);
    const paths = new Set(files.map((file) => file.path));
    for (const name of REQUIRED_PAGES) {
        if (!pagePath(name, paths)) throw new PageError(`${name}.md: the required page is missing`);
    }
    const routes = new Map();
    for (const file of [...paths].filter(isPage)) {
        const route = pageRoute(file, connectorId);
        if (routes.has(route)) {
            throw new PageError(`${file}: has the same address on the site as ${routes.get(route)}`);
        }
        routes.set(route, file);
    }
    return files;
}

/** Docusaurus gives `index.md`, `README.md` and `<folder>/<folder>.md` the address of their folder. */
function pageRoute(file, connectorId) {
    const parts = [connectorId, ...file.slice(0, -'.md'.length).split('/')];
    const name = parts.at(-1).toLowerCase();
    if (['index', 'readme', parts.at(-2)?.toLowerCase()].includes(name)) parts.pop();
    return parts.join('/');
}

/**
 * Parse and check the content of the files.
 * @param {Map<string, Buffer>} files by path relative to the docs path
 * @returns {PageSet}
 * @throws {PageError}
 */
export function parsePages(files) {
    const pages = [];
    const images = new Map();
    for (const [file, content] of files) {
        if (isPage(file)) {
            pages.push(parsePage(file, content));
            continue;
        }
        const problem = path.posix.extname(file) === '.svg' ? svgProblem(content) : null;
        if (problem) throw new PageError(`${file}: the image ${problem}`);
        images.set(file, content);
    }
    const anchors = new Map(pages.map((page) => [page.path, headingIds(page.tree)]));
    for (const page of pages) {
        checkHtml(page);
        checkHeadings(page);
        checkMarkers(page);
        checkTargets(page, files, anchors);
    }
    return {pages, images};
}

/**
 * Render the directory of a connector.
 * @param {import('./connectorCatalog.mjs').Connector} connector
 * @param {PageSet} pageSet
 * @param {number} position of the connector in the sidebar
 * @param {Map<string, string>} names connector names by id
 * @returns {Map<string, Buffer>} file content by path
 */
export function renderPages(connector, {pages, images}, position, names) {
    const texts = [
        ['_category_.json', toJson(connectorCategory(connector, pages, position))],
        ...folderCategories(pages),
        ...pages.map((page) => [page.path, renderPage(connector, page, names)]),
    ];
    const files = new Map([...texts.map(([file, text]) => [file, Buffer.from(text)]), ...images]);
    // The connector name also goes into the lists of connectors, which show only what passed here.
    for (const [file, content] of files) {
        checkRepositoryLinks(connector, file, shownText(connector.id, file, content));
    }
    return files;
}

/**
 * What a file of a connector shows on the site: its address, which drops `.md` from a page, and
 * the text of a page, an SVG image or a category. Other images show no text.
 * @param {string} connectorId
 * @param {string} file path relative to the connector's directory
 * @param {Buffer} content
 * @returns {string}
 */
export function shownText(connectorId, file, content) {
    const route = isPage(file) ? pageRoute(file, connectorId) : '';
    const extension = path.posix.extname(file);
    const texts = {
        '.md': () => publishedText(content.toString('utf8')),
        '.svg': () => svgText(content),
        '.json': () => content.toString('utf8'),
    };
    return [file, route, texts[extension]?.() ?? ''].join('\n');
}

function checkFile({path: file, mode, size}) {
    const refuse = (problem) => {
        throw new PageError(`${file}: ${problem}`);
    };
    if (!isInside(file)) refuse('the path leaves the docs path or is not a plain path');
    if (mode === SYMBOLIC_LINK) refuse('is a symbolic link');
    if (mode === SUBMODULE) refuse('is a submodule');

    const isImage = IMAGE_TYPES.includes(path.posix.extname(file));
    if (!isPage(file) && !isImage) refuse('the file type is not .md, .svg, .png or .jpg');
    if (!file.split('/').every((segment) => FILE_SEGMENT.test(segment))) {
        refuse('a name must start with a letter or digit and hold only these, spaces, `.`, `-` and `_`');
    }
    if (file.split('/').some((segment) => AGENT_FILE.test(segment))) refuse('is an agent instruction file');
    if (isImage && size > MAX_IMAGE_BYTES) refuse('the image is larger than 1 MB');
}

/** A relative path without `.` and `..` segments. */
function isInside(file) {
    return (
        typeof file === 'string' &&
        !/[\\\p{Cc}]/u.test(file) &&
        file.split('/').every((segment) => !['', '.', '..'].includes(segment))
    );
}

function isPage(file) {
    return path.posix.extname(file) === '.md';
}

/**
 * The file of a page that is either `<name>.md` or `<name>/index.md`.
 * @param {string} name
 * @param {{has: (file: string) => boolean}} paths
 * @returns {string | undefined}
 */
export function pagePath(name, paths) {
    return [`${name}.md`, `${name}/index.md`].find((file) => paths.has(file));
}

/** @returns {Page} */
function parsePage(file, content) {
    const text = attempt(`${file}: is not UTF-8 text`, () =>
        new TextDecoder('utf-8', {fatal: true}).decode(content),
    );
    const match = FRONT_MATTER.exec(text);
    if (!match && FRONT_MATTER_START.test(text)) {
        throw new PageError(`${file}: the front matter is not closed`);
    }
    const body = text.slice(match?.[0].length ?? 0);
    const tree = parseMarkdown(body);
    return {
        path: file,
        frontMatter: parseFrontMatter(file, match?.[1] ?? ''),
        body,
        tree,
        markers: findMarkers(body, tree),
    };
}

/** Parse with the syntax extensions the site uses, so that both see the same HTML and links. */
function parseMarkdown(text) {
    return fromMarkdown(text, {
        extensions: [gfm(), directive()],
        mdastExtensions: [gfmFromMarkdown(), directiveFromMarkdown()],
    });
}

/** Only comments that the parser sees as HTML count, so a marker inside code is not one. */
function findMarkers(body, tree) {
    const markers = [];
    visit(tree, 'html', ({position, value}, _, parent) => {
        const {start, end} = position;
        const isTopLevel = parent === tree;
        // The value has no quote or list prefixes, but only the source fits the offsets.
        const source = isTopLevel ? body.slice(start.offset, end.offset) : value;
        for (const comment of source.matchAll(COMMENT)) {
            const match = MARKER.exec(comment[1].trim());
            if (!match) continue;
            markers.push({
                label: comment[1].trim(),
                name: match[2],
                closes: match[1] === '/',
                isTopLevel,
                start: start.offset + comment.index,
                end: start.offset + comment.index + comment[0].length,
            });
        }
    });
    return markers;
}

function parseFrontMatter(file, text) {
    const frontMatter = attempt(`${file}: the front matter is not valid YAML`, () => parse(text)) ?? {};
    if (typeof frontMatter !== 'object' || Array.isArray(frontMatter)) {
        throw new PageError(`${file}: the front matter is not a mapping`);
    }
    for (const [key, value] of Object.entries(frontMatter)) {
        if (!Object.hasOwn(FRONT_MATTER_TYPES, key)) {
            throw new PageError(`${file}: the front matter key ${key} is not allowed`);
        }
        const type = FRONT_MATTER_TYPES[key];
        if (typeof value !== type || (type === 'number' && !Number.isFinite(value))) {
            throw new PageError(`${file}: the front matter key ${key} is not a ${type}`);
        }
    }
    return frontMatter;
}

function attempt(problem, action) {
    try {
        return action();
    } catch (error) {
        throw new PageError(problem, {cause: error});
    }
}

function checkHtml({path: file, body, tree}) {
    if (UNWRAPPED_CODE_BLOCK.test(body)) {
        throw new PageError(`${file}: a mdx-code-block is not allowed`);
    }
    if (DIAGRAM.test(body)) throw new PageError(`${file}: a plantuml diagram is not allowed`);
    visit(tree, 'html', ({value}) => {
        if (!ONLY_COMMENTS_AND_BREAKS.test(value)) {
            throw new PageError(`${file}: raw HTML outside code: ${value.trim().split('\n')[0]}`);
        }
    });
}

function checkHeadings({path: file, tree}) {
    visit(tree, 'heading', (heading) => {
        visit(heading, (node) => {
            // A directive without a label, such as `:30` in `at 12:30`, is text.
            const isText = node.type === 'textDirective' && node.children.length === 0;
            if (node !== heading && !isText && !HEADING_CONTENT.has(node.type)) {
                throw new PageError(`${file}: a heading must not hold an element of the type ${node.type}`);
            }
        });
    });
}

function checkMarkers({path: file, markers}) {
    markers.forEach(({label, name, closes, isTopLevel}, i) => {
        const refuse = (problem) => {
            throw new PageError(`${file}: ${problem}`);
        };
        const expected = `${closes ? '/' : ''}ilm:${name}`;
        if (label !== expected || !MARKER_TABLES.has(name)) refuse(`unknown marker ${label}`);
        if (!isTopLevel) refuse(`the marker ${label} is not at the top level of the page`);
        if (closes && !isPair(markers[i - 1], markers[i])) {
            refuse(`the marker ${label} does not directly follow its opening marker`);
        }
    });
}

function isPair(open, close) {
    return Boolean(open && close) && !open.closes && close.closes && open.name === close.name;
}

function checkTargets({path: file, tree}, files, anchors) {
    visit(tree, ['link', 'image', 'definition'], ({url}) => {
        const problem = targetProblem(file, url, files, anchors);
        if (problem) throw new PageError(`${file}: the link target "${url}" ${problem}`);
    });
}

function targetProblem(file, url, files, anchors) {
    if (EXTERNAL_TARGET.test(url)) return null;
    if (url.startsWith('#')) return anchorProblem(anchors.get(file), url);
    if (SCHEME_OR_ABSOLUTE.test(url)) return 'is not allowed';

    const relative = attempt(`${file}: the link target "${url}" is not a valid URL`, () =>
        decodeURIComponent(url.split(/[?#]/, 1)[0]),
    );
    // Docusaurus and webpack read these as another place or as a loader.
    if (/(?:^[@/])|!/.test(relative) || url.includes('!')) return 'is not allowed';
    const target = path.posix.join(path.posix.dirname(file), relative);
    if (!isInside(target)) return 'leaves the docs path';
    if (!files.has(target)) return 'does not exist';
    return anchors.has(target) ? anchorProblem(anchors.get(target), url) : null;
}

/** The site fails its build on a link to a heading that a page does not have. */
function anchorProblem(ids, url) {
    const fragment = url.split('#').slice(1).join('#');
    if (!fragment || ids.has(fragment)) return null;
    try {
        if (ids.has(decodeURIComponent(fragment))) return null;
    } catch {
        return 'is not a valid URL';
    }
    return 'names a heading that the page does not have';
}

/** The ids the site gives the headings of a page, in the way Docusaurus does. */
function headingIds(tree) {
    const slugger = createSlugger();
    const ids = new Set();
    visit(tree, 'heading', ({children}) => {
        const commentId = HEADING_COMMENT_ID.exec(children.at(-1)?.type === 'html' ? children.at(-1).value : '')?.[1];
        const inline = children.filter(({type}) => type !== 'html');
        const text = inline.map((child) => plainText(child)).join('');
        ids.add(commentId ?? parseMarkdownHeadingId(text).id ?? slugger.slug(text));
    });
    return ids;
}

const BLOCK_PARENTS = new Set([
    'root',
    'blockquote',
    'list',
    'listItem',
    'table',
    'tableRow',
    'footnoteDefinition',
    'containerDirective',
]);

/**
 * The text of a Markdown tree. Blocks stay apart, so that one cannot run into the address in the
 * next; inline text joins. Without HTML, the text around a comment joins as a reader sees it.
 */
function plainText(node, withHtml = true) {
    if (node.type === 'html' && !withHtml) return '';
    const separator = BLOCK_PARENTS.has(node.type) ? '\n' : '';
    const children = (node.children ?? []).map((child) => plainText(child, withHtml));
    return node.value ?? children.join(separator);
}

function renderPage(connector, page, names) {
    const edits = [...headingEdits(connector, page, names), ...markerEdits(connector, page)];
    const rendered = frontMatterBlock(connector, page) + applyEdits(page.body, edits);
    checkRepositoryLinks(connector, page.path, publishedText(rendered));
    return rendered;
}

/**
 * Readers cannot open a repository that is not public, of any release, and its URL must stay private.
 * The whole page is checked, generated tables included, without the escapes of Markdown.
 */
function checkRepositoryLinks(connector, file, text) {
    if (namesHiddenRepository(text, connector)) {
        throw new PageError(`${file}: names a repository that is not public`);
    }
}

/** An SVG as it is and as the parser reads it, with percent escapes decoded too. */
function svgText(content) {
    return [content.toString('utf8'), svgReadableText(content)]
        .flatMap((text) => [text, percentDecoded(text)])
        .join('\n');
}

/** A URL as a browser reads it, without a default port or user name, or nothing when it is no absolute URL. */
/**
 * The source of a Markdown page without escapes, and its text and targets as Markdown decodes them.
 * @param {string} rendered
 * @returns {string}
 */
export function publishedText(rendered) {
    const tree = parseMarkdown(rendered);
    const source = rendered.replaceAll(/\\(.)/g, '$1');
    // Code keeps percent escapes as written, and a reader can still use the URL they spell.
    const parts = [source, plainText(tree), plainText(tree, false)].flatMap((text) => [
        text,
        percentDecoded(text),
    ]);
    visit(tree, (node) => {
        for (const key of ['url', 'title', 'alt']) {
            const value = node[key];
            if (typeof value !== 'string') continue;
            parts.push(value, percentDecoded(value), resolvedUrl(value));
        }
    });
    return parts.join('\n');
}

/** Put the warning and the overview header below the first heading, or at the top without one. */
function headingEdits(connector, page, names) {
    const blocks = [lifecycleWarning(connector, names)];
    if (page.path === pagePath('overview', new Set([page.path]))) {
        blocks.push(overviewHeader(connector, privateRepositoryLink(connector, page)));
    }
    const content = blocks.filter(Boolean).join('\n\n');
    if (!content) return [];

    const heading = pageHeading(page.tree);
    if (!heading) return [{start: 0, end: 0, text: `${content}\n\n`}];
    const {offset} = heading.position.end;
    return [{start: offset, end: offset, text: `\n\n${content}\n`}];
}

function privateRepositoryLink({id}, page) {
    const directory = path.posix.dirname(`${CONNECTOR_PAGES}/${id}/${page.path}`);
    const target = path.posix.relative(directory, VERSIONS_PAGE);
    return `${target}#${PRIVATE_REPOSITORY_ANCHOR}`;
}

/** Remove the markers around authored content, and replace the others by a generated table. */
function markerEdits(connector, {body, markers}) {
    return markers.flatMap((marker, i) => {
        if (marker.closes) return [];
        const close = isPair(marker, markers[i + 1]) ? markers[i + 1] : marker;
        if (body.slice(marker.end, close.start).trim()) {
            return [marker, close].map(({start, end}) => ({start, end, text: ''}));
        }
        // The blank lines keep the table apart from text directly above or below the marker.
        const table = MARKER_TABLES.get(marker.name)(connector);
        return [{start: marker.start, end: close.end, text: `\n${table}\n`}];
    });
}

/** @param {string} body @param {Edit[]} edits that do not overlap */
function applyEdits(body, edits) {
    let result = '';
    let position = 0;
    for (const {start, end, text} of edits.toSorted((a, b) => a.start - b.start)) {
        result += body.slice(position, start) + text;
        position = end;
    }
    return result + body.slice(position);
}

function frontMatterBlock(connector, page) {
    const authored = Object.keys(FRONT_MATTER_TYPES)
        .filter((key) => key in page.frontMatter)
        .map((key) => [key, page.frontMatter[key]]);
    const frontMatter = {
        ...Object.fromEntries(authored),
        mdx: {format: 'md'},
        parse_number_prefixes: false,
        custom_edit_url: editUrl(connector, page),
    };
    // Docusaurus reads YAML 1.1, where an unquoted date or "yes" is not a string.
    const yaml = stringify(frontMatter, {
        defaultStringType: 'QUOTE_DOUBLE',
        defaultKeyType: 'PLAIN',
        lineWidth: 0,
    });
    return `---\n${yaml}---\n`;
}

/** Where a host shows a file of the default branch, when it is not `blob/HEAD` as on GitHub. */
const FILE_PATHS = new Map([
    ['gitlab.com', '-/blob/HEAD'],
    ['bitbucket.org', 'src/HEAD'],
]);

function editUrl({repository, manifest}, page) {
    if (repository === null) return null;
    const filePath = FILE_PATHS.get(new URL(repository).hostname) ?? 'blob/HEAD';
    const file = `${manifest.docs.path}/${page.path}`;
    return `${repository}/${filePath}/${file.split('/').map(encodeURIComponent).join('/')}`;
}

function connectorCategory({id, name}, pages, position) {
    const overview = pagePath('overview', new Set(pages.map((page) => page.path)));
    // Docusaurus finds a document next to the category by its short id, any other by its full id.
    const overviewId =
        overview === 'overview.md' ? 'overview' : `${CONNECTOR_PAGES}/${id}/overview/index`;
    return {label: name, position, link: {type: 'doc', id: overviewId}};
}

function folderCategories(pages) {
    const folders = new Set(pages.flatMap((page) => parentFolders(page.path)));
    return [...folders].map((folder) => {
        const index = pages.find((page) => page.path === `${folder}/index.md`);
        const category = {
            label: (index && pageLabel(index)) || humanize(path.posix.basename(folder)),
            position: index?.frontMatter.sidebar_position,
        };
        return [`${folder}/_category_.json`, toJson(category)];
    });
}

/** `a/b/c.md` gives `a` and `a/b`. */
function parentFolders(file) {
    const segments = file.split('/').slice(0, -1);
    return segments.map((_, i) => segments.slice(0, i + 1).join('/'));
}

function pageLabel({frontMatter, tree}) {
    return frontMatter.sidebar_label || frontMatter.title || firstHeading(tree);
}

function firstHeading(tree) {
    const heading = pageHeading(tree);
    let text = '';
    visit(heading ?? {type: 'root', children: []}, (node) => {
        if (node.type === 'text' || node.type === 'inlineCode') text += node.value;
        // The site shows a text directive, such as `:30` in `at 12:30`, as it is written.
        if (node.type === 'textDirective') text += `:${node.name}`;
    });
    return text;
}

function pageHeading(tree) {
    return tree.children.find((node) => node.type === 'heading');
}

function humanize(name) {
    const words = name.replace(/[-_]+/g, ' ').trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
}

function toJson(value) {
    return `${JSON.stringify(value, null, 2)}\n`;
}
