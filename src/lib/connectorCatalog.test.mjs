import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appendFileSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {inspect} from 'node:util';
import {
    advisoryPath,
    copyCatalog,
    editIndex,
    editRecord,
    fixtureCatalog,
    refreshHashes,
    releasePath,
    setSource,
} from '../../test/support/connectorCatalogs.mjs';
import {
    CatalogError,
    affects,
    publicRepository,
    readCatalogs,
    repositoryName,
    withoutHiddenRepositories,
} from './connectorCatalog.mjs';

const AUTHORITY = 'example-authority-connector';
const DISCOVERY = 'example-discovery-connector';
const LEGACY = 'example-legacy-connector';
const PRIVATE = 'example-private-connector';
const COMMIT = 'a'.repeat(40);

const fixtures = readCatalogs([fixtureCatalog('public'), fixtureCatalog('private')]);

function connector(id, result = fixtures) {
    const found = result.connectors.find((c) => c.id === id);
    assert.ok(found, `${id} is not among the connectors`);
    return found;
}

function product(index, id) {
    return index.products.find((p) => p.id === id);
}

function assertStops(dirs, message) {
    assert.throws(() => readCatalogs([dirs].flat()), (error) => {
        assert.ok(error instanceof CatalogError, `${error}`);
        assert.match(error.message, message);
        return true;
    });
}

test('lists the connectors of both catalogs by id and leaves out the hidden one', () => {
    assert.deepEqual(fixtures.connectors.map((c) => c.id), [
        AUTHORITY,
        DISCOVERY,
        'example-dual-connector',
        'example-external-connector',
        LEGACY,
        PRIVATE,
        'example-retired-connector',
    ]);
    assert.deepEqual(fixtures.hidden, [{id: 'example-hidden-connector'}]);
    assert.deepEqual(fixtures.failures, []);
});

test('shows the newest release that is not yanked, and the releases up to it', () => {
    const {version, manifest, releases} = connector(AUTHORITY);
    assert.equal(version, '1.1.0');
    assert.equal(manifest.version, '1.1.0');
    assert.deepEqual(releases.map((r) => [r.version, r.yanked]), [
        ['1.1.0', false],
        ['1.0.0', false],
    ]);
});

test('describes each release for a changelog', () => {
    const [shown, first] = connector(AUTHORITY).releases;
    const repository = 'https://github.com/example/example-authority-connector';
    assert.deepEqual(shown, {
        version: '1.1.0',
        date: '2026-04-01T10:00:00Z',
        tag: 'v1.1.0',
        changes: [
            {
                type: 'migration',
                summary: 'The configuration key for the CA URL was renamed.',
                reference: `${repository}/issues/12`,
            },
            {type: 'security', summary: 'Updates a vulnerable library.'},
        ],
        yanked: false,
        repository,
    });
    assert.deepEqual(first.changes, []);
});

test('sorts releases by version, not by text', (t) => {
    const dir = copyCatalog(t, 'public');
    const file = releasePath(DISCOVERY, '1.1.0-rc.1');
    editIndex(dir, (index) => {
        product(index, DISCOVERY).releases[1].version = '10.0.0';
    });
    editRecord(dir, file, (manifest) => {
        manifest.version = '10.0.0';
    });
    const {version, releases} = connector(DISCOVERY, readCatalogs([dir]));
    assert.equal(version, '10.0.0');
    assert.deepEqual(releases.map((r) => r.version), ['10.0.0', '1.0.0']);
});

test('applies compatibility and tested-with advisories without changing the manifest', () => {
    const {compatibility, manifest} = connector(AUTHORITY);
    assert.equal(compatibility.platform, '^2.20.0 <2.24.0');
    assert.equal(compatibility.kubernetes, '>=1.29.0');
    assert.deepEqual(compatibility.targets[0].testedWith, ['1.2.0', '2.1.0', '2.2.0']);

    const original = manifest.descriptor.spec.compatibility;
    assert.equal(original.platform, '^2.20.0');
    assert.deepEqual(original.targets[0].testedWith, ['1.2.0', '2.1.0']);
});

