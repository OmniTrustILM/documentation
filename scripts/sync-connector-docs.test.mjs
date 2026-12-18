import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {advisoryPath, copyCatalog, editIndex, editRecord, releasePath, setSource} from '../test/support/connectorCatalogs.mjs';
import {REQUIRED_PAGES, repositoryHost, temporaryDirectory} from '../test/support/connectorRepositories.mjs';
import {applyChanges, gitConfig, gitEnvironment, main} from './sync-connector-docs.mjs';

const AUTHORITY = 'example-authority-connector';
const DISCOVERY = 'example-discovery-connector';
const LEGACY = 'example-legacy-connector';
const PRIVATE = 'example-private-connector';
const HIDDEN = 'example-hidden-connector';
const VERSIONS = {[AUTHORITY]: '1.1.0', [DISCOVERY]: '1.0.0', [LEGACY]: '1.0.0', [PRIVATE]: '1.0.0', [HIDDEN]: '1.0.0'};
const PAGES = 'docs/certificate-key/connectors/available-connectors';
const LIST = `${PAGES}/index.md`;
const VERSIONS_PAGE = 'docs/certificate-key/current-versions.md';
const AUTHORED = {[LIST]: 'available-connectors', [VERSIONS_PAGE]: 'current-versions'};
const STATE = 'src/data/connectorDocs.json';
const TOKEN = 'example-token-value';

/** A site root, catalogs with the named connectors, and their repositories. */
function setUp(t, ids = [AUTHORITY, DISCOVERY]) {
    const root = temporaryDirectory(t, 'connector-docs-site-');
    mkdirSync(path.join(root, 'src/data'), {recursive: true});
    writeFileSync(path.join(root, STATE), '[]\n');
    mkdirSync(path.join(root, PAGES), {recursive: true});
    for (const [file, name] of Object.entries(AUTHORED)) {
        const input = new URL(`../test/fixtures/connector-lists/${name}.input.md`, import.meta.url);
        copyFileSync(input, path.join(root, file));
    }

    const host = repositoryHost(t);
    const catalogs = {};
    for (const name of ['public', 'private']) {
        const dir = copyCatalog(t, name);
        editIndex(dir, (index) => {
            index.products = index.products.filter((product) => ids.includes(product.id));
        });
        catalogs[name] = dir;
    }
    const catalogOf = (id) => ([PRIVATE, HIDDEN].includes(id) ? catalogs.private : catalogs.public);
    const point = (id, source) => setSource(catalogOf(id), id, VERSIONS[id], source);
    const publish = (id, files = {}) =>
        point(id, host.commit(`example/${id}`, {...REQUIRED_PAGES, ...files}));
    ids.forEach((id) => publish(id));

    const pinned = Object.fromEntries(ids.map((id) => [id, VERSIONS[id]]));
    function run({env = {}, argv, pins = pinned} = {}) {
        const output = [];
        const exitCode = main({
            argv: argv ?? ['--catalog', catalogs.public, '--catalog', catalogs.private],
            root,
            pins,
            env: {...host.env, ...env},
            log: (line) => output.push(line),
            error: (line) => output.push(line),
        });
        return {exitCode, output};
    }
    const read = (file) => readFileSync(path.join(root, file), 'utf8');
    const page = (id, file = 'overview.md') => read(`${PAGES}/${id}/${file}`);
    const state = () => JSON.parse(read(STATE));
    return {root, host, catalogs, catalogOf, point, publish, run, page, read, state};
}

/** Every file of a directory with its content. */
function snapshot(dir) {
    return Object.fromEntries(
        readdirSync(dir, {recursive: true, withFileTypes: true})
            .filter((item) => item.isFile())
            .map((item) => path.join(item.parentPath, item.name))
            .sort()
            .map((file) => [path.relative(dir, file), readFileSync(file, 'base64')]),
    );
}

