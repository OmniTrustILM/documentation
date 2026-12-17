// Build the generated parts of the connector pages as markdown that is also valid MDX.

import {repositoryName} from './connectorCatalog.mjs';

/** @typedef {import('./connectorCatalog.mjs').Connector} Connector */

/** Shown in a table cell that has no value. */
export const MISSING = '–';
// `:`, `@` and the dot of `www.` would start a directive or a link, with the escapes inside it.
const MARKDOWN_SYNTAX = /[\\`*_[\]{}<>|&~:@]|(?<=www)\./gi;
// A code span in a table cannot hold these.
const NOT_IN_CODE = /^$|`|\\\|/;

/**
 * Escape a value for a table cell or a sentence; not for the start of a line.
 * @param {unknown} value
 * @returns {string}
 */
export function text(value) {
    return oneLine(value).replace(MARKDOWN_SYNTAX, '\\$&');
}

/**
 * Show a value as code in a table cell, or as text when a code span cannot hold it.
 * @param {unknown} value
 * @returns {string}
 */
export function code(value) {
    const line = oneLine(value);
    if (NOT_IN_CODE.test(line)) return text(line);
    // A code span drops one space at each end when it has both, so add one to keep them.
    const padded = /^ .*[^ ].* $/.test(line) ? ` ${line} ` : line;
    return `\`${padded.replaceAll('|', '\\|')}\``;
}

/** @param {Connector} connector @returns {string} */
export function parametersTable({manifest}) {
    const {kubernetes, external} = manifest.descriptor.spec.deployment;
    const tables = [
        {caption: 'Deployment in Kubernetes:', parameters: kubernetes?.parameters ?? []},
        {caption: 'Deployment outside Kubernetes:', parameters: external?.parameters ?? []},
    ].filter(({parameters}) => parameters.length > 0);

    if (tables.length === 0) return 'No configuration parameters are listed for this connector.';
    return tables
        .flatMap(({caption, parameters}) => [
            ...(tables.length > 1 ? [caption] : []),
            table(['Name', 'Default', 'Required', 'Secret', 'Description'], parameters.map(parameterRow)),
        ])
        .join('\n\n');
}

/** @param {Connector} connector @returns {string} */
export function compatibilityTable({compatibility}) {
    const {platform, operator, kubernetes, architectures, targets = []} = compatibility;
    const platforms = presentRows([
        ['Platform', optional(platform, code)],
        ['Kubernetes Operator', optional(operator, code)],
        ['Kubernetes', optional(kubernetes, code)],
        ['Architectures', optional(architectures, codes)],
    ]);
    const targetRows = targets.map((target) => [
        text(target.name),
        optional(target.versions, code) ?? MISSING,
        optional(target.editions, (editions) => editions.map(text).join(', ')) ?? MISSING,
        optional(target.testedWith, codes) ?? MISSING,
        optional(target.notes, text) ?? MISSING,
    ]);
    return [
        table(['Component', 'Supported'], platforms),
        ...optionalTable(['Target system', 'Versions', 'Editions', 'Tested with', 'Notes'], targetRows),
    ].join('\n\n');
}

/** @param {Connector} connector @returns {string} */
export function sizingTable({manifest}) {
    const sizing = manifest.descriptor.spec.sizing ?? {};
    const {replicas, host, storage, database, containers = []} = sizing;
    const resources = presentRows([
        ['Minimum replicas', optional(replicas?.minimum, code)],
        ['Replicas for high availability', orNone(replicas?.highAvailability, 'Not supported')],
        ['Host CPU', optional(host?.cpu, code)],
        ['Host memory', optional(host?.memory, code)],
        ['Host disk', optional(host?.disk, code)],
        ['Host operating system', optional(host?.os, text)],
        ['Ephemeral storage', orNone(storage?.ephemeral, 'None')],
        ['Persistent storage', orNone(storage?.persistent, 'None')],
        ['Initial database size', optional(database?.initial, code)],
        ['Scales with', optional(sizing.scalesWith, text)],
        ['Notes', optional(sizing.notes, text)],
    ]);
    const containerRows = containers.map(({name, requests, limits}) => [
        code(name),
        quantities(requests),
        quantities(limits),
    ]);
    const tables = [
        ...optionalTable(['Resource', 'Value'], resources),
        ...optionalTable(['Container', 'Requests', 'Limits'], containerRows),
    ];
    if (tables.length === 0) return 'No sizing figures are available for this connector.';

    const basis = sizing.basis === 'measured' ? 'measured' : 'estimates, not measurements';
    return [`These figures are ${basis}.`, ...tables].join('\n\n');
}

/** @param {Connector} connector @returns {string} */
export function changelogTable({releases}) {
    return table(
        ['Version', 'Date', 'Changes'],
        releases.map((release) => [
            releaseVersion(release),
            text(release.date.slice(0, 'YYYY-MM-DD'.length)),
            release.changes.map((change) => changeText(change, release)).join('<br/>') || MISSING,
        ]),
    );
}

/**
 * The facts at the top of the overview page.
 * @param {Connector} connector
 * @param {string} privateRepositoryLink target that explains how to get a connector on request
 * @returns {string}
 */
export function overviewHeader(connector, privateRepositoryLink) {
    const {version, lifecycle, support, compatibility, onRequest, repository, manifest} = connector;
    const {image, chart} = manifest.artifacts ?? {};
    return table(
        ['', ''],
        presentRows([
            ['Version', code(version)],
            ['Lifecycle', text(capitalize(lifecycle))],
            ['Support', text(capitalize(support))],
            ['Platform version', optional(compatibility.platform, code)],
            ...externalRows(manifest),
            ['Image', optional(image, ({ref, tag}) => code(`${ref}:${tag}`))],
            ['Helm chart', optional(chart, (c) => `${code(c.ref)}, version ${code(c.version)}`)],
            onRequest
                ? ['Availability', `[Available on request](${privateRepositoryLink})`]
                : ['Source repository', optional(repository, repositoryLink)],
        ]),
    );
}

/**
 * The warning of a connector that should not be installed again.
 * @param {Connector} connector
 * @param {Map<string, string>} names connector names by id, for the successor
 * @returns {string | null} null when the connector needs no warning
 */
export function lifecycleWarning({lifecycle, tombstone, replacedBy}, names) {
    const isRetired = tombstone || lifecycle === 'retired';
    if (!isRetired && lifecycle !== 'deprecated') return null;

    const sentences = [
        isRetired
            ? 'This connector is retired and is no longer offered for new installations.'
            : 'This connector is deprecated and is not recommended for new installations.',
        'Existing installations can continue to use it.',
    ];
    if (replacedBy) sentences.push(`For new installations, use ${text(names.get(replacedBy) ?? replacedBy)} instead.`);
    return `:::warning\n\n${sentences.join(' ')}\n\n:::`;
}

function parameterRow(parameter) {
    const description = parameter.description ?? parameter.title;
    return [
        code(parameter.name),
        defaultValue(parameter),
        yesOrNo(parameter.required),
        yesOrNo(parameter.secret),
        optional(description, text) ?? MISSING,
    ];
}

function defaultValue({default: value, secret}) {
    if (secret || value === undefined || value === null) return MISSING;
    return code(value === '' ? '""' : value);
}

function yesOrNo(value) {
    return value ? 'Yes' : 'No';
}

function quantities(values = {}) {
    return codes(Object.entries(values).map(([name, value]) => `${name}: ${value}`)) || MISSING;
}

function releaseVersion({version, tag, repository, yanked}) {
    const url = tag && repository && releaseUrl(repository, tag);
    return (url ? link(code(version), url) : code(version)) + (yanked ? ' (withdrawn)' : '');
}

function releaseUrl(repository, tag) {
    if (new URL(repository).hostname !== 'github.com') return null;
    const name = repositoryName(repository);
    return httpsUrl(`https://github.com/${name}/releases/tag/${encodeURIComponent(tag)}`);
}

/** The reference of a connector without a public repository may point into that repository. */
function changeText({type, summary, reference}, {repository}) {
    const change = `${text(capitalize(type))}: ${text(summary)}`;
    const url = repository && httpsUrl(reference);
    return url ? `${change} (${link('details', url)})` : change;
}

function externalRows({descriptor, artifacts}) {
    const {kubernetes, external} = descriptor.spec.deployment;
    if (kubernetes || !external) return [];
    const installers = artifacts?.external?.map(({name}) => text(name)).join(', ');
    return [
        ['Deployment', 'Outside Kubernetes'],
        ['Installers', installers || undefined],
    ];
}

function repositoryLink(repository) {
    return link(text(repository.replace(/^https:\/\//, '')), httpsUrl(repository));
}

/** @param {string} label escaped markdown @param {string} url from `httpsUrl` */
function link(label, url) {
    return `[${label}](${url})`;
}

/** The URL in a form that cannot end a link or a table cell, or null when it is not https. */
function httpsUrl(value) {
    const url = URL.parse(value);
    if (url?.protocol !== 'https:') return null;
    return url.href.replace(
        /[()<>|\\]/g,
        (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
}

/** @param {string[]} header @param {string[][]} rows cells as markdown @returns {string} */
export function table(header, rows) {
    return [tableRow(header), `|${'---|'.repeat(header.length)}`, ...rows.map(tableRow)].join('\n');
}

/** @param {string[]} cells as markdown @returns {string} */
export function tableRow(cells) {
    return `| ${cells.join(' | ')} |`;
}

/** @returns {string[]} no table when there is no row */
function optionalTable(header, rows) {
    return rows.length > 0 ? [table(header, rows)] : [];
}

function presentRows(rows) {
    return rows.filter(([, value]) => value !== undefined);
}

function optional(value, format) {
    return value === undefined || value === null || value.length === 0 ? undefined : format(value);
}

/** A descriptor states with null that something does not exist; a field left out says nothing. */
function orNone(value, none) {
    return value === null ? none : optional(value, code);
}

function codes(values) {
    return values.map(code).join(', ');
}

/** @param {string} value @returns {string} */
export function capitalize(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

function oneLine(value) {
    const string = typeof value === 'string' ? value : JSON.stringify(value);
    return string.replace(/\s+/g, (space) => (/[\r\n]/.test(space) ? ' ' : space));
}