test('applies tested versions to the targets of a later compatibility advisory', (t) => {
    const dir = copyCatalog(t, 'public');
    editIndex(dir, (index) => {
        const advisories = product(index, AUTHORITY).advisories;
        advisories[1].number = 3;
        advisories[2].number = 2;
        advisories.reverse();
    });
    editRecord(dir, advisoryPath(AUTHORITY, 2), (advisory) => {
        advisory.number = 3;
        advisory.action.compatibility.targets = [{name: 'Example CA', versions: '2.x'}];
    });
    editRecord(dir, advisoryPath(AUTHORITY, 3), (advisory) => {
        advisory.number = 2;
    });
    const {compatibility} = connector(AUTHORITY, readCatalogs([dir]));
    assert.deepEqual(compatibility.targets, [
        {name: 'Example CA', versions: '2.x', testedWith: ['2.1.0', '2.2.0']},
    ]);
});

test('ignores advisories for other releases, unknown targets and unknown actions', (t) => {
    const dir = copyCatalog(t, 'public');
    editRecord(dir, advisoryPath(AUTHORITY, 1), (advisory) => {
        advisory.action = {type: 'somethingNew'};
    });
    editRecord(dir, advisoryPath(AUTHORITY, 3), (advisory) => {
        advisory.action.target = 'Another CA';
    });
    const {version, compatibility} = connector(AUTHORITY, readCatalogs([dir]));
    assert.equal(version, '1.2.0');
    assert.deepEqual(compatibility, {platform: '^2.21.0'});
});

test('shows only released versions, and no connector without one', (t) => {
    const {version, releases} = connector(DISCOVERY);
    assert.equal(version, '1.0.0');
    assert.deepEqual(releases.map((r) => r.version), ['1.0.0']);
    const dir = copyCatalog(t, 'public');
    editIndex(dir, (index) => {
        product(index, DISCOVERY).releases.splice(0, 1);
    });
    assert.ok(readCatalogs([dir]).hidden.some(({id}) => id === DISCOVERY));
});

test('shows the pinned release of each pinned connector and hides the others', (t) => {
    const dir = copyCatalog(t, 'public');
    const pinned = (pins) => readCatalogs([dir], pins);
    const result = pinned({[AUTHORITY]: '1.0.0'});
    assert.deepEqual(result.connectors.map(({id}) => id), [AUTHORITY]);
    assert.equal(result.connectors[0].version, '1.0.0');
    assert.deepEqual(result.connectors[0].releases.map((r) => r.version), ['1.0.0']);
    assert.ok(result.hidden.some(({id}) => id === DISCOVERY));
    const reason = (id, version) => pinned({[id]: version}).failures[0].reason;
    assert.equal(reason(AUTHORITY, '1.2.0'), 'the pinned version 1.2.0 is yanked');
    assert.equal(reason(AUTHORITY, '9.0.0'), 'the pinned version 9.0.0 is not a released version');
    assert.equal(
        reason(DISCOVERY, '1.1.0-rc.1'),
        'the pinned version 1.1.0-rc.1 is not a released version',
    );
    editRecord(dir, releasePath(AUTHORITY, '1.2.0'), (manifest) => {
        manifest.descriptor.spec.docs.visibility = 'private';
    });
    editIndex(dir, (index) => {
        product(index, DISCOVERY).releases = [];
    });
    assert.equal(reason(DISCOVERY, '1.0.0'), 'the pinned version 1.0.0 is not a released version');
    // A newer release withdraws the docs of the pinned one.
    assert.ok(pinned({[AUTHORITY]: '1.0.0'}).hidden.some(({id}) => id === AUTHORITY));
    assert.throws(
        () => pinned({'example-unknown-connector': '1.0.0'}),
        /example-unknown-connector is pinned but in no catalog/,
    );
});

