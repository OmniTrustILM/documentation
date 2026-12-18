// Show the connectors of the catalogs on the list of available connectors and on the current versions.

import {fromMarkdown} from 'mdast-util-from-markdown';
import {gfmFromMarkdown} from 'mdast-util-gfm';
import {gfm} from 'micromark-extension-gfm';
import {visit} from 'unist-util-visit';
import {MISSING, capitalize, code, table, tableRow, text} from './connectorTables.mjs';

/**
 * @typedef {object} PublishedConnector
 * @property {import('./connectorCatalog.mjs').Connector} connector
 * @property {string} overview file of its overview page, relative to its directory
 */

/**
 * @typedef {object} Row a line of a table
 * @property {string} line
 * @property {number} index of the line in the page
 * @property {string[]} cells plain text of each cell
 * @property {string | undefined} id connector that the first cell links to
 */

// The pages are MDX, where an HTML comment is a syntax error.
const REGION_START = '{/* ilm:connectors */}';
const REGION_END = '{/* /ilm:connectors */}';
const REGION_INTRO = [
    '## Connectors in the catalog',
    [
        ':::note',
        'Connectors are being added to the catalog step by step. A connector that is not in this table yet is still available and supported as before; see the other tables on this page.',
        ':::',
    ].join('\n\n'),
    'Each of the following connectors is listed in a connector catalog and has its own documentation:',
];
const PRIVATE_REPOSITORY_LINK = '../../current-versions.md#private-repository';

// The connector links of the two pages: `./<id>/…` and `connectors/available-connectors/<id>/…`.
const LIST_LINK = /^\.\/([^/]+)\//;
const VERSIONS_LINK = /(?:^|\/)available-connectors\/([^/]+)\//;

const COMMON_INTERFACES = ['info', 'health', 'metrics', 'attributes'];
const PROVIDER_INTERFACES = [
    'authority',
    'discovery',
    'entity',
    'compliance',
    'cryptography',
    'notification',
    'secret',
    'signatureFormatting',
];

/**
 * Fill the marked region of the page that lists the available connectors, and remove the
 * hand-written rows of the connectors in it.
 * @param {string} page
 * @param {object} changes
 * @param {PublishedConnector[]} changes.published
 * @param {string[]} changes.keptIds connectors that keep the row they have
 * @returns {string}
 */
export function connectorListPage(page, {published, keptIds}) {
    const lines = page.split('\n');
    const [start, end] = findRegion(lines);
    const tables = findTables(parseMarkdown(page)).map((node) => tableRows(node, lines, LIST_LINK));
    const isInRegion = ({index}) => index > start && index < end;

    const rows = [
        ...published.map(listRow),
        ...tables.flat().filter((row) => isInRegion(row) && keptIds.includes(row.id)),
    ].sort((a, b) => a.cells[0].localeCompare(b.cells[0], 'en') || a.line.localeCompare(b.line, 'en'));

    const names = new Set(published.map(({connector}) => connector.name.toLowerCase()));
    const replaced = new Set(tables.flatMap((all) => rowsOf(names, all)).map(({index}) => index));
    const authored = (from, to) => lines.slice(from, to).filter((_, i) => !replaced.has(from + i));
    return [
        ...authored(0, start),
        REGION_START,
        ...regionContent(rows),
        REGION_END,
        ...authored(end + 1),
    ].join('\n');
}

/**
 * Set the versions in the connectors table of the page with the current versions.
 * @param {string} page
 * @param {object} changes
 * @param {PublishedConnector[]} changes.published
 * @param {string[]} changes.hiddenIds connectors that must not be shown
 * @returns {string}
 */
export function currentVersionsPage(page, {published, hiddenIds}) {
    const lines = page.split('\n');
    const node = findConnectorsTable(parseMarkdown(page));
    const firstRow = node.position.start.line + 1;
    const widths = lines[firstRow - 1].split('|').slice(1, -1).map((cell) => cell.length);

    const all = tableRows(node, lines, VERSIONS_LINK);
    const rows = all.filter(({id}) => !hiddenIds.includes(id));
    for (const item of published) {
        const row = {id: item.connector.id, line: versionLine(item, widths)};
        const existing = findVersionRow(rows, item.connector);
        if (existing) Object.assign(existing, row);
        else rows.push(row);
    }
    return lines.toSpliced(firstRow, all.length, ...rows.map(({line}) => line)).join('\n');
}

function parseMarkdown(page) {
    return fromMarkdown(page, {extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()]});
}

