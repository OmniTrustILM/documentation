import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {fixtureCatalog} from '../../test/support/connectorCatalogs.mjs';
import {readCatalogs} from './connectorCatalog.mjs';
import {parsePages, renderPages} from './connectorPages.mjs';
import {
    changelogTable,
    code,
    compatibilityTable,
    lifecycleWarning,
    overviewHeader,
    parametersTable,
    sizingTable,
    text,
} from './connectorTables.mjs';

const GOLDEN = fileURLToPath(new URL('../../test/fixtures/connector-docs/', import.meta.url));
const {connectors} = readCatalogs([fixtureCatalog('public'), fixtureCatalog('private')]);
const NAMES = new Map(connectors.map(({id, name}) => [id, name]));
const PRIVATE = 'example-private-connector';
const PRIVATE_LINK = '../../../current-versions.md#private-repository';

const MARKERS = ['parameters', 'compatibility', 'sizing', 'changelog'];
const PAGES = new Map(
    [
        ['overview.md', '# Overview\n\nText.\n'],
        ['deployment.md', '# Deployment\n\nText.\n'],
        ['integration-guide.md', '# Integration guide\n\nText.\n'],
        ...MARKERS.map((name) => [`${name}.md`, `Before.\n\n<!-- ilm:${name} -->\n\nAfter.\n`]),
    ].map(([file, content]) => [file, Buffer.from(content)]),
);

/** A fixture connector; `edit` changes a copy of it in place. */
function connector(id, edit = () => {}) {
    const copy = structuredClone(connectors.find((c) => c.id === id));
    edit(copy);
    return copy;
}

const renderAll = (id) => renderPages(connector(id), parsePages(PAGES), 1, NAMES);

/** Parse like an imported page. This also refuses HTML and unsafe links. */
function parse(markdown) {
    const files = new Map([['a.md', Buffer.from(markdown)]]);
    return parsePages(files).pages[0].tree.children;
}

function plainText(node) {
    return node.value ?? node.children?.map(plainText).join('') ?? '';
}

/** The text of every cell of the only table. */
function cells(markdown) {
    const tables = parse(markdown).filter((node) => node.type === 'table');
    assert.equal(tables.length, 1, markdown);
    return tables[0].children.map((row) => row.children.map(plainText));
}

function links(node) {
    if (Array.isArray(node)) return node.flatMap(links);
    return [...(node.type === 'link' ? [node.url] : []), ...links(node.children ?? [])];
}

// After a change of the output: node --test --test-update-snapshots src/lib/connectorTables.test.mjs
for (const [id, pages] of Object.entries({
    'example-authority-connector': ['overview', ...MARKERS],
    'example-dual-connector': ['parameters'],
    'example-external-connector': ['overview', 'parameters', 'sizing'],
    'example-legacy-connector': ['overview', 'deployment'],
    'example-retired-connector': ['overview'],
    [PRIVATE]: ['overview', ...MARKERS],
})) {
    test(`renders the pages of ${id}`, (t) => {
        const rendered = renderAll(id);
        for (const page of pages) {
            t.assert.fileSnapshot(
                rendered.get(`${page}.md`).toString('utf8'),
                path.join(GOLDEN, id, `${page}.md`),
                {serializers: [(value) => value]},
            );
        }
    });
}

test('the pages of a private connector do not show its repository or release notes', () => {
    const {manifest} = connector(PRIVATE);
    const {repository} = manifest.source;
    const image = manifest.artifacts.image.ref;
    const secrets = [
        repository,
        new URL(repository).pathname.slice(1),
        new URL(repository).host,
        manifest.releaseNotes.trim(),
        'internal details',
        ...manifest.changes.map(({reference}) => reference),
    ];
    const assertClean = (file, content) => {
        // The image path is shown, and it has the same owner and name as the repository.
        const rest = content.replaceAll(image, '');
        for (const secret of secrets) assert.ok(!rest.includes(secret), `${file} holds ${secret}`);
    };

    const golden = readdirSync(path.join(GOLDEN, PRIVATE));
    assert.equal(golden.length, 5);
    for (const file of golden) {
        assertClean(file, readFileSync(path.join(GOLDEN, PRIVATE, file), 'utf8'));
    }
    for (const [file, content] of renderAll(PRIVATE)) assertClean(file, content.toString('utf8'));
});