test('takes name, lifecycle, successor and tombstone from the index', () => {
    const legacy = connector(LEGACY);
    assert.equal(legacy.lifecycle, 'deprecated');
    assert.equal(legacy.manifest.descriptor.metadata.lifecycle, 'active');
    assert.equal(legacy.replacedBy, AUTHORITY);
    assert.equal(legacy.tombstone, false);

    const retired = connector('example-retired-connector');
    assert.equal(retired.lifecycle, 'retired');
    assert.equal(retired.replacedBy, null);
    assert.equal(retired.tombstone, true);
    assert.equal(retired.name, 'Example Retired Connector');
    assert.equal(retired.support, 'official');
});

test('takes the lifecycle of an older shown release from its own advisories', (t) => {
    const dir = copyCatalog(t, 'public');
    // 1.1.0 is shown, as 1.2.0 is yanked.
    editRecord(dir, advisoryPath(AUTHORITY, 2), (advisory) => {
        advisory.affects = '1.1.0';
        advisory.action = {type: 'lifecycle', lifecycle: 'maintenance'};
    });
    const lifecycle = (affects, fromIndex = 'active') => {
        editRecord(dir, advisoryPath(AUTHORITY, 3), (advisory) => {
            advisory.affects = affects;
            advisory.action = {type: 'lifecycle', lifecycle: 'deprecated', replacedBy: DISCOVERY};
        });
        editIndex(dir, (index) => {
            index.products.find(({id}) => id === AUTHORITY).lifecycle = fromIndex;
        });
        const {lifecycle: state, replacedBy} = connector(AUTHORITY, readCatalogs([dir]));
        return [state, replacedBy];
    };
    // The highest-numbered advisory that affects the release wins.
    assert.deepEqual(lifecycle('1.1.0'), ['deprecated', DISCOVERY]);
    assert.deepEqual(lifecycle('1.2.0'), ['maintenance', null]);
    // A retired product is retired in every release.
    assert.deepEqual(lifecycle('1.1.0', 'retired'), ['retired', null]);

    editRecord(dir, advisoryPath(AUTHORITY, 2), (advisory) => {
        advisory.affects = '1.0.0';
    });
    lifecycle('1.0.0');
    editRecord(dir, releasePath(AUTHORITY, '1.1.0'), (manifest) => {
        delete manifest.descriptor.metadata.lifecycle;
    });
    const failure = () => readCatalogs([dir]).failures.map(({id, reason}) => ({id, reason}));
    assert.deepEqual(failure(), [
        {id: AUTHORITY, reason: 'release 1.1.0: the descriptor has no lifecycle'},
    ]);
    editRecord(dir, advisoryPath(AUTHORITY, 2), (advisory) => {
        advisory.affects = '1.1.0';
        delete advisory.action.lifecycle;
    });
    assert.deepEqual(failure(), [
        {id: AUTHORITY, reason: 'release 1.1.0: advisory 2 has no lifecycle'},
    ]);
});

test('keeps the capabilities and the deployment of the descriptor', () => {
    const capabilities = (id) => connector(id).manifest.descriptor.spec.capabilities;
    assert.deepEqual(Object.keys(capabilities(DISCOVERY)), ['v1']);
    assert.deepEqual(Object.keys(capabilities(AUTHORITY)), ['v2']);
    assert.deepEqual(Object.keys(capabilities('example-dual-connector')), ['v1', 'v2']);
    assert.equal(capabilities(AUTHORITY).v2.interfaces[1].code, 'quantumOracle');

    const {deployment, sizing} = connector('example-external-connector').manifest.descriptor.spec;
    assert.deepEqual(Object.keys(deployment), ['external']);
    assert.equal(sizing.host.os, 'windows');
});