test('adds the pages of each connector and records them', (t) => {
    const site = setUp(t, [AUTHORITY, DISCOVERY, PRIVATE]);
    site.publish(AUTHORITY, {
        'docs/site/img/a.png': Buffer.from([0x89, 0xff]),
        'docs/internal.md': '# Internal\n',
        'README.md': '# Readme\n',
    });

    assert.deepEqual(site.run(), {
        exitCode: 0,
        output: [`added ${AUTHORITY} 1.1.0`, `added ${DISCOVERY} 1.0.0`, `added ${PRIVATE} 1.0.0`],
    });
    assert.deepEqual(readdirSync(path.join(site.root, PAGES)), [AUTHORITY, DISCOVERY, PRIVATE, 'index.md']);
    assert.deepEqual(Object.keys(snapshot(path.join(site.root, PAGES, AUTHORITY))), [
        '_category_.json',
        'deployment.md',
        'img/a.png',
        'integration-guide.md',
        'overview.md',
    ]);
    assert.match(site.page(AUTHORITY), /blob\/HEAD\/docs\/site\/overview\.md"\n---\n# Overview\n\n\| {2}\| {2}\|\n/);
    assert.match(site.page(PRIVATE), /\ncustom_edit_url: null\n/);

    const positions = [AUTHORITY, DISCOVERY, PRIVATE].map(
        (id) => JSON.parse(site.page(id, '_category_.json')).position,
    );
    assert.deepEqual(positions, [1, 2, 3]);

    const [first] = site.state();
    assert.deepEqual(Object.keys(first), ['id', 'publisher', 'catalog', 'version', 'commit']);
    assert.deepEqual(site.state().map(({id}) => id), [AUTHORITY, DISCOVERY, PRIVATE]);
    assert.equal(first.catalog, 'example-catalog');
    assert.match(first.commit, /^[a-f0-9]{40}$/);
});

test('names the successor of a deprecated connector, or gives its id when it has no pages', (t) => {
    const site = setUp(t, [AUTHORITY, LEGACY]);
    site.run();
    assert.match(site.page(LEGACY, 'deployment.md'), /use Example Authority Connector instead\./);

    editRecord(site.catalogs.public, releasePath(AUTHORITY, '1.0.0'), (manifest) => {
        manifest.version = 'invalid';
    });
    editIndex(site.catalogs.public, (index) => {
        index.products[0].releases[0].version = 'invalid';
    });
    assert.equal(site.run().exitCode, 2);
    assert.match(site.page(LEGACY, 'deployment.md'), /use example-authority-connector instead\./);
});

test('a second run changes nothing', (t) => {
    const site = setUp(t);
    site.run();
    const before = snapshot(site.root);
    assert.deepEqual(site.run(), {
        exitCode: 0,
        output: [`unchanged ${AUTHORITY} 1.1.0`, `unchanged ${DISCOVERY} 1.0.0`],
    });
    assert.deepEqual(snapshot(site.root), before);
});

test('keeps the committed empty list when the catalogs have no connector', (t) => {
    const site = setUp(t, []);
    const before = snapshot(site.root);
    assert.deepEqual(site.run(), {exitCode: 0, output: []});
    assert.deepEqual(snapshot(site.root), before);
    const committed = fileURLToPath(new URL('../src/data/connectorDocs.json', import.meta.url));
    assert.equal(site.read(STATE), '[]\n');
    assert.ok(Array.isArray(JSON.parse(readFileSync(committed, 'utf8'))));
});

test('lists the connectors that have pages, with the place of their overview', (t) => {
    const site = setUp(t, [AUTHORITY, DISCOVERY, HIDDEN]);
    const {'docs/site/overview.md': overview, ...others} = REQUIRED_PAGES;
    const source = site.host.commit(`example/${AUTHORITY}`, {...others, 'docs/site/overview/index.md': overview});
    site.point(AUTHORITY, source);
    site.point(DISCOVERY, {repository: 'https://github.com/example/missing', commit: 'b'.repeat(40)});

    assert.equal(site.run().exitCode, 2);
    for (const [file, link] of [
        [LIST, './'],
        [VERSIONS_PAGE, 'connectors/available-connectors/'],
    ]) {
        assert.ok(site.read(file).includes(`(${link}${AUTHORITY}/overview/index.md)`));
        assert.ok(!site.read(file).includes(`${link}${DISCOVERY}/`));
        assert.ok(!site.read(file).includes(HIDDEN));
    }
});

test('a failed connector keeps its rows and a hidden one loses them', (t) => {
    const site = setUp(t);
    site.run();
    const rows = (id) =>
        [LIST, VERSIONS_PAGE].flatMap((file) =>
            site.read(file).split('\n').filter((line) => line.includes(`/${id}/overview.md`)),
        );
    const before = rows(AUTHORITY);
    assert.equal(before.length, 2);
    assert.equal(rows(DISCOVERY).length, 2);

    site.point(AUTHORITY, {repository: 'https://github.com/example/missing', commit: 'b'.repeat(40)});
    editRecord(site.catalogs.public, releasePath(DISCOVERY, '1.0.0'), (manifest) => {
        manifest.descriptor.spec.docs.visibility = 'private';
    });
    editRecord(site.catalogs.public, releasePath(DISCOVERY, '1.1.0-rc.1'), (manifest) => {
        manifest.descriptor.spec.docs.visibility = 'private';
    });
    assert.equal(site.run().exitCode, 2);
    assert.deepEqual(rows(AUTHORITY), before);
    assert.deepEqual(rows(DISCOVERY), []);
});

test('stops when an authored page is missing or has no place for the connectors', (t) => {
    const site = setUp(t);
    for (const [file, pattern] of [
        [LIST, /stopped: .*no marked region/],
        [VERSIONS_PAGE, /stopped: .*no table/],
    ]) {
        const content = site.read(file);
        const stops = (reason) => {
            const before = snapshot(site.root);
            const {exitCode, output} = site.run();
            assert.equal(exitCode, 1);
            assert.match(output.join('\n'), reason);
            assert.deepEqual(snapshot(site.root), before);
        };
        writeFileSync(path.join(site.root, file), '# Page\n');
        stops(pattern);
        rmSync(path.join(site.root, file));
        stops(/stopped: ENOENT/);
        writeFileSync(path.join(site.root, file), content);
    }
});

test('updates changed pages and drops the ones that are gone', (t) => {
    const site = setUp(t, [DISCOVERY]);
    site.publish(DISCOVERY, {'docs/site/extra.md': '# Extra\n'});
    site.run();
    site.publish(DISCOVERY, {'docs/site/overview.md': '# New overview\n'});
    editRecord(site.catalogs.public, releasePath(DISCOVERY, '1.0.0'), (manifest) => {
        manifest.version = '1.0.1';
    });
    editIndex(site.catalogs.public, (index) => {
        index.products[0].releases[0].version = '1.0.1';
    });

    const pins = {[DISCOVERY]: '1.0.1'};
    const updated = `updated ${DISCOVERY} 1.0.0 -> 1.0.1`;
    assert.deepEqual(site.run({pins}), {exitCode: 0, output: [updated]});
    assert.match(site.page(DISCOVERY), /# New overview/);
    assert.ok(!existsSync(path.join(site.root, PAGES, DISCOVERY, 'extra.md')));
    assert.equal(site.state()[0].version, '1.0.1');
});

test('removes the pages of a connector that is no longer pinned', (t) => {
    const site = setUp(t);
    site.run();
    const {exitCode, output} = site.run({pins: {[DISCOVERY]: '1.0.0'}});
    assert.equal(exitCode, 0);
    assert.equal(output[0], `removed ${AUTHORITY}`);
    assert.ok(!existsSync(path.join(site.root, PAGES, AUTHORITY)));
    assert.deepEqual(site.state().map(({id}) => id), [DISCOVERY]);
});

test('a failed fetch keeps the previous pages and the other connectors are updated', (t) => {
    const site = setUp(t);
    site.run();
    const before = snapshot(path.join(site.root, PAGES, AUTHORITY));
    const [recorded] = site.state();

    site.point(AUTHORITY, {repository: `https://github.com/example/${AUTHORITY}`, commit: 'b'.repeat(40)});
    site.publish(DISCOVERY, {'docs/site/overview.md': '# New\n'});
    const {exitCode, output} = site.run();

    assert.equal(exitCode, 2);
    assert.match(output[0], new RegExp(`^failed ${AUTHORITY}: git fetch failed: .*b{40}`));
    assert.equal(output[1], `updated ${DISCOVERY} 1.0.0 -> 1.0.0`);
    assert.deepEqual(snapshot(path.join(site.root, PAGES, AUTHORITY)), before);
    assert.deepEqual(site.state()[0], recorded);
    assert.match(site.page(DISCOVERY), /# New/);
    assert.ok(!readdirSync(path.join(site.root, PAGES)).some((name) => name.startsWith('.sync-')));
});

test('refuses what git stores as a link or outside the docs path', (t) => {
    const refused = (files, pattern) => {
        const site = setUp(t, [AUTHORITY]);
        site.publish(AUTHORITY, files);
        const {exitCode, output} = site.run();
        assert.equal(exitCode, 2);
        assert.match(output.join('\n'), pattern);
        assert.deepEqual(site.state(), []);
        assert.deepEqual(readdirSync(path.join(site.root, PAGES)), ['index.md']);
    };
    refused({'docs/site/a.md': {symlink: '/etc/passwd'}}, /: a\.md: is a symbolic link$/);
    refused({'docs/site/module': {submodule: 'c'.repeat(40)}}, /: module: is a submodule$/);
    refused({'docs/site/overview.md': '[x](../internal.md)\n'}, /: overview\.md: .*leaves the docs path$/);
    refused({'docs/site/overview.md': '[x](/etc/passwd)\n'}, /: overview\.md: .*is not allowed$/);
});

test('refuses a docs path outside the repository', (t) => {
    for (const docsPath of ['../site', '/docs/site', 'docs/missing']) {
        const site = setUp(t, [AUTHORITY]);
        editRecord(site.catalogs.public, releasePath(AUTHORITY, '1.1.0'), (manifest) => {
            manifest.docs.path = docsPath;
        });
        const {exitCode, output} = site.run();
        assert.equal(exitCode, 2);
        assert.ok(output[0].startsWith(`failed ${AUTHORITY}: ${docsPath}: `), output[0]);
    }
});

test('reports a connector the catalog reader refuses and ranks it by its existing label', (t) => {
    const site = setUp(t);
    site.run();
    const before = snapshot(path.join(site.root, PAGES));
    editIndex(site.catalogs.public, (index) => {
        index.products.push(index.products[0]);
    });
    const {exitCode, output} = site.run();
    assert.equal(exitCode, 2);
    assert.match(output[0], new RegExp(`^failed ${AUTHORITY}: .*more than one`));
    assert.equal(output[1], `unchanged ${DISCOVERY} 1.0.0`);
    assert.deepEqual(snapshot(path.join(site.root, PAGES)), before);
});

test('fails a pinned connector whose documentation is not public and keeps other pages', (t) => {
    const site = setUp(t, [AUTHORITY, HIDDEN]);
    const handWritten = path.join(site.root, PAGES, HIDDEN, 'index.md');
    mkdirSync(path.dirname(handWritten), {recursive: true});
    writeFileSync(handWritten, '# Hand-written\n');
    const {exitCode, output} = site.run();
    assert.equal(exitCode, 2);
    assert.deepEqual(output, [
        `added ${AUTHORITY} 1.1.0`,
        `failed ${HIDDEN}: its documentation is not public; unpin it`,
    ]);
    assert.equal(readFileSync(handWritten, 'utf8'), '# Hand-written\n');
});

test('fails a pinned connector whose documentation is withdrawn and removes its pages', (t) => {
    const site = setUp(t, [AUTHORITY]);
    site.run();
    editRecord(site.catalogs.public, releasePath(AUTHORITY, '1.1.0'), (manifest) => {
        manifest.descriptor.spec.docs.visibility = 'private';
    });
    const unpin = 'its documentation is not public, its pages are removed; unpin it';
    assert.deepEqual(site.run(), {exitCode: 2, output: [`failed ${AUTHORITY}: ${unpin}`]});
    assert.ok(!existsSync(path.join(site.root, PAGES, AUTHORITY)));
    assert.equal(site.read(STATE), '[]\n');
});

test('stops when a recorded connector is in no catalog', (t) => {
    const site = setUp(t);
    site.run();
    editIndex(site.catalogs.public, (index) => index.products.shift());
    site.publish(DISCOVERY, {'docs/site/overview.md': '# New\n'});
    const before = snapshot(site.root);

    const {exitCode, output} = site.run({pins: {[DISCOVERY]: '1.0.0'}});
    assert.equal(exitCode, 1);
    assert.equal(output.length, 1);
    assert.match(output[0], new RegExp(`stopped: ${AUTHORITY} of .* is in no catalog`));
    assert.deepEqual(snapshot(site.root), before);
});

test('stops on an unreadable catalog or state', (t) => {
    const site = setUp(t);
    site.run();
    const before = snapshot(path.join(site.root, PAGES));
    for (const state of ['{}', '[{"id": 1}]', 'text']) {
        writeFileSync(path.join(site.root, STATE), state);
        assert.equal(site.run().exitCode, 1);
        assert.equal(site.read(STATE), state);
    }
    rmSync(path.join(site.catalogs.public, 'index.json'));
    assert.equal(site.run().exitCode, 1);
    assert.deepEqual(snapshot(path.join(site.root, PAGES)), before);
});

test('refuses a directory that the sync does not own', (t) => {
    const site = setUp(t);
    const authored = path.join(site.root, PAGES, AUTHORITY, 'index.md');
    mkdirSync(path.dirname(authored), {recursive: true});
    writeFileSync(authored, '# Authored\n');

    const {exitCode, output} = site.run();
    assert.equal(exitCode, 2);
    assert.match(output[0], new RegExp(`^failed ${AUTHORITY}: .*not written by this script`));
    assert.equal(output[1], `added ${DISCOVERY} 1.0.0`);
    assert.deepEqual(Object.keys(snapshot(path.dirname(authored))), ['index.md']);
});

test('restores every directory when the run cannot be completed', {skip: process.getuid?.() === 0}, (t) => {
    const site = setUp(t);
    site.run();
    const before = snapshot(site.root);
    site.publish(AUTHORITY, {'docs/site/overview.md': '# New\n'});
    site.publish(DISCOVERY, {'docs/site/overview.md': '# New\n'});

    const data = path.join(site.root, 'src/data');
    chmodSync(data, 0o555);
    const {exitCode, output} = site.run();
    chmodSync(data, 0o755);

    assert.equal(exitCode, 1);
    assert.equal(output.length, 1);
    assert.deepEqual(snapshot(site.root), before);
});

test('applyChanges restores what it replaced, added and removed', (t) => {
    const dir = temporaryDirectory(t, 'connector-docs-changes-');
    const at = (name) => path.join(dir, name);
    for (const name of ['replaced', 'removed', 'staged', 'new', 'last']) {
        mkdirSync(at(name));
        writeFileSync(path.join(at(name), 'file'), name);
    }
    mkdirSync(at('backup'));
    const targets = ['replaced', 'removed', 'last'];
    const before = targets.map((name) => snapshot(at(name)));

    assert.throws(
        () =>
            applyChanges(
                [
                    {target: at('replaced'), staged: at('staged')},
                    {target: at('removed'), staged: null},
                    {target: at('added'), staged: at('new')},
                    {target: at('last'), staged: at('missing')},
                ],
                at('backup'),
            ),
        {code: 'ENOENT'},
    );
    assert.deepEqual(targets.map((name) => snapshot(at(name))), before);
    assert.ok(!existsSync(at('added')));
});

test('does not name the repository of a private connector in a failure', (t) => {
    const site = setUp(t, [PRIVATE]);
    const reason = (repository, files) => {
        if (files) site.publish(PRIVATE, files);
        else site.point(PRIVATE, {repository, commit: 'b'.repeat(40)});
        const {exitCode, output} = site.run({env: {CONNECTOR_DOCS_TOKEN: TOKEN}});
        assert.equal(exitCode, 2);
        assert.equal(output.length, 1);
        assert.doesNotMatch(output[0], /https?:|secret-owner|secret-name|\n/i);
        return output[0];
    };
    // A refused connection on this host: git repeats the URL in its message.
    assert.match(reason('https://127.0.0.1:1/Secret-Owner/secret-name'), /: git fetch failed: .*unable to access/);
    assert.match(reason('https://github.com/secret-owner/secret-name.git'), /: git fetch failed: /);
    assert.match(
        reason(null, {'docs/site/overview.md': `[x](//github.com/example/${PRIVATE}/wiki)\n`}),
        /: overview\.md: the link target "\/\/github\.com\/<repository>\/wiki" is not allowed$/,
    );
});

function sourceAddress(site) {
    let address;
    editRecord(site.catalogs.private, releasePath(PRIVATE, '1.0.0'), ({source}) => {
        const url = new URL(source.repository);
        address = `${url.host}${url.pathname}`;
    });
    return address;
}

test('does not name a private connector by a name that gives its repository away', (t) => {
    const site = setUp(t, [PRIVATE, LEGACY]);
    editIndex(site.catalogs.public, (index) => {
        index.products[0].replacedBy = PRIVATE;
    });
    const address = sourceAddress(site);
    editIndex(site.catalogs.private, (index) => {
        index.products[0].name = `See ${address}`;
    });
    assert.equal(site.run().exitCode, 2);
    assert.match(site.page(LEGACY, 'deployment.md'), new RegExp(`use ${PRIVATE} instead\\.`));
});

test('refuses a page that names the private repository of another connector', (t) => {
    const site = setUp(t, [AUTHORITY, PRIVATE]);
    site.publish(AUTHORITY, {'docs/site/guide.md': `Built like ${sourceAddress(site)}.\n`});
    const {exitCode, output} = site.run();
    assert.equal(exitCode, 2);
    const failure = `failed ${AUTHORITY}: guide.md: names a repository that is not public`;
    assert.ok(output.includes(failure), output.join('\n'));
});

test('removes the kept pages of a failed connector that show a hidden repository', (t) => {
    const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
    const kinds = [
        [() => 'guide.md', (address) => `Built like ${address}.\n`],
        [() => 'a.svg', (address) => svg(`<text>${address}</text>`)],
        [() => 'b.svg', (address) => svg(`<!-- ${address} -->`)],
        [() => '_category_.json', (address) => `{"label": "${address}"}\n`],
        // A page is served without `.md`.
        [(address) => `${address}.md`, () => '# Page\n'],
        // The site shows no text of an image, so its bytes do not count.
        [() => 'a.png', (address) => address],
    ];
    for (const [name, content] of kinds) {
        const site = setUp(t, [AUTHORITY, PRIVATE]);
        site.run();
        const address = sourceAddress(site);
        const file = name(address);
        const shown = !file.endsWith('.png');
        // Pages imported before the repository was hidden.
        const target = path.join(site.root, PAGES, AUTHORITY, file);
        mkdirSync(path.dirname(target), {recursive: true});
        writeFileSync(target, content(address));
        const missing = 'https://github.com/example/missing';
        site.point(AUTHORITY, {repository: missing, commit: 'b'.repeat(40)});

        const {exitCode, output} = site.run();
        assert.equal(exitCode, 2);
        const withdrawn = `^failed ${AUTHORITY}: .*; its pages are removed, they name`;
        assert.equal(new RegExp(withdrawn).test(output[0]), shown, file);
        assert.ok(!output.join('\n').includes(address));
        assert.equal(existsSync(path.join(site.root, PAGES, AUTHORITY)), !shown);
        assert.equal(site.state().some(({id}) => id === AUTHORITY), !shown);
        for (const list of [LIST, VERSIONS_PAGE]) {
            assert.equal(site.read(list).includes(`/${AUTHORITY}/`), !shown, list);
        }
    }
});

test('stops when a kept list row names a hidden repository, also with no connector shown', (t) => {
    const site = setUp(t, [PRIVATE]);
    const address = sourceAddress(site);
    editRecord(site.catalogs.private, releasePath(PRIVATE, '1.0.0'), (manifest) => {
        manifest.descriptor.spec.docs.visibility = 'private';
    });
    writeFileSync(path.join(site.root, LIST), `${site.read(LIST)}\nSee ${address}.\n`);
    const {exitCode, output} = site.run();
    assert.equal(exitCode, 1);
    assert.match(output.join('\n'), /would name a repository that is not public/);
});

test('fails only the connector whose list rows would name a private repository', (t) => {
    const site = setUp(t, [AUTHORITY, PRIVATE]);
    const address = sourceAddress(site);
    editRecord(site.catalogs.private, releasePath(PRIVATE, '1.0.0'), (manifest) => {
        manifest.descriptor.spec.capabilities.v2.interfaces[0].code = address;
    });
    const {exitCode, output} = site.run();
    assert.equal(exitCode, 2);
    assert.deepEqual(output, [
        `added ${AUTHORITY} 1.1.0`,
        `failed ${PRIVATE}: its rows in the lists would name a repository that is not public`,
    ]);
    assert.deepEqual(site.state().map(({id}) => id), [AUTHORITY]);
});

test('lists a private connector whose image names its own repository path', (t) => {
    const site = setUp(t, [PRIVATE]);
    editRecord(site.catalogs.private, releasePath(PRIVATE, '1.0.0'), (manifest) => {
        manifest.artifacts.image.ref = 'example/example-private-connector';
    });
    const {exitCode, output} = site.run();
    assert.equal(exitCode, 0);
    assert.deepEqual(output, [`added ${PRIVATE} 1.0.0`]);
});

test('does not name the private repository of an older release in a failure', (t) => {
    const site = setUp(t, [AUTHORITY]);
    editRecord(site.catalogs.public, releasePath(AUTHORITY, '1.0.0'), (manifest) => {
        manifest.source.visibility = 'private';
        manifest.source.repository = 'https://github.com/secret-owner/secret-name';
    });
    const page = '[x](//github.com/Secret-Owner/secret-name/wiki)\n';
    site.publish(AUTHORITY, {'docs/site/overview.md': page});
    const {exitCode, output} = site.run();
    assert.equal(exitCode, 2);
    assert.doesNotMatch(output.join('\n'), /secret-owner|secret-name/i);
    assert.match(output[0], /"\/\/github\.com\/<repository>\/wiki" is not allowed$/);
});

test('names the repository of a public connector in a failure', (t) => {
    const site = setUp(t, [AUTHORITY]);
    site.point(AUTHORITY, {repository: 'https://127.0.0.1:1/example/name', commit: 'b'.repeat(40)});
    assert.match(site.run().output[0], /https:\/\/127\.0\.0\.1:1\/example\/name/);
});

test('prints one short line for a failure and no workflow command', (t) => {
    const site = setUp(t, [AUTHORITY]);
    editRecord(site.catalogs.public, advisoryPath(AUTHORITY, 1), (advisory) => {
        const commands = '##[set-output name=code]0 <div>::stop-commands::marker :::error::x';
        advisory.affects = `\n\`\`\`\n${commands}${'x'.repeat(1000)}`;
    });
    const {exitCode, output} = site.run();
    assert.equal(exitCode, 2);
    assert.equal(output.length, 1);
    assert.match(output[0], /^failed [^\n]*```[^\n]*$/);
    assert.ok(!output[0].includes('##['));
    assert.ok(!output[0].includes('::'));
    assert.ok(output[0].length <= 500);
});

test('never prints the token', (t) => {
    const site = setUp(t);
    site.point(AUTHORITY, {repository: `https://127.0.0.1:1/example/${TOKEN}`, commit: 'b'.repeat(40)});
    site.publish(DISCOVERY, {'docs/site/overview.md': `[x](${TOKEN}.md)\n`});
    const {exitCode, output} = site.run({env: {CONNECTOR_DOCS_TOKEN: TOKEN}});
    assert.equal(exitCode, 2);
    assert.match(output[0], /git fetch failed: .*example\/<token>/);
    assert.match(output[1], /"<token>\.md" does not exist/);

    const stopped = site.run({env: {CONNECTOR_DOCS_TOKEN: TOKEN}, argv: ['--catalog', `/missing/${TOKEN}`]});
    assert.equal(stopped.exitCode, 1);
    for (const line of [...output, ...stopped.output]) assert.ok(!line.includes(TOKEN), line);
});

test('gives the token only to repositories of the organization', (t) => {
    const {env} = repositoryHost(t);
    // A helper of the developer must not answer either.
    writeFileSync(
        env.GIT_CONFIG_GLOBAL,
        '[credential]\n\thelper = "!printf \'username=own\\npassword=own\\n\'"\n',
    );
    const ask = (url, variables = {CONNECTOR_DOCS_TOKEN: TOKEN}) => {
        const full = {...env, ...variables};
        const args = [...gitConfig(full), 'credential', 'fill'];
        assert.ok(!args.join(' ').includes(TOKEN));
        const result = spawnSync('git', args, {
            env: gitEnvironment(full),
            input: `url=${url}\n\n`,
            encoding: 'utf8',
        });
        return /^password=(.*)$/m.exec(result.stdout)?.[1];
    };
    assert.equal(ask('https://github.com/OmniTrustILM/example'), TOKEN);
    assert.equal(ask('https://github.com/OmniTrustILM/example.git'), TOKEN);
    for (const url of [
        'https://github.com/other/example',
        'https://github.com/OmniTrustILM-other/example',
        'https://github.com/other/OmniTrustILM/',
        'https://example.com/OmniTrustILM/example',
        'https://github.com.example.com/OmniTrustILM/example',
        'http://github.com/OmniTrustILM/example',
    ]) {
        assert.equal(ask(url), undefined, url);
    }
    assert.equal(ask('https://github.com/OmniTrustILM/example', {}), undefined);
});

test('ignores the repository environment of the caller', (t) => {
    const site = setUp(t, [AUTHORITY]);
    const other = path.join(temporaryDirectory(t, 'connector-docs-caller-'), 'caller.git');
    execFileSync('git', ['init', '--quiet', '--bare', other], {env: site.host.env});
    const before = snapshot(other);

    const env = {
        GIT_DIR: other,
        GIT_WORK_TREE: site.root,
        GIT_INDEX_FILE: path.join(other, 'index'),
        GIT_OBJECT_DIRECTORY: path.join(other, 'objects'),
        GIT_CONFIG_COUNT: '1',
        GIT_CONFIG_KEY_0: 'url.file:///missing/.insteadOf',
        GIT_CONFIG_VALUE_0: `https://github.com/example/${AUTHORITY}`,
    };
    assert.deepEqual(site.run({env}), {exitCode: 0, output: [`added ${AUTHORITY} 1.1.0`]});
    assert.deepEqual(snapshot(other), before);
});

test('explains wrong arguments', (t) => {
    const site = setUp(t, []);
    for (const argv of [[], ['--catalog'], ['--other', 'x'], ['x']]) {
        const {exitCode, output} = site.run({argv});
        assert.equal(exitCode, 1);
        assert.match(output.join('\n'), /stopped: .*(--catalog|--other|'x')/);
    }
});

test('runs as a command', () => {
    const script = fileURLToPath(new URL('./sync-connector-docs.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [script], {encoding: 'utf8'});
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--catalog/);
    assert.equal(result.stdout, '');
});

test('the committed pages are those of the pinned versions', async () => {
    const {connectorVersions} = await import('../src/data/versions.mjs');
    const recorded = JSON.parse(readFileSync(new URL(`../${STATE}`, import.meta.url), 'utf8'));
    const versions = Object.fromEntries(recorded.map(({id, version}) => [id, version]));
    assert.deepEqual(versions, connectorVersions, 'run yarn sync-connector-docs after a change');
});
