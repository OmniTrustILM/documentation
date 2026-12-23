import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {fixtureCatalog} from '../../test/support/connectorCatalogs.mjs';
import {readCatalogs} from './connectorCatalog.mjs';
import {connectorListPage, currentVersionsPage} from './connectorLists.mjs';

const fixture = (name) => fileURLToPath(new URL(`../../test/fixtures/connector-lists/${name}`, import.meta.url));
const read = (file) => readFileSync(file, 'utf8');
const LIST = read(fixture('available-connectors.input.md'));
const VERSIONS = read(fixture('current-versions.input.md'));

const AUTHORITY = 'example-authority-connector';
const DISCOVERY = 'example-discovery-connector';
const EXTERNAL = 'example-external-connector';
const PRIVATE = 'example-private-connector';

const {connectors} = readCatalogs([fixtureCatalog('public'), fixtureCatalog('private')]);
const ALL = connectors.map((connector) => ({
    connector,
    overview: connector.id === PRIVATE ? 'overview/index.md' : 'overview.md',
}));

/** One fixture connector as published; `edit` changes a copy of it in place. */
function published(id, edit = () => {}) {
    const copy = structuredClone(ALL.find(({connector}) => connector.id === id));
    edit(copy.connector);
    return copy;
}

const listPage = (changes, page = LIST) => connectorListPage(page, {published: [], keptIds: [], ...changes});
const versionsPage = (changes, page = VERSIONS) =>
    currentVersionsPage(page, {published: [], hiddenIds: [], ...changes});

/** The only line of a page that holds the text. */
function lineWith(page, text) {
    const lines = page.split('\n').filter((line) => line.includes(text));
    assert.equal(lines.length, 1, `${text}: ${lines.length} lines`);
    return lines[0];
}

/** The lines of the first page that the second one does not have. */
function missingLines(page, other) {
    const lines = new Set(other.split('\n'));
    return page.split('\n').filter((line) => !lines.has(line));
}

// After a change of the output: node --test --test-update-snapshots src/lib/connectorLists.test.mjs
for (const [name, page] of [
    ['available-connectors', listPage({published: ALL})],
    ['current-versions', versionsPage({published: ALL})],
]) {
    test(`renders the page ${name}`, (t) => {
        t.assert.fileSnapshot(page, fixture(`${name}.golden.md`), {serializers: [(value) => value]});
    });
}

test('the pages of the site keep everything outside the connector region', () => {
    const docs = new URL('../../docs/certificate-key/', import.meta.url);
    const list = read(new URL('connectors/available-connectors/index.md', docs));
    const versions = read(new URL('current-versions.md', docs));
    const {connectors: none} = readCatalogs([]);
    const outside = list.replace(/(?<=\{\/\* ilm:connectors \*\/\}\n)[\s\S]*(?=\{\/\* \/ilm:connectors \*\/\})/, '');
    assert.equal(listPage({published: none}, list), outside);
    assert.equal(versionsPage({published: none}, versions), versions);
});

test('a second run changes nothing', () => {
    const list = listPage({published: ALL});
    const versions = versionsPage({published: ALL});
    assert.equal(listPage({published: ALL}, list), list);
    assert.equal(versionsPage({published: ALL}, versions), versions);
});