test('marks a connector of the private catalog and gives it no repository', () => {
    const found = connector(PRIVATE);
    assert.equal(found.publisher, 'example');
    assert.equal(found.catalog, 'example-catalog-private');
    assert.equal(found.onRequest, true);
    assert.equal(found.repository, null);
    assert.equal(found.releases[0].repository, null);

    const shown = connector(AUTHORITY);
    assert.equal(shown.catalog, 'example-catalog');
    assert.equal(shown.onRequest, false);
    assert.equal(shown.repository, 'https://github.com/example/example-authority-connector');
});

test('gives a repository only for a public source in a public catalog', () => {
    const repository = 'https://git.example.com/example/a';
    const decide = (onRequest, visibility) =>
        publicRepository({onRequest, source: {repository, visibility}});
    assert.equal(decide(false, 'public'), repository);
    assert.equal(decide(true, 'public'), null);
    assert.equal(decide(false, 'internal'), null);
    assert.equal(decide(false, undefined), null);
    assert.equal(decide(undefined, 'public'), null);
});

test('decides the repository of each release on its own', (t) => {
    const dir = copyCatalog(t, 'public');
    let older;
    editRecord(dir, releasePath(AUTHORITY, '1.0.0'), (manifest) => {
        manifest.source.visibility = 'private';
        manifest.source.repository = 'https://github.com/example/example-authority-connector-old';
        older = manifest.source.repository;
    });
    const {releases, repository, hiddenRepositories} = connector(AUTHORITY, readCatalogs([dir]));
    assert.deepEqual(releases.map((r) => r.repository === null), [false, true]);
    assert.notEqual(repository, null);
    assert.deepEqual(hiddenRepositories, [older]);
});

test('hides a connector whose documentation visibility is not clearly public', (t) => {
    const dir = copyCatalog(t, 'public');
    const set = (docs) => {
        editRecord(dir, releasePath(LEGACY, '1.0.0'), (manifest) => {
            manifest.descriptor.spec.docs = docs;
        });
        return readCatalogs([dir]).hidden.length;
    };
    assert.equal(set({path: 'docs/site', visibility: 'public'}), 0);
    assert.equal(set({path: 'docs/site', visibility: 'Public'}), 1);
    assert.equal(set({path: 'docs/site', visibility: null}), 1);
    assert.equal(set(undefined), 1);
    assert.equal(set(true), 1);
    assert.equal(set('private'), 1);
    assert.equal(set(['public']), 1);
});

test('reads an index without products', (t) => {
    const EMPTY = {
        connectors: [],
        hidden: [],
        failures: [],
        hiddenRepositories: [],
        hiddenPaths: [],
    };
    const dir = copyCatalog(t, 'public');
    editIndex(dir, (index) => {
        delete index.products;
    });
    assert.deepEqual(readCatalogs([dir]), EMPTY);
    assert.deepEqual(readCatalogs([]), EMPTY);
});

test('fails an id that two catalogs or two publishers use, once', (t) => {
    const dir = copyCatalog(t, 'private');
    const changes = [
        [PRIVATE, {id: AUTHORITY}],
        ['example-hidden-connector', {id: AUTHORITY, publisher: 'another'}],
    ];
    for (const [id, change] of changes) {
        editIndex(dir, (index) => Object.assign(product(index, id), change));
        editRecord(dir, releasePath(id, '1.0.0'), (manifest) => Object.assign(manifest, change));
    }
    const result = readCatalogs([fixtureCatalog('public'), dir]);
    assert.deepEqual(result.failures.map((f) => f.id), [AUTHORITY]);
    assert.match(result.failures[0].reason, /more than one/);
    assert.ok(!result.connectors.some((c) => c.id === AUTHORITY));
    assert.deepEqual(result.hidden, []);
});