test('no page keeps a marker or gets a generated heading', () => {
    for (const {id} of connectors) {
        for (const [file, content] of renderAll(id)) {
            const page = content.toString('utf8');
            assert.ok(!page.includes('ilm:'), `${id} ${file}`);
            assert.ok((page.match(/^#/gm) ?? []).length <= 1, `${id} ${file}`);
        }
    }
});

const HOSTILE = [
    'a|b',
    '|',
    'a\\|b',
    'a\\\\|b\\',
    '<script>alert(1)</script>',
    '<!-- x -->',
    'a `b` c',
    '``` mdx-code-block',
    '`|`',
    '{x} ${y}',
    '*a* _b_ ~~c~~ **d**',
    '[a](javascript:alert(1)) ![b](x) [^1]',
    '&lt; &amp;',
    ':name[x]{y} 12:30 ::a',
    'https://example.com/a_b?c=1&d=2',
    'www.example.com/a_b',
    'a_b@example.com',
];

test('a hostile value stays in one cell with its exact text', () => {
    for (const value of HOSTILE) {
        for (const cell of [text, code]) {
            const table = `| A | B |\n|---|---|\n| ${cell(value)} | end |`;
            assert.deepEqual(cells(table), [['A', 'B'], [value, 'end']], `${cell.name} ${value}`);
        }
    }
});

test('a line break becomes a space', () => {
    for (const cell of [text, code]) {
        const table = `| A |\n|---|\n| ${cell('a\r\n\n  b\nc\rd')} |`;
        assert.deepEqual(cells(table), [['A'], ['a b c d']]);
    }
});

test('shows a code value as code whenever code can hold it', () => {
    assert.equal(code('^2.20.0 || <3'), '`^2.20.0 \\|\\| <3`');
    assert.equal(code(8080), '`8080`');
    assert.equal(code({a: [true]}), '`{"a":[true]}`');
    assert.equal(code('a`b'), 'a\\`b');
    assert.equal(code(''), '');
    assert.equal(code(' x '), '`  x  `');
    assert.equal(code('  '), '`  `');
    assert.equal(code(' x'), '` x`');
});

test('hostile values stay in their cells in every table', () => {
    for (const value of HOSTILE) {
        const edited = connector('example-authority-connector', (c) => {
            const {spec} = c.manifest.descriptor;
            c.version = c.lifecycle = c.support = c.compatibility.platform = value;
            c.compatibility.targets = [
                {name: value, versions: value, editions: [value], testedWith: [value], notes: value},
            ];
            spec.deployment.kubernetes.parameters = [{name: value, default: value, description: value}];
            spec.sizing.containers = [{name: value, requests: {[value]: value}, limits: {}}];
            spec.sizing.notes = value;
            c.releases = [{version: value, date: value, changes: [{type: value, summary: value}], repository: null}];
        });
        const widths = (markdown) =>
            parse(markdown)
                .filter((node) => node.type === 'table')
                .map((table) => table.children.map((row) => row.children.length));

        assert.deepEqual(widths(parametersTable(edited)), [[5, 5]]);
        assert.deepEqual(widths(compatibilityTable(edited)), [[2, 2, 2, 2], [5, 5]]);
        assert.deepEqual(widths(sizingTable(edited)), [Array(8).fill(2), [3, 3]]);
        assert.deepEqual(widths(changelogTable(edited)), [[3, 3]]);
        assert.deepEqual(widths(overviewHeader(edited, PRIVATE_LINK)), [Array(7).fill(2)]);
    }
});

test('shows defaults, and never the default of a secret', () => {
    const edited = connector('example-authority-connector', (c) => {
        c.manifest.descriptor.spec.deployment.kubernetes.parameters = [
            {name: 'empty', default: '', title: 'Title'},
            {name: 'none', description: 'Description', title: 'Title'},
            {name: 'null', default: null},
            {name: 'false', default: false, required: true},
            {name: 'zero', default: 0},
            {name: 'password', default: 'changeit', secret: true},
        ];
    });
    assert.deepEqual(cells(parametersTable(edited)).slice(1), [
        ['empty', '""', 'No', 'No', 'Title'],
        ['none', '–', 'No', 'No', 'Description'],
        ['null', '–', 'No', 'No', '–'],
        ['false', 'false', 'Yes', 'No', '–'],
        ['zero', '0', 'No', 'No', '–'],
        ['password', '–', 'No', 'Yes', '–'],
    ]);
});

test('shows every compatibility field and leaves out the absent ones', () => {
    const edited = connector('example-authority-connector', (c) => {
        c.compatibility = {
            platform: '^2.20.0',
            operator: '>=1.0.0',
            architectures: ['amd64', 'arm64'],
            targets: [],
        };
    });
    assert.deepEqual(cells(compatibilityTable(edited)).slice(1), [
        ['Platform', '^2.20.0'],
        ['Kubernetes Operator', '>=1.0.0'],
        ['Architectures', 'amd64, arm64'],
    ]);

    edited.compatibility.targets = [{name: 'Example CA', editions: [], notes: ''}];
    const tables = parse(compatibilityTable(edited));
    assert.deepEqual(tables[1].children[1].children.map(plainText), ['Example CA', '–', '–', '–', '–']);
});

test('shows what a connector states about sizing', () => {
    const sizing = (value) =>
        sizingTable(
            connector('example-authority-connector', (c) => {
                c.manifest.descriptor.spec.sizing = value;
            }),
        );
    const none = 'No sizing figures are available for this connector.';
    assert.equal(sizing(undefined), none);
    assert.equal(sizing({basis: 'estimated'}), none);

    const full = sizing({
        basis: 'measured',
        replicas: {minimum: 1, highAvailability: null},
        host: {cpu: 2, memory: '4Gi', disk: '20Gi', os: 'windows'},
        storage: {ephemeral: '1Gi', persistent: null},
        database: {initial: '2Gi'},
        scalesWith: 'Requests.',
        notes: 'Note.',
    });
    assert.match(full, /^These figures are measured\.\n/);
    assert.deepEqual(cells(full).slice(1), [
        ['Minimum replicas', '1'],
        ['Replicas for high availability', 'Not supported'],
        ['Host CPU', '2'],
        ['Host memory', '4Gi'],
        ['Host disk', '20Gi'],
        ['Host operating system', 'windows'],
        ['Ephemeral storage', '1Gi'],
        ['Persistent storage', 'None'],
        ['Initial database size', '2Gi'],
        ['Scales with', 'Requests.'],
        ['Notes', 'Note.'],
    ]);
    assert.match(sizing({basis: 'estimated', notes: 'x'}), /^These figures are estimates, not measurements\.\n/);
});

function changelog(release) {
    const edited = connector('example-authority-connector', (c) => {
        c.releases = [{...c.releases[1], ...release}];
    });
    return changelogTable(edited);
}

test('links a release only on GitHub and only with a tag', () => {
    const changes = [];
    const releaseLinks = (release) => links(parse(changelog({changes, ...release})));

    assert.deepEqual(releaseLinks({repository: 'https://github.com/example/a.git/', tag: 'v1/a b|)'}), [
        'https://github.com/example/a/releases/tag/v1%2Fa%20b%7C%29',
    ]);
    assert.deepEqual(releaseLinks({tag: null}), []);
    assert.deepEqual(releaseLinks({repository: null}), []);
    for (const repository of ['https://git.example.com/a/b', 'https://github.com.example.com/a/b']) {
        assert.deepEqual(releaseLinks({repository}), []);
    }
});

test('links a reference only when it is an https URL and the repository is public', () => {
    const reference = (value, release) =>
        links(parse(changelog({tag: null, changes: [{type: 'security', summary: 'x', reference: value}], ...release})));

    assert.deepEqual(reference('https://example.com/a(b)<c>|d\\e?f=(g)|<h>\\i#(j)|'), [
        'https://example.com/a%28b%29%3Cc%3E%7Cd/e?f=%28g%29%7C%3Ch%3E%5Ci#%28j%29%7C',
    ]);
    for (const value of ['http://example.com/', 'javascript:alert(1)', 'CVE-2026-0001', undefined]) {
        assert.deepEqual(reference(value), []);
    }
    assert.deepEqual(reference('https://example.com/', {repository: null}), []);
});

test('puts every change of a release in one cell', () => {
    const changes = [
        {type: 'breaking', summary: 'One.'},
        {type: 'security', summary: 'Two.'},
    ];
    const table = changelog({changes, yanked: true, tag: null});
    assert.deepEqual(cells(table), [
        ['Version', 'Date', 'Changes'],
        ['1.1.0 (withdrawn)', '2026-04-01', 'Breaking: One.<br/>Security: Two.'],
    ]);
});

test('shows the chart and leaves out what a release does not have', () => {
    const labels = (edit) =>
        Object.fromEntries(cells(overviewHeader(connector('example-authority-connector', edit), PRIVATE_LINK)));

    const chart = {ref: 'oci://registry.example.com/charts/example', version: '1.2.0'};
    const full = labels((c) => {
        c.manifest.artifacts.chart = chart;
        c.compatibility.platform = '^2.0.0';
    });
    assert.equal(full['Helm chart'], 'oci://registry.example.com/charts/example, version 1.2.0');
    assert.equal(full['Platform version'], '^2.0.0', 'the corrected range, not the one of the manifest');

    const small = labels((c) => {
        delete c.manifest.artifacts;
        c.repository = null;
    });
    assert.deepEqual(Object.keys(small), ['', 'Version', 'Lifecycle', 'Support', 'Platform version']);
});

test('names the installers only of a connector that has no Kubernetes deployment', () => {
    const header = (edit) => overviewHeader(connector('example-external-connector', edit), PRIVATE_LINK);
    const two = header((c) => c.manifest.artifacts.external.push({name: 'plug|in'}));
    assert.ok(cells(two).some((row) => row[0] === 'Installers' && row[1] === 'installer, plug|in'));
    assert.ok(!header((c) => delete c.manifest.artifacts).includes('Installer'));
    const dual = overviewHeader(connector('example-dual-connector'), PRIVATE_LINK);
    assert.ok(!dual.includes('outside Kubernetes'));
});

test('the warning depends on the lifecycle and names the successor', () => {
    const warning = (properties) =>
        lifecycleWarning({lifecycle: 'active', replacedBy: null, tombstone: false, ...properties}, NAMES);

    for (const lifecycle of ['preview', 'active', 'maintenance']) {
        assert.equal(warning({lifecycle, replacedBy: 'x'}), null);
    }
    const deprecated = warning({lifecycle: 'deprecated'});
    const retired = warning({lifecycle: 'retired'});
    assert.match(deprecated, /is deprecated/);
    assert.match(retired, /is retired/);
    assert.equal(warning({tombstone: true}), retired);
    assert.equal(warning({lifecycle: 'deprecated', tombstone: true}), retired);
    for (const text of [deprecated, retired]) {
        assert.match(text, /Existing installations can continue to use it\./);
        assert.doesNotMatch(text, /instead/);
        assert.deepEqual(parse(text).map(({type, name}) => [type, name]), [['containerDirective', 'warning']]);
    }
    const replacedBy = 'example-authority-connector';
    assert.match(warning({lifecycle: 'retired', replacedBy}), /For new installations, use Example Authority Connector instead\./);
    assert.match(warning({lifecycle: 'retired', replacedBy: 'a_b'}), /For new installations, use a\\_b instead\./);
});
