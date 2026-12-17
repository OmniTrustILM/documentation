// Read connector catalogs and decide what the documentation shows of each connector.

import {createHash} from 'node:crypto';
import {readFileSync, realpathSync} from 'node:fs';
import path from 'node:path';
import semver from 'semver';
import {parse} from 'yaml';

const API_VERSION = 'catalog.otilm.com/v1';
const PRODUCT_ID = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/;
const COMMIT = /^[a-f0-9]{40}$/;
const REPOSITORY = /^https:\/\/[^\s/@?#\\]+\/[^\s?#\\]+$/;

/** A catalog that cannot be trusted or understood. It stops the whole run. */
export class CatalogError extends Error {
    name = 'CatalogError';
}

/** A problem of one connector. The other connectors are not affected. */
class ConnectorError extends Error {}

/**
 * @typedef {object} Release
 * @property {string} version
 * @property {string} date
 * @property {string | null} tag
 * @property {Array<{type: string, summary: string, reference?: string}>} changes
 * @property {boolean} yanked
 * @property {string | null} repository source repository URL, null when it must not be shown
 */

/**
 * @typedef {object} Connector
 * @property {string} id
 * @property {string} publisher
 * @property {string} catalog name of the catalog
 * @property {boolean} onRequest the connector comes from a private catalog
 * @property {string} name
 * @property {string} support
 * @property {string} lifecycle
 * @property {string | null} replacedBy id of the successor, null also when that one is hidden
 * @property {boolean} tombstone
 * @property {string} version version of the shown release
 * @property {string | null} repository source repository URL of the shown release, null when it
 *     must not be shown
 * @property {string[]} hiddenRepositories source repository URLs of the releases that must not be
 *     shown, which the site must not name either
 * @property {any} manifest manifest of the shown release, as published
 * @property {any} compatibility compatibility of the shown release with the advisories applied
 * @property {Release[]} releases every release, newest first
 */

/**
 * Read catalogs from local directories.
 * @param {string[]} dirs
 * @returns {{
 *     connectors: Connector[],
 *     hidden: Array<{id: string}>,
 *     failures: Array<{id: string, reason: string}>,
 * }} each list sorted by id
 * @throws {CatalogError}
 */
export function readCatalogs(dirs) {
    const catalogs = dirs.map(readCatalog);
    const names = catalogs.map((catalog) => catalog.name);
    const repeated = names.find((name, i) => names.indexOf(name) !== i);
    if (repeated !== undefined) throw new CatalogError(`catalog ${repeated} is given twice`);

    const products = Map.groupBy(catalogs.flatMap((c) => c.products), (p) => p.entry.id);
    const result = {connectors: [], hidden: [], failures: []};
    for (const id of [...products.keys()].sort((a, b) => (a < b ? -1 : 1))) {
        // Checked before anything can fail, so that a failure never names such a connector.
        const manifests = products.get(id).flatMap((product) => product.manifests);
        if (manifests.length > 0 && !manifests.some(isDocumented)) {
            result.hidden.push({id});
            continue;
        }
        try {
            const connector = toConnector(products.get(id));
            if (isDocumented(connector.manifest)) result.connectors.push(connector);
            else result.hidden.push({id});
        } catch (error) {
            if (!(error instanceof ConnectorError)) throw error;
            result.failures.push({id, reason: withoutPrivateRepositories(error.message, products.get(id))});
        }
    }
    // The pages of other connectors must not name a hidden one either.
    for (const connector of result.connectors) {
        if (result.hidden.some(({id}) => id === connector.replacedBy)) connector.replacedBy = null;
    }
    return result;
}

/**
 * The source repository URL, or null when a reader must not see it.
 * @param {{onRequest: boolean, source: {repository: string, visibility: string}}} release
 * @returns {string | null}
 */
export function publicRepository({onRequest, source}) {
    return onRequest === false && source.visibility === 'public' ? source.repository : null;
}

/**
 * Where a text names a repository by its host, owner and name, as a URL or as an SSH address
 * (`host:owner/name`), in any case.
 * @param {string} repository URL
 * @returns {RegExp}
 */
export function repositoryAddress(repository) {
    const {host} = new URL(repository);
    const name = repositoryName(repository);
    return new RegExp(`${RegExp.escape(host)}[/:]${RegExp.escape(name)}`, 'gi');
}

/**
 * Whether a text names a repository of a connector that must not be shown.
 * @param {string} text
 * @param {{hiddenRepositories: string[]}} connector
 * @returns {boolean}
 */
export function namesHiddenRepository(text, {hiddenRepositories}) {
    return hiddenRepositories.some((repository) => repositoryAddress(repository).test(text));
}

/**
 * Owner and name of a repository.
 * @param {string} repository URL
 * @returns {string}
 */
export function repositoryName(repository) {
    const segments = new URL(repository).pathname.split('/').filter(Boolean);
    return segments.join('/').replace(/\.git$/, '');
}

function readCatalog(dir) {
    const file = path.join(dir, 'index.json');
    const index = parseRecord(file, 'CatalogIndex', JSON.parse, () => readFileSync(file, 'utf8'));
    if (!['public', 'private'].includes(index.visibility)) {
        throw new CatalogError(`${file}: unknown visibility ${index.visibility}`);
    }

    const entries = (owner, key) => {
        const value = owner[key] ?? [];
        if (!Array.isArray(value)) throw new CatalogError(`${file}: ${key} is not a list`);
        return value;
    };
    for (const entry of [...entries(index, 'keys'), ...entries(index, 'publishers')]) {
        readListedFile(dir, entry);
    }
    const readProduct = (entry) => {
        if (!PRODUCT_ID.test(entry.id)) {
            throw new CatalogError(`${file}: invalid product id ${entry.id}`);
        }
        return {
            entry,
            catalog: index.catalog,
            onRequest: index.visibility === 'private',
            manifests: entries(entry, 'releases').map((r) => readManifest(dir, entry, r)),
            advisories: entries(entry, 'advisories').map((a) => readAdvisory(dir, entry, a)),
        };
    };
    try {
        return {name: index.catalog, products: entries(index, 'products').map(readProduct)};
    } catch (error) {
        if (index.visibility === 'public' || !(error instanceof CatalogError)) throw error;
        // The message is public, and the record may belong to a connector that must stay hidden.
        throw new CatalogError(`${file}: a product of this private catalog has an invalid record`);
    }
}

function readManifest(dir, product, release) {
    const manifest = readProductRecord(dir, 'ReleaseManifest', release, {
        publisher: product.publisher,
        id: product.id,
        version: release.version,
    });
    const refuse = (problem) => {
        throw new CatalogError(`${release.path}: ${problem}`);
    };
    // The URL may hold credentials, so the message does not repeat it.
    if (!REPOSITORY.test(manifest.source?.repository)) {
        refuse('the source repository is not an https URL without credentials');
    }
    if (!COMMIT.test(manifest.source.commit) || !COMMIT.test(manifest.docs?.commit)) {
        refuse('the source or docs commit is not a full commit id');
    }
    if (!manifest.descriptor?.spec?.compatibility) refuse('the descriptor has no compatibility');
    return manifest;
}

function readAdvisory(dir, product, advisory) {
    return readProductRecord(dir, 'Advisory', advisory, {
        publisher: product.publisher,
        id: product.id,
        number: advisory.number,
        revision: advisory.revision,
    });
}

/** Read a YAML record and check that it is the one its index entry names. */
function readProductRecord(dir, kind, entry, identity) {
    const record = parseRecord(entry.path, kind, parse, () => readListedFile(dir, entry));
    for (const [key, expected] of Object.entries(identity)) {
        if (record[key] !== expected) {
            throw new CatalogError(
                `${entry.path}: ${key} ${record[key]} does not match ${expected} in the index`,
            );
        }
    }
    return record;
}

function parseRecord(file, kind, parser, read) {
    const record = attempt(`${file} cannot be read`, () => parser(read()));
    if (record?.apiVersion !== API_VERSION) {
        throw new CatalogError(`${file}: unknown apiVersion ${record?.apiVersion}`);
    }
    if (record.kind !== kind) throw new CatalogError(`${file}: kind ${record.kind} is not ${kind}`);
    return record;
}

/** Read a file the index lists, after checking its place and its hash. */
function readListedFile(dir, {path: file, sha256}) {
    if (typeof file !== 'string') throw new CatalogError(`${dir}: an index entry has no path`);
    const content = attempt(`${file} cannot be read`, () => {
        const target = realpathSync(path.resolve(dir, file));
        if (!target.startsWith(realpathSync(dir) + path.sep)) {
            throw new CatalogError(`${file} is outside the catalog`);
        }
        return readFileSync(target);
    });
    if (createHash('sha256').update(content).digest('hex') !== sha256) {
        throw new CatalogError(`${file} does not have the sha256 of the index`);
    }
    return content.toString('utf8');
}

function attempt(problem, action) {
    try {
        return action();
    } catch (error) {
        if (error instanceof CatalogError) throw error;
        throw new CatalogError(`${problem}: ${error.message}`, {cause: error});
    }
}

/** @returns {Connector} */
function toConnector(products) {
    if (products.length > 1) {
        throw new ConnectorError('the id is used by more than one catalog or publisher');
    }
    const [{entry, catalog, onRequest, manifests, advisories}] = products;
    checkVersions(manifests, advisories);

    const newestFirst = manifests.toSorted((a, b) => semver.rcompare(a.version, b.version));
    const isYanked = ({version}) =>
        advisories.some((a) => a.action.type === 'yank' && affects(a, version));
    const offered = newestFirst.filter((manifest) => !isYanked(manifest));
    const manifest = offered.find(({version}) => !semver.prerelease(version)) ?? offered[0];
    if (!manifest) throw new ConnectorError('every release is yanked');

    return {
        id: entry.id,
        publisher: entry.publisher,
        catalog,
        onRequest,
        name: entry.name,
        support: entry.support,
        lifecycle: entry.lifecycle,
        replacedBy: entry.replacedBy ?? null,
        tombstone: entry.tombstone === true,
        version: manifest.version,
        repository: publicRepository({onRequest, source: manifest.source}),
        hiddenRepositories: hiddenRepositories(onRequest, manifests),
        manifest,
        compatibility: correctedCompatibility(manifest, advisories),
        releases: newestFirst.map((release) => ({
            version: release.version,
            date: release.source.date,
            tag: release.source.tag ?? null,
            changes: release.changes ?? [],
            yanked: isYanked(release),
            repository: publicRepository({onRequest, source: release.source}),
        })),
    };
}

/** A failure is printed in public logs and pull requests, so it must not quote a repository that is not public. */
function withoutPrivateRepositories(reason, products) {
    const addresses = products.flatMap(({onRequest, manifests}) =>
        manifests
            .filter(({source}) => publicRepository({onRequest, source}) === null)
            .map(({source}) => repositoryAddress(source.repository)),
    );
    return addresses.reduce(
        (text, address) => text.replaceAll(address, 'the source repository'),
        reason,
    );
}

/** A repository that a release publishes is public, also where another release kept it private. */
function hiddenRepositories(onRequest, manifests) {
    const key = (repository) =>
        `${new URL(repository).host}/${repositoryName(repository)}`.toLowerCase();
    const isPublic = ({source}) => publicRepository({onRequest, source}) !== null;
    const published = new Set(manifests.filter(isPublic).map(({source}) => key(source.repository)));
    const hidden = manifests
        .filter((manifest) => !isPublic(manifest))
        .map(({source}) => source.repository);
    return [...new Set(hidden.filter((repository) => !published.has(key(repository))))];
}

function checkVersions(manifests, advisories) {
    const invalid = manifests.find(({version}) => !semver.valid(version));
    if (invalid) throw new ConnectorError(`${invalid.version} is not a semantic version`);
    for (const advisory of advisories) {
        const range = typeof advisory.affects === 'string' && nodeRange(advisory);
        if (!range || !semver.validRange(range)) {
            throw new ConnectorError(
                `advisory ${advisory.number} affects an invalid version range: ${advisory.affects}`,
            );
        }
    }
}

/** The catalog separates the comparators of a range with commas, `semver` with spaces. */
function nodeRange(advisory) {
    return advisory.affects.replaceAll(',', ' ').trim();
}

function affects(advisory, version) {
    return semver.satisfies(version, nodeRange(advisory), {includePrerelease: true});
}

function correctedCompatibility(manifest, advisories) {
    const applicable = advisories
        .filter((advisory) => affects(advisory, manifest.version))
        .toSorted((a, b) => a.number - b.number)
        .map((advisory) => advisory.action);
    const ofType = (type) => applicable.filter((action) => action.type === type);

    const compatibility = structuredClone(
        Object.assign(
            {},
            manifest.descriptor.spec.compatibility,
            ...ofType('compatibility').map((action) => action.compatibility),
        ),
    );
    for (const {target: name, testedWith} of ofType('testedWith')) {
        const target = compatibility.targets?.find((t) => t.name === name);
        if (target) target.testedWith = [...new Set([...(target.testedWith ?? []), ...testedWith])];
    }
    return compatibility;
}

/** A connector is documented only when its descriptor clearly allows it. */
function isDocumented(manifest) {
    const {docs} = manifest.descriptor.spec;
    return Boolean(docs) && [undefined, 'public'].includes(docs.visibility);
}