test('fails only the connector with an advisory range that cannot be read', (t) => {
    for (const affects of ['not a range', '', ' , ', 1.1]) {
        const dir = copyCatalog(t, 'public');
        editRecord(dir, advisoryPath(LEGACY, 1), (advisory) => {
            advisory.affects = affects;
        });
        const result = readCatalogs([dir]);
        assert.deepEqual(result.failures.map((f) => f.id), [LEGACY]);
        assert.match(result.failures[0].reason, /advisory 1/);
        assert.equal(result.connectors.length, 5);
    }
});

test('does not quote the repository of a private connector in a failure', (t) => {
    const dir = copyCatalog(t, 'private');
    editRecord(dir, releasePath(PRIVATE, '1.0.0'), (manifest) => {
        manifest.version = 'git.example.com/Example/example-private-connector';
    });
    editIndex(dir, (index) => {
        product(index, PRIVATE).releases[0].version = 'git.example.com/Example/example-private-connector';
    });
    const [failure] = readCatalogs([dir]).failures;
    assert.equal(failure.reason, 'git.example.com/<repository> is not a semantic version');
});

test('hides the repositories that are not public from the pages of every connector', () => {
    const repository = 'https://git.example.com/example/example-private-connector';
    assert.ok(new Set(connector(AUTHORITY).hiddenRepositories).has(repository));
    const {hiddenRepositories} = connector(PRIVATE);
    assert.deepEqual(connector(AUTHORITY).hiddenRepositories, hiddenRepositories);
});

test('removes a hidden repository from a message, also when it is encoded', () => {
    const hidden = ['https://git.example.com/Secret-Owner/secret-name.git'];
    const redact = (message) => withoutHiddenRepositories(message, hidden);
    assert.equal(
        redact('see git.example.com:secret-owner/Secret-Name'),
        'see git.example.com:<repository>',
    );
    for (const encoded of [
        'secret-owner/secret%2Dname',
        '&#115;ecret-owner/secret-name',
        'secret&hyphen;owner/secretname',
        '//git.example.com/secret-owner/temporary/../secret-name/wiki',
    ]) {
        assert.equal(redact(`see ${encoded}`), 'the reason names a repository that is not public');
    }
    assert.equal(redact('see other-owner/secret'), 'see other-owner/secret');
    assert.equal(redact('see secret-owner/secret-name.git.'), 'see <repository>.');
    assert.notEqual(redact('see secret-owner/secret-name-ng'), 'see <repository>-ng');
    const escaped = ['https://git.example.com/secret-owner/secret%2Dname'];
    const message = 'see secret-owner/secret-name';
    assert.equal(withoutHiddenRepositories(message, escaped), 'see <repository>');
    assert.equal(redact('a &#bad; &#99999999; &#x110000; range'), 'a &#bad; &#99999999; &#x110000; range');
});

test('does not hide a repository that a newer release publishes', (t) => {
    const dir = copyCatalog(t, 'public');
    let older;
    editRecord(dir, releasePath(AUTHORITY, '1.0.0'), (manifest) => {
        manifest.source.visibility = 'private';
        const shown = manifest.source.repository;
        manifest.source.repository = `${shown.replace('github.com', 'GitHub.com.')}.git`;
        older = manifest.source.repository;
    });
    const {repository, hiddenRepositories} = connector(AUTHORITY, readCatalogs([dir]));
    assert.notEqual(repository, null);
    assert.notEqual(older, repository);
    assert.deepEqual(hiddenRepositories, []);
});