function findRegion(lines) {
    const start = lines.indexOf(REGION_START);
    const end = lines.indexOf(REGION_END);
    const isSingle = start === lines.lastIndexOf(REGION_START) && end === lines.lastIndexOf(REGION_END);
    if (start === -1 || end < start || !isSingle) {
        throw new Error(`the list of available connectors has no marked region ${REGION_START}`);
    }
    return [start, end];
}

function findTables(tree) {
    const tables = [];
    visit(tree, 'table', (node) => void tables.push(node));
    return tables;
}

function findConnectorsTable({children}) {
    const heading = children.findIndex(
        (node) => node.type === 'heading' && node.depth === 2 && plainText(node) === 'Connectors',
    );
    const next = children.slice(heading + 1).find(({type}) => ['heading', 'table'].includes(type));
    if (heading === -1 || next?.type !== 'table' || next.align.length !== 3) {
        throw new Error('the current versions have no table with three columns below "## Connectors"');
    }
    return next;
}

/** @returns {Row[]} the rows below the header */
function tableRows({children}, lines, connectorLink) {
    return children.slice(1).map((row) => {
        const index = row.position.start.line - 1;
        return {
            line: lines[index],
            index,
            cells: row.children.map(plainText),
            id: linkedConnector(row.children[0], connectorLink),
        };
    });
}

function linkedConnector(cell, connectorLink) {
    let id;
    visit(cell, 'link', ({url}) => {
        id ??= connectorLink.exec(url)?.[1];
    });
    return id;
}

/** The rows with one of the names, and the rows without a name that continue them. */
function rowsOf(names, rows) {
    let isNamed = false;
    return rows.filter(({cells: [name]}) => {
        if (name) isNamed = names.has(name.toLowerCase());
        return isNamed;
    });
}

function regionContent(rows) {
    if (rows.length === 0) return [];
    const header = ['Connector', 'Provides', 'Lifecycle', 'Support', 'Access'];
    const list = [table(header, []), ...rows.map(({line}) => line)].join('\n');
    return ['', [...REGION_INTRO, list].join('\n\n'), ''];
}

/** The rows that the lists show for a connector. */
export function listedRows(item) {
    return [listRow(item).line, versionLine(item, [0, 0, 0])];
}

function listRow({connector, overview}) {
    const {id, name, lifecycle, support, onRequest, manifest} = connector;
    const cells = [
        `[${text(name)}](./${id}/${overview})`,
        provides(manifest.descriptor.spec.capabilities),
        text(capitalize(lifecycle)),
        text(capitalize(support)),
        onRequest ? `[On request](${PRIVATE_REPOSITORY_LINK})` : 'Public',
    ];
    return {line: tableRow(cells), cells: [name]};
}

function provides({v1, v2}) {
    const functionGroups = (v1?.functionGroups ?? []).map(({code: group, kinds = []}) => {
        const label = text(humanize(group));
        return kinds.length > 0 ? `${label} (${kinds.map(code).join(', ')})` : label;
    });
    const interfaces = (v2?.interfaces ?? [])
        .filter((item) => !COMMON_INTERFACES.includes(item.code))
        .map((item) => text(`${interfaceName(item.code)} ${item.version}`));
    return [...functionGroups, ...interfaces].join('<br/>') || MISSING;
}

function interfaceName(interfaceCode) {
    return PROVIDER_INTERFACES.includes(interfaceCode) ? `${humanize(interfaceCode)} Provider` : interfaceCode;
}

/** `authorityProvider` gives `Authority Provider`. */
function humanize(camelCase) {
    return capitalize(camelCase.replace(/(?<=[a-z0-9])(?=[A-Z])/g, ' '));
}

/** A row that links to another connector belongs to that one, whatever its image and name are. */
function findVersionRow(rows, {id, name, manifest}) {
    const image = manifest.artifacts?.image?.ref;
    const unlinked = rows.filter((row) => row.id === undefined);
    return (
        rows.find((row) => row.id === id) ??
        unlinked.find(({cells}) => image !== undefined && cells[2] === image) ??
        unlinked.find(({cells}) => cells[0].toLowerCase() === name.toLowerCase())
    );
}

function versionLine({connector, overview}, widths) {
    const {id, name, version, manifest} = connector;
    const image = manifest.artifacts?.image;
    const cells = [
        `[${text(name)}](connectors/available-connectors/${id}/${overview})`,
        code(version),
        image ? code(image.ref) : MISSING,
    ];
    return tableRow(cells.map((cell, i) => cell.padEnd(widths[i] - ' '.length * 2)));
}

function plainText(node) {
    return node.value ?? node.children?.map(plainText).join('') ?? '';
}