test('a list without connectors has no heading', () => {
    const page = listPage({published: ALL});
    assert.match(page, /\n## Connectors in the catalog\n/);
    const emptied = listPage({}, page);
    assert.ok(emptied.includes('\n{/* ilm:connectors */}\n{/* /ilm:connectors */}\n'));
    assert.doesNotMatch(emptied, /Connectors in the catalog/);
});

test('sorts the list by name', () => {
    const page = listPage({
        published: [
            published(AUTHORITY, (c) => (c.name = 'zeta')),
            published(DISCOVERY, (c) => (c.name = 'Beta')),
            published(EXTERNAL, (c) => (c.name = 'alpha')),
        ],
    });
    assert.deepEqual(page.match(/(?<=^\| \[)\w+(?=\]\(\.\/)/gm), ['alpha', 'Beta', 'zeta']);
});

test('names what a connector provides', () => {
    const provides = (capabilities) => {
        const page = listPage({
            published: [published(AUTHORITY, (c) => (c.manifest.descriptor.spec.capabilities = capabilities))],
        });
        return lineWith(page, `./${AUTHORITY}/`).split(' | ')[1];
    };
    const interfaces = (...codes) => ({v2: {interfaces: codes.map((code) => ({code, version: 'v1'}))}});

    assert.equal(
        provides({
            v1: {functionGroups: [{code: 'complianceProviderV2', kinds: ['A', 'B']}, {code: 'other'}]},
            ...interfaces('signatureFormatting', 'keyLifecycle'),
        }),
        'Compliance Provider V2 (`A`, `B`)<br/>Other<br/>Signature Formatting Provider v1<br/>keyLifecycle v1',
    );
    assert.equal(provides(interfaces('info', 'health', 'metrics', 'attributes', 'secret')), 'Secret Provider v1');
    assert.equal(provides(interfaces('info')), '–');
    assert.equal(provides({}), '–');
});

test('removes only the hand-written rows of a listed connector', () => {
    const page = listPage({published: [published(DISCOVERY)]});
    const removed = missingLines(LIST, page);
    assert.equal(removed.length, 3);
    assert.match(removed[0], /^\| Example discovery Connector /);
    assert.match(removed[1], /^\| +\| .*Credential Provider/);
    assert.match(removed[2], /^\| +\| .*Compliance Provider/);

    assert.deepEqual(missingLines(LIST, listPage({published: [published(AUTHORITY)]})), [
        '| [Example Authority Connector](../guides/example.md) | Authority Provider v3 |',
    ]);
});

test('a hidden connector disappears from both pages', () => {
    const rest = ALL.filter(({connector}) => connector.id !== AUTHORITY);
    const list = listPage({published: rest}, listPage({published: ALL}));
    const versions = versionsPage({published: rest, hiddenIds: [AUTHORITY]}, versionsPage({published: ALL}));
    for (const page of [list, versions]) assert.ok(!page.includes(`/${AUTHORITY}/`));
    assert.equal(missingLines(versionsPage({published: ALL}), versions).length, 1);
});

test('a failed connector keeps its rows', () => {
    const list = listPage({published: ALL});
    const versions = versionsPage({published: ALL});
    const others = ALL.filter(({connector}) => connector.id !== AUTHORITY);
    assert.equal(listPage({published: others, keptIds: [AUTHORITY]}, list), list);
    assert.equal(versionsPage({published: others}, versions), versions);

    const onlyKept = listPage({keptIds: [AUTHORITY]}, list);
    assert.equal(lineWith(onlyKept, `./${AUTHORITY}/`), lineWith(list, `./${AUTHORITY}/`));
    assert.ok(!onlyKept.includes(`./${DISCOVERY}/`));
    assert.equal(listPage({keptIds: [AUTHORITY]}), LIST);
});

test('finds a version row by link, then by image, then by name', () => {
    const row = (name, version, image) => `| ${name} | \`${version}\` | \`${image}\` |`;
    const {connector} = published(AUTHORITY);
    const {ref} = connector.manifest.artifacts.image;
    const byName = row(connector.name, '0.1.0', 'registry.example.com/a');
    const byImage = row('Other name', '0.2.0', ref);
    const byLink = row(`[Renamed](connectors/available-connectors/${AUTHORITY}/overview.md)`, '0.3.0', 'registry.example.com/b');
    const page = (...rows) =>
        ['## Connectors', '', '| Connector | Version | Docker Image |', '|---|---|---|', ...rows, ''].join('\n');
    const result = `| [${connector.name}](connectors/available-connectors/${AUTHORITY}/overview.md) | \`1.1.0\` | \`${ref}\` |`;
    const update = (...rows) => versionsPage({published: [published(AUTHORITY)]}, page(...rows));

    assert.equal(update(byName, byImage, byLink), page(byName, byImage, result));
    assert.equal(update(byName, byImage), page(byName, result));
    assert.equal(update(byName), page(result));
    assert.equal(update(), page(result));

    const ofAnother = row(`[${connector.name}](connectors/available-connectors/other/overview.md)`, '1.0.0', ref);
    assert.equal(update(ofAnother), page(ofAnother, result));
});

test('changes only the rows of the connectors table', () => {
    const page = versionsPage({published: [published(DISCOVERY)]});
    const changed = missingLines(VERSIONS, page);
    assert.equal(changed.length, 1);
    assert.match(changed[0], /^\| example discovery connector /);
    assert.equal(page.split('\n').length, VERSIONS.split('\n').length);
});

test('a connector without an image has no image in its version row', () => {
    const page = versionsPage({published: [published(EXTERNAL)]});
    assert.match(lineWith(page, `/${EXTERNAL}/`), /\| `1\.0\.0` +\| – +\|$/);
});

test('escapes hostile values', () => {
    const hostile = 'a|b](https://example.com) <img> {x} `c` \\| \n# d';
    const connector = published(AUTHORITY, (c) => {
        c.name = hostile;
        c.support = hostile;
        c.manifest.descriptor.spec.capabilities = {
            v1: {functionGroups: [{code: hostile, kinds: [hostile]}]},
            v2: {interfaces: [{code: hostile, version: hostile}]},
        };
        c.manifest.artifacts.image.ref = hostile;
    });
    const list = listPage({published: [connector]});
    const versions = versionsPage({published: [connector]});
    for (const [page, link] of [
        [list, `./${AUTHORITY}/`],
        [versions, `/available-connectors/${AUTHORITY}/`],
    ]) {
        const line = lineWith(page, link);
        assert.doesNotMatch(line, /(?<!\\)[<{`](?!br\/>|1\.1\.0|\s*\|)/);
        assert.ok(line.includes(String.raw`a\|b\](https\://example.com) \<img\> \{x\} \`c\` \\\| # d`), line);
    }
    assert.equal(listPage({published: [connector]}, list), list);
    assert.equal(listPage({keptIds: [AUTHORITY]}, list), listPage({published: [connector]}));
    assert.equal(versionsPage({published: [connector]}, versions), versions);
});

test('a connector on request is marked and its repository is not shown', () => {
    const {repository} = published(PRIVATE).connector.manifest.source;
    const list = listPage({published: ALL});
    const versions = versionsPage({published: ALL});
    for (const page of [list, versions]) {
        assert.ok(page.includes(`${PRIVATE}/overview/index.md)`));
        assert.ok(!page.includes(repository));
    }
    assert.match(
        lineWith(list, `./${PRIVATE}/`),
        / \| \[On request\]\(\.\.\/\.\.\/current-versions\.md#private-repository\) \|$/,
    );
});

test('refuses a page without its region or table', () => {
    const open = '{/* ilm:connectors */}';
    const close = '{/* /ilm:connectors */}';
    for (const page of [
        '# Page\n',
        LIST.replace(open, ''),
        LIST.replace(close, ''),
        LIST.replace(open, `${open}\n${open}`),
        LIST.replace(`${open}\n${close}`, `${close}\n${open}`),
    ]) {
        assert.throws(() => listPage({}, page), /no marked region/);
    }
    for (const page of [
        '# Page\n',
        '## Connectors\n\nText.\n',
        '## Connectors\n\n## Other\n\n| A | B | C |\n|---|---|---|\n',
        '## Connectors\n\n| A | B |\n|---|---|\n',
    ]) {
        assert.throws(() => versionsPage({}, page), /no table .*Connectors/);
    }
});