test('names the path of a hidden repository unless a public repository or image shows it', (t) => {
    const dir = copyCatalog(t, 'public');
    // 1.1.0 is shown, as 1.2.0 is yanked; 1.0.0 is not shown.
    const image = (version, ref) =>
        editRecord(dir, releasePath(AUTHORITY, version), (manifest) => {
            manifest.artifacts.image.ref = ref;
        });
    const hide = (repository, ref) => {
        editRecord(dir, releasePath(AUTHORITY, '1.0.0'), (manifest) => {
            manifest.source.visibility = 'private';
            manifest.source.repository = repository;
        });
        image('1.1.0', ref);
    };
    const old = 'https://git.example.com/example/example-old-connector';
    hide(old, 'registry.example.com/example/a');
    const paths = () => connector(AUTHORITY, readCatalogs([dir])).hiddenPaths;
    assert.deepEqual(paths(), ['example/example-old-connector']);
    hide(old, 'registry.example.com:5000/example/example-old-connector');
    assert.deepEqual(paths(), []);
    hide(old, 'example/example-old-connector');
    assert.deepEqual(paths(), []);
    hide(old, 'registry/example/example-old-connector');
    assert.deepEqual(paths(), ['example/example-old-connector']);
    // The site does not show the image of a release that it does not show.
    hide(old, 'registry.example.com/example/a');
    image('1.0.0', 'registry.example.com/example/example-old-connector');
    assert.deepEqual(paths(), ['example/example-old-connector']);
    const shown = connector(AUTHORITY, readCatalogs([dir])).repository;
    hide(shown.replace('github.com', 'git.example.com'), 'registry.example.com/example/a');
    assert.deepEqual(paths(), []);
});

test('exempts the image of a private catalog only on the pages of its connector', () => {
    // Its repository is hidden, and its image names the same path.
    const path = 'example/example-private-connector';
    assert.ok(fixtures.hiddenPaths.includes(path));
    assert.ok(connector(AUTHORITY).hiddenPaths.includes(path));
    assert.ok(!connector(PRIVATE).hiddenPaths.includes(path));
});

test('exempts the images of a private connector on its kept pages when it fails', (t) => {
    const dir = copyCatalog(t, 'private');
    editIndex(dir, (index) => {
        product(index, PRIVATE).releases[0].version = 'latest';
    });
    editRecord(dir, releasePath(PRIVATE, '1.0.0'), (manifest) => {
        manifest.version = 'latest';
    });
    const result = readCatalogs([dir]);
    const failure = result.failures.find(({id}) => id === PRIVATE);
    assert.ok(failure, 'the connector fails');
    assert.ok(result.hiddenPaths.includes('example/example-private-connector'));
    assert.ok(!failure.hiddenPaths.includes('example/example-private-connector'));
    assert.deepEqual(failure.hiddenRepositories, result.hiddenRepositories);
});

test('keeps a repository hidden that only shares the host name of a public one', (t) => {
    const dir = copyCatalog(t, 'public');
    let older;
    editRecord(dir, releasePath(AUTHORITY, '1.0.0'), (manifest) => {
        manifest.source.visibility = 'private';
        const shown = manifest.source.repository;
        manifest.source.repository = shown.replace('github.com', 'github.com:8443');
        older = manifest.source.repository;
    });
    const {hiddenRepositories} = connector(AUTHORITY, readCatalogs([dir]));
    assert.deepEqual(hiddenRepositories, [older]);
});

test('fails a connector whose releases are all yanked', (t) => {
    const dir = copyCatalog(t, 'public');
    editRecord(dir, advisoryPath(AUTHORITY, 1), (advisory) => {
        advisory.affects = '*';
    });
    const [failure, ...others] = readCatalogs([dir]).failures;
    assert.deepEqual(others, []);
    assert.equal(failure.id, AUTHORITY);
    assert.equal(failure.reason, 'no released version is offered');
});

test('fails a connector with a version that is not semantic', (t) => {
    const dir = copyCatalog(t, 'public');
    editIndex(dir, (index) => {
        product(index, LEGACY).releases[0].version = 'latest';
    });
    editRecord(dir, releasePath(LEGACY, '1.0.0'), (manifest) => {
        manifest.version = 'latest';
    });
    const {failures} = readCatalogs([dir]);
    assert.deepEqual(failures.map((f) => f.id), [LEGACY]);
    assert.match(failures[0].reason, /latest/);
});

