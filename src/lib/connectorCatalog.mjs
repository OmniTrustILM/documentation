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
 * @property {string[]} hiddenRepositories source repository URLs of every catalog that the site
 *     must not show or name, on any page
 * @property {string[]} [hiddenPaths] owner and name of those that no public repository or image
 *     shows, which the site must not name even without a host
 * @property {any} manifest manifest of the shown release, as published
 * @property {any} compatibility compatibility of the shown release with the advisories applied
 * @property {Release[]} releases every release, newest first
 */

/**
 * Read catalogs from local directories.
 * @param {string[]} dirs
 * @param {Record<string, string> | null} [pins] the release to show of each connector; the others
 *     are hidden. Without pins, the newest release of each connector is shown.
 * @returns {{
 *     connectors: Connector[],
 *     hidden: Array<{id: string}>,
 *     failures: Array<{id: string, reason: string, hiddenRepositories: string[],
 *         hiddenPaths: string[]}>,
 *     hiddenRepositories: string[],
 *     hiddenPaths: string[],
 * }} each list sorted by id; the hidden repositories of all connectors as each connector has them
 * @throws {CatalogError}
 */
export function readCatalogs(dirs, pins = null) {
    const catalogs = dirs.map(readCatalog);
    const names = catalogs.map((catalog) => catalog.name);
    const repeated = names.find((name, i) => names.indexOf(name) !== i);
    if (repeated !== undefined) throw new CatalogError(`catalog ${repeated} is given twice`);

    const products = Map.groupBy(catalogs.flatMap((c) => c.products), (p) => p.entry.id);
    const hiddenSources = hiddenRepositories(catalogs.flatMap((c) => c.products));
    const result = {
        connectors: [],
        hidden: [],
        failures: [],
        hiddenRepositories: hiddenSources,
        hiddenPaths: [],
    };
    const unknown = Object.keys(pins ?? {}).filter((id) => !products.has(id));
    if (unknown.length > 0) {
        throw new CatalogError(`${unknown.join(', ')} is pinned but in no catalog`);
    }
    for (const id of [...products.keys()].sort((a, b) => (a < b ? -1 : 1))) {
        if (pins && !Object.hasOwn(pins, id)) {
            result.hidden.push({id});
            continue;
        }
        // Checked before anything can fail, so that a failure never names such a connector.
        const manifests = products.get(id).flatMap((product) => product.manifests);
        if (manifests.length > 0 && !manifests.some(isDocumented)) {
            result.hidden.push({id});
            continue;
        }
        try {
            const shown = toConnector(products.get(id), pins?.[id]);
            const connector = {...shown, hiddenRepositories: hiddenSources};
            if (shown && isDocumented(connector.manifest)) result.connectors.push(connector);
            else result.hidden.push({id});
        } catch (error) {
            if (!(error instanceof ConnectorError)) throw error;
            const reason = withoutHiddenRepositories(error.message, hiddenSources);
            // Its kept pages show the image of one of its releases.
            const images = products.get(id).flatMap(({manifests}) =>
                manifests.map((manifest) => shownImage({manifest})),
            );
            result.failures.push({id, reason, hiddenRepositories: hiddenSources, images});
        }
    }
    // The pages of other connectors must not name a hidden one either.
    for (const connector of result.connectors) {
        if (result.hidden.some(({id}) => id === connector.replacedBy)) connector.replacedBy = null;
    }
    const allProducts = catalogs.flatMap((c) => c.products);
    // The public catalog shows its images anyway; an image of the private one is shown only on
    // the pages of its connector, which may not be imported.
    const publicImages = result.connectors.filter(({onRequest}) => !onRequest).map(shownImage);
    result.hiddenPaths = hiddenPaths(allProducts, hiddenSources, publicImages);
    for (const connector of result.connectors) {
        const own = shownImage(connector);
        connector.hiddenPaths = result.hiddenPaths.filter((name) => !samePath(name, own));
    }
    for (const failure of result.failures) {
        const {images} = failure;
        delete failure.images;
        failure.hiddenPaths = result.hiddenPaths.filter((n) => !images.some((p) => samePath(n, p)));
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
 * Where a text names a repository by its host, port, owner and name, in any case. A repository
 * on the default port is also named with the default port of HTTPS or SSH, `:443` or `:22`, or as
 * an SSH address (`host:owner/name`).
 * @param {string} repository URL
 * @returns {RegExp}
 */
export function repositoryAddress(repository) {
    const {hostname, port} = repositoryHost(repository);
    const name = readableName(repository);
    const address = port ? `:${port}/` : '(?::443|:22)?[/:]';
    const aliases = hostname === 'github.com' && !port ? GITHUB_CONTENT : [];
    // The host starts there or after a dot: `mygit.com` is another host, `www.git.com` is not.
    // It may end in the dot of a fully qualified name, `git.com.`.
    const named = (host) => `${RegExp.escape(host)}\\.?`;
    const hosts = [
        `${named(hostname)}${address}`,
        ...aliases.map(([host, path]) => `${named(host)}(?::443)?${RegExp.escape(path)}/`),
    ];
    return new RegExp(String.raw`(?<![\w-])(?:${hosts.join('|')})${namePattern(name)}`, 'gi');
}

/** Where GitHub also serves the content of a repository: a host, and a path before its owner. */
const GITHUB_CONTENT = [
    ['raw.githubusercontent.com', ''],
    ['codeload.github.com', ''],
    ['api.github.com', '/repos'],
];

/**
 * Whether a text names a repository of a connector that must not be shown.
 * @param {string} text
 * @param {{hiddenRepositories: string[]}} connector
 * @returns {boolean}
 */
export function namesHiddenRepository(text, {hiddenRepositories, hiddenPaths = []}) {
    if (hiddenRepositories.length === 0) return false;
    const checked = [text, ...resolvedUrls(text)].join('\n');
    return (
        hiddenRepositories.some((repository) => repositoryAddress(repository).test(checked)) ||
        hiddenPaths.some((name) => repositoryPath(name).test(checked))
    );
}

/** Where a text names a repository by owner and name alone, as in `gh repo clone owner/name`. */
function repositoryPath(name) {
    return new RegExp(String.raw`(?<![\w.:/@-])${namePattern(name)}`, 'i');
}

/** A URL in a text, also one without a scheme such as `//host/path`. */
const URL_IN_TEXT = /(?:[a-z][\w+.-]*:)?\/\/[^\s"'<>`]+/gi;

/** The URLs in a text as a browser resolves them. */
function resolvedUrls(text) {
    const urls = text.match(URL_IN_TEXT) ?? [];
    return urls.map((url) => resolvedUrl(url.startsWith('//') ? `https:${url}` : url));
}

/**
 * Host and path of a URL as a browser resolves them, with `..` and percent escapes undone.
 * @param {string} value
 * @returns {string} empty for a value that is not a URL
 */
export function resolvedUrl(value) {
    if (!URL.canParse(value)) return '';
    const {host, pathname} = new URL(value);
    return percentDecoded(`${host}${pathname}`);
}

/** Host name and port of a repository, without the dot of a fully qualified name. */
function repositoryHost(repository) {
    const {hostname, port} = new URL(repository);
    return {hostname: hostname.replace(/\.$/, ''), port};
}

/** The name ends there, or at `.git`: `owner/name-ng` is another repository, `owner/name.` is not. */
function namePattern(name) {
    return String.raw`${RegExp.escape(name)}(?:\.git)?(?![\w-]|\.[\w-])`;
}

/** Owner and name of a repository as a reader sees them, without percent escapes. */
function readableName(repository) {
    return percentDecoded(repositoryName(repository));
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
                `${entry.path}: ${key} does not match ${expected} in the index`,
            );
        }
    }
    return record;
}

/** The messages name no value of the record: it may name a repository that is not public. */
function parseRecord(file, kind, parser, read) {
    const content = attempt(`${file} cannot be read`, read);
    let record;
    try {
        record = parser(content);
    } catch (error) {
        const [position] = error.linePos ?? [];
        const where = position ? ` at line ${position.line}, column ${position.col}` : '';
        // Without the parser's error as its cause: that one quotes the line.
        throw new CatalogError(`${file} cannot be parsed${where}`);
    }
    if (record?.apiVersion !== API_VERSION) {
        throw new CatalogError(`${file}: apiVersion is not ${API_VERSION}`);
    }
    if (record.kind !== kind) throw new CatalogError(`${file}: kind is not ${kind}`);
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

/** @returns {Connector | null} */
function toConnector(products, pinned) {
    if (products.length > 1) {
        throw new ConnectorError('the id is used by more than one catalog or publisher');
    }
    const [{entry, catalog, onRequest, manifests, advisories}] = products;
    checkVersions(manifests, advisories);

    const newestFirst = manifests.toSorted((a, b) => semver.rcompare(a.version, b.version));
    const isYanked = ({version}) =>
        advisories.some((a) => a.action.type === 'yank' && affects(a, version));
    const released = newestFirst.filter(({version}) => !semver.prerelease(version));
    // Not shown: a connector that has no release yet, or whose newest release withdraws its docs.
    if (released.length === 0) {
        if (pinned === undefined) return null;
        throw new ConnectorError(`the pinned version ${pinned} is not a released version`);
    }
    if (!isDocumented(released[0])) return null;
    const manifest = pinned === undefined
        ? released.find((release) => !isYanked(release))
        : pinnedRelease(released, pinned, isYanked);
    if (!manifest) throw new ConnectorError('no released version is offered');

    const shownReleases = released.filter(({version}) => semver.lte(version, manifest.version));
    return {
        id: entry.id,
        publisher: entry.publisher,
        catalog,
        onRequest,
        name: entry.name,
        support: entry.support,
        ...shownLifecycle(entry, manifest, newestFirst[0], advisories),
        tombstone: entry.tombstone === true,
        version: manifest.version,
        repository: publicRepository({onRequest, source: manifest.source}),
        manifest,
        compatibility: correctedCompatibility(manifest, advisories),
        releases: shownReleases.map((release) => ({
            version: release.version,
            date: release.source.date,
            tag: release.source.tag ?? null,
            changes: release.changes ?? [],
            yanked: isYanked(release),
            repository: publicRepository({onRequest, source: release.source}),
        })),
    };
}

/**
 * Owner and name of each hidden repository, unless a public repository or one of these image paths
 * shows that path anyway: then naming it gives nothing away.
 */
function hiddenPaths(products, hidden, images) {
    const repositories = products.flatMap(({onRequest, manifests}) =>
        manifests.map(({source}) => publicRepository({onRequest, source})),
    );
    const shown = [...repositories.filter(Boolean).map(readableName), ...images];
    const names = [...new Set(hidden.map(readableName))];
    return names.filter((name) => !shown.some((path) => samePath(name, path)));
}

/** The path of the image the site shows for a connector, or null. */
function shownImage({manifest}) {
    const ref = manifest.artifacts?.image?.ref;
    return ref ? imagePath(ref) : null;
}

function samePath(name, path) {
    return path?.toLowerCase() === name.toLowerCase();
}

/** The path of an image without its registry, which a reference names first when it has one. */
function imagePath(ref) {
    const [first, ...rest] = ref.split('/');
    return rest.length > 0 && /[.:]|^localhost$/.test(first) ? rest.join('/') : ref;
}

/**
 * A repository that a release publishes is public, also where another release kept it private.
 * @param {Array<{onRequest: boolean, manifests: any[]}>} products
 * @returns {string[]}
 */
function hiddenRepositories(products) {
    const key = (repository) => {
        const {hostname, port} = repositoryHost(repository);
        return `${hostname}:${port}/${readableName(repository)}`.toLowerCase();
    };
    const sources = products.flatMap(({onRequest, manifests}) =>
        manifests.map(({source}) => ({
            repository: source.repository,
            isPublic: publicRepository({onRequest, source}) !== null,
        })),
    );
    const published = new Set(sources.filter((s) => s.isPublic).map((s) => key(s.repository)));
    const hidden = sources.filter((s) => !s.isPublic).map((s) => s.repository);
    return [...new Set(hidden.filter((repository) => !published.has(key(repository))))];
}

/**
 * A message for public logs and pull requests: without the owner and name of a hidden repository,
 * or, when it still names one in an encoded form, only a note that it does.
 * @param {string} message
 * @param {string[]} repositories hidden repository URLs
 * @returns {string}
 */
export function withoutHiddenRepositories(message, repositories) {
    const names = repositories.map(readableName);
    const redacted = names.reduce(
        (text, name) => text.replace(new RegExp(namePattern(name), 'gi'), '<repository>'),
        message,
    );
    const remaining = lettersAndDigits([redacted, ...resolvedUrls(redacted)].join('\n'));
    const encoded = names.some((name) => remaining.includes(lettersAndDigits(name)));
    return encoded ? 'the reason names a repository that is not public' : redacted;
}

/** The letters and digits of a text, with percent escapes and character references decoded. */
function lettersAndDigits(text) {
    return percentDecoded(text)
        .replaceAll(/&#x([0-9a-f]+);?/gi, (reference, code) => codePoint(Number.parseInt(code, 16)))
        .replaceAll(/&#(\d+);?/g, (reference, code) => codePoint(Number.parseInt(code, 10)))
        .replaceAll(/&[a-z]+;/gi, '')
        .toLowerCase()
        .replaceAll(/[^a-z0-9]/g, '');
}

function codePoint(code) {
    return String.fromCodePoint(Math.min(code, 0x10ffff));
}

/**
 * Each ASCII percent escape decoded, which no malformed escape elsewhere can stop as
 * `decodeURIComponent` would.
 * @param {string} value
 * @returns {string}
 */
export function percentDecoded(value) {
    return value.replaceAll(/%([0-7][0-9a-f])/gi, (_, code) =>
        String.fromCodePoint(Number.parseInt(code, 16)),
    );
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

function pinnedRelease(released, pinned, isYanked) {
    const manifest = released.find(({version}) => version === pinned);
    if (!manifest) {
        throw new ConnectorError(`the pinned version ${pinned} is not a released version`);
    }
    if (isYanked(manifest)) throw new ConnectorError(`the pinned version ${pinned} is yanked`);
    return manifest;
}

/**
 * The index gives the lifecycle of the newest release. An older release that is shown has its own,
 * from its descriptor and the lifecycle advisories that affect it, unless the product is retired.
 */

function shownLifecycle(entry, manifest, newest, advisories) {
    if (manifest === newest || entry.lifecycle === 'retired') {
        return {lifecycle: entry.lifecycle, replacedBy: entry.replacedBy ?? null};
    }
    const [advisory] = advisories
        .filter(({action}) => action.type === 'lifecycle')
        .filter((a) => affects(a, manifest.version))
        .toSorted((a, b) => b.number - a.number);
    const source = advisory?.action ?? manifest.descriptor.metadata;
    if (typeof source?.lifecycle !== 'string') {
        const record = advisory ? `advisory ${advisory.number}` : 'the descriptor';
        throw new ConnectorError(`release ${manifest.version}: ${record} has no lifecycle`);
    }
    return {lifecycle: source.lifecycle, replacedBy: source.replacedBy ?? null};
}

/** The catalog separates the comparators of a range with commas, `semver` with spaces. */
function nodeRange(advisory) {
    return advisory.affects.replaceAll(',', ' ').trim();
}

/** Whether an advisory affects a version. */
export function affects(advisory, version) {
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
    const isPolicy = typeof docs === 'object' && docs !== null && !Array.isArray(docs);
    return isPolicy && [undefined, 'public'].includes(docs.visibility);
}