test('agrees with the shared version range vectors', () => {
    const vectors = JSON.parse(
        readFileSync(path.join(fixtureCatalog('public'), '../compat-vectors.json'), 'utf8'),
    );
    for (const {range, version, satisfies} of vectors) {
        assert.equal(affects({affects: range}, version), satisfies, `${version} in ${range}`);
    }
});

test('reads the source a test sets', (t) => {
    const dir = copyCatalog(t, 'public');
    const repository = 'https://git.example.com/example/other';
    setSource(dir, LEGACY, '1.0.0', {repository, commit: COMMIT});
    const {manifest} = connector(LEGACY, readCatalogs([dir]));
    assert.equal(manifest.source.repository, repository);
    assert.equal(manifest.docs.commit, COMMIT);
});

test('stops on an index it cannot read', (t) => {
    const dir = copyCatalog(t, 'public');
    const file = path.join(dir, 'index.json');
    writeFileSync(file, '{');
    assertStops(dir, /index\.json/);
    writeFileSync(file, 'null');
    assertStops(dir, /apiVersion/);
    rmSync(file);
    assertStops(dir, /index\.json/);
});

test('stops on an index with an unexpected value', (t) => {
    const cases = [
        [(index) => {index.apiVersion = 'catalog.otilm.com/v2';}, /apiVersion/],
        [(index) => {index.kind = 'Catalog';}, /kind/],
        [(index) => {index.visibility = 'internal';}, /visibility/],
        [(index) => {index.products = {};}, /products/],
        [(index) => {index.products[0].id = '../escape';}, /id/],
        [(index) => {index.products[0].id = 'another-connector';}, /does not match/],
        [(index) => {index.products[0].publisher = 'another';}, /does not match/],
        [(index) => {index.products[0].releases[0].version = '1.0.1';}, /does not match/],
        [(index) => {index.products[0].advisories[0].number = 9;}, /does not match/],
    ];
    for (const [edit, message] of cases) {
        const dir = copyCatalog(t, 'public');
        editIndex(dir, edit);
        assertStops(dir, message);
    }
});

test('does not print the value of a record that does not match the index', (t) => {
    // The value is not checked yet, so it may name a repository that is not public.
    const dir = copyCatalog(t, 'public');
    editRecord(dir, releasePath(AUTHORITY, '1.0.0'), (manifest) => {
        manifest.version = 'https://git.example.com/secret-owner/secret-name';
    });
    assertStops(dir, /version does not match 1\.0\.0 in the index$/);
    assert.throws(() => readCatalogs([dir]), (error) => !error.message.includes('secret'));
});

test('stops when a listed file was changed, or is missing', (t) => {
    const files = [
        'keys/catalog-2026.pub',
        'publishers/example.yaml',
        releasePath(AUTHORITY, '1.0.0'),
        advisoryPath(AUTHORITY, 1),
    ];
    for (const file of files) {
        const dir = copyCatalog(t, 'public');
        appendFileSync(path.join(dir, file), '\n');
        assertStops(dir, /sha256/);
        rmSync(path.join(dir, file));
        assertStops(dir, /cannot be read/);
    }
});

test('does not name the product of a private catalog that stops the run', (t) => {
    const hidden = 'example-hidden-connector';
    const dir = copyCatalog(t, 'private');
    rmSync(path.join(dir, releasePath(hidden, '1.0.0')));
    assertStops(dir, /^(?!.*example-hidden).*a product of this private catalog has an invalid record$/);
});

test('names a repository by its owner and name', () => {
    for (const end of ['', '/', '.git', '.git//']) {
        assert.equal(repositoryName(`https://github.com/example/connector${end}`), 'example/connector');
    }
});

test('stops on a file outside the catalog', (t) => {
    const other = copyCatalog(t, 'private');
    const outside = path.join(other, 'catalog.yaml');

    const dir = copyCatalog(t, 'public');
    for (const file of [path.relative(dir, outside), outside, 'keys/link.pub', undefined]) {
        if (file === 'keys/link.pub') symlinkSync(outside, path.join(dir, file));
        editIndex(dir, (index) => {
            index.keys[0].path = file;
        });
        assertStops(dir, file ? /outside the catalog/ : /path/);
    }
});

test('stops on a manifest or an advisory with an unexpected value', (t) => {
    const release = releasePath(AUTHORITY, '1.1.0');
    const advisory = advisoryPath(AUTHORITY, 1);
    const repository = (value) => [release, (m) => {m.source.repository = value;}, /repository/];
    const cases = [
        [release, (m) => {m.apiVersion = 'catalog.otilm.com/v2';}, /apiVersion/],
        [release, (m) => {m.kind = 'Advisory';}, /kind/],
        [advisory, (a) => {a.apiVersion = 'catalog.otilm.com/v2';}, /apiVersion/],
        [advisory, (a) => {a.kind = 'ReleaseManifest';}, /kind/],
        [advisory, (a) => {a.revision = 2;}, /revision/],
        [release, (m) => {delete m.descriptor.spec.compatibility;}, /compatibility/],
        [release, (m) => {m.source.commit = 'main';}, /commit/],
        [release, (m) => {m.docs.commit = '--upload-pack=x';}, /commit/],
        [release, (m) => {delete m.docs;}, /commit/],
        repository('http://git.example.com/example/a'),
        repository('https://user:secret@git.example.com/example/a'),
        repository('git@git.example.com:example/a'),
        repository('file:///tmp/a'),
        repository(undefined),
    ];
    for (const [file, edit, message] of cases) {
        const dir = copyCatalog(t, 'public');
        editRecord(dir, file, edit);
        assertStops(dir, message);
    }
});

test('does not repeat the credentials of a refused repository URL', (t) => {
    const dir = copyCatalog(t, 'public');
    const repository = 'https://user:hunter2@git.example.com/example/a';
    setSource(dir, LEGACY, '1.0.0', {repository, commit: COMMIT});
    assert.throws(() => readCatalogs([dir]), (error) => !error.message.includes('hunter2'));
});

test('stops on a manifest that is not YAML', (t) => {
    const dir = copyCatalog(t, 'public');
    const file = releasePath(AUTHORITY, '1.0.0');
    // The message quotes nothing of the file, which may name a repository that is not public.
    writeFileSync(path.join(dir, file), 'source: git.example.com/secret-owner/secret-name: [');
    refreshHashes(dir);
    assertStops(dir, /1\.0\.0\.yaml cannot be parsed at line 1, column \d+$/);
    // As a log shows the error, with its message and every cause.
    assert.throws(() => readCatalogs([dir]), (error) => !inspect(error).includes('secret'));
});

test('stops when the same catalog is given twice', (t) => {
    assertStops([fixtureCatalog('public'), copyCatalog(t, 'public')], /example-catalog.*twice/);
});

test('a hidden connector never appears as a failure', (t) => {
    const dir = copyCatalog(t, 'private');
    editRecord(dir, releasePath('example-hidden-connector', '1.0.0'), (manifest) => {
        manifest.version = 'one';
    });
    editIndex(dir, (index) => {
        product(index, 'example-hidden-connector').releases[0].version = 'one';
    });
    const {hidden, failures} = readCatalogs([dir]);
    assert.deepEqual(hidden, [{id: 'example-hidden-connector'}]);
    assert.deepEqual(failures, []);
});

test('does not name a hidden connector as a successor', (t) => {
    const dir = copyCatalog(t, 'public');
    editIndex(dir, (index) => {
        product(index, LEGACY).replacedBy = 'example-hidden-connector';
    });
    const result = readCatalogs([dir, fixtureCatalog('private')]);
    assert.equal(connector(LEGACY, result).replacedBy, null);
});
