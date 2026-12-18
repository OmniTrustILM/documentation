// Copy the documentation of the connectors pinned in src/data/versions.mjs into the site.
//
// Usage: node scripts/sync-connector-docs.mjs --catalog <dir> [--catalog <dir>]
//
// The pages come from the docs commit that the catalog release of each pinned version names.
// The script owns only the directories listed in src/data/connectorDocs.json.
// CONNECTOR_DOCS_TOKEN gives access to private repositories of the organization.
// Exit code: 0 on success, 2 when a connector failed, 1 when the run stopped and changed nothing.

import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual, parseArgs} from 'node:util';
import {
    namesHiddenRepository,
    readCatalogs,
    withoutHiddenRepositories,
} from '../src/lib/connectorCatalog.mjs';
import {connectorListPage, currentVersionsPage, listedRows} from '../src/lib/connectorLists.mjs';
import {
    CONNECTOR_PAGES,
    VERSIONS_PAGE,
    checkDocsPath,
    docsFiles,
    pagePath,
    parsePages,
    publishedText,
    renderPages,
    shownText,
} from '../src/lib/connectorPages.mjs';

const ROOT = path.resolve(fileURLToPath(import.meta.url), '../..');
const STATE_FILE = 'src/data/connectorDocs.json';
const LIST_FILE = `docs/${CONNECTOR_PAGES}/index.md`;
const VERSIONS_FILE = `docs/${VERSIONS_PAGE}`;
const TOKEN_VARIABLE = 'CONNECTOR_DOCS_TOKEN';
const TOKEN_SCOPE = 'https://github.com/OmniTrustILM/';
const GIT_TIMEOUT_MS = 120_000;
const MAX_GIT_OUTPUT_BYTES = 64 * 1024 * 1024;
const MAX_LINE_LENGTH = 500;

/**
 * @typedef {object} StateEntry what the site shows of a connector
 * @property {string} id
 * @property {string} publisher
 * @property {string} catalog
 * @property {string} version
 * @property {string} commit docs commit
 */

/**
 * @typedef {object} Result outcome for one connector
 * @property {string} id
 * @property {string} line the line to print
 * @property {boolean} [failed]
 * @property {StateEntry | null} [entry] new state, null when removed, absent when failed and kept
 * @property {import('../src/lib/connectorLists.mjs').PublishedConnector} [published] absent when
 *     removed or failed
 * @property {string | null} [staged] new directory, null to remove it, absent when it stays
 */

/**
 * Bring the connector pages of the site in line with the catalogs.
 * @param {object} options
 * @param {string} options.root
 * @param {string[]} options.catalogs directories
 * @param {Record<string, string>} options.pins the version to show of each connector
 * @param {NodeJS.ProcessEnv} options.env
 * @param {(line: string) => void} options.log
 * @returns {boolean} whether every connector succeeded
 * @throws when the run stopped; the site is then unchanged
 */
export function syncConnectorDocs({root, catalogs, pins, env, log}) {
    const {connectors, hidden, failures, ...secrets} = readCatalogs(catalogs, pins);
    const state = readState(root);
    checkListed(state, [...connectors, ...hidden, ...failures]);

    const pagesDir = path.join(root, 'docs', CONNECTOR_PAGES);
    const staging = mkdtempSync(path.join(pagesDir, '.sync-'));
    try {
        const positions = sidebarPositions(pagesDir, connectors, failures.filter(({id}) => state.has(id)));
        // Another connector shows a successor by its name, so a name must not give away a private repository.
        const names = new Map(
            connectors
                .filter((connector) => !namesHiddenRepository(connector.name, secrets))
                .map(({id, name}) => [id, name]),
        );
        const results = [
            ...connectors.map((connector) =>
                syncConnector({
                    connector,
                    position: positions.get(connector.id),
                    names,
                    previous: state.get(connector.id),
                    target: path.join(pagesDir, connector.id),
                    staged: path.join(staging, connector.id),
                    env,
                }),
            ),
            ...hidden
                .filter(({id}) => state.has(id) || Object.hasOwn(pins, id))
                .map(({id}) => removal(id, pins, state)),
            ...failures.map(({id, reason}) => failure(id, reason)),
        ]
            .map((result) => {
                const own = [...connectors, ...failures].find(({id}) => id === result.id);
                return keptOrWithdrawn(result, state, pagesDir, own ?? secrets);
            })
            .sort(byId);

        const texts = new Map([
            ...listTexts(root, state, hidden, results),
            [STATE_FILE, stateText(state, results)],
        ]);
        checkLists(texts, listedSecrets(secrets, [...connectors, ...failures], results, state));
        applyChanges(
            [...directoryChanges(pagesDir, results), ...textChanges(root, staging, texts)],
            mkdtempSync(path.join(staging, '.previous-')),
        );
        results.forEach(({line}) => log(printable(line, env)));
        return !results.some(({failed}) => failed);
    } finally {
        rmSync(staging, {recursive: true, force: true});
    }
}

/** A path that the lists may name: the own image of each connector they show, as its pages do. */
function listedSecrets(secrets, all, results, state) {
    const listed = results
        .filter(({id, published, failed, entry}) =>
            published || (failed && entry !== null && state.has(id)))
        .map(({id}) => all.find((item) => item.id === id));
    const hiddenPaths = secrets.hiddenPaths.filter((name) =>
        listed.every((item) => item.hiddenPaths.includes(name)));
    return {...secrets, hiddenPaths};
}

/** The lists show values of every connector and rows kept from before: all are checked. */
function checkLists(texts, secrets) {
    for (const [file, text] of texts) {
        if (namesHiddenRepository(publishedText(text), secrets)) {
            throw new Error(`${file}: would name a repository that is not public`);
        }
    }
}

/**
 * Replace or remove files and directories. When one change fails, all of them are undone.
 * @param {Array<{target: string, staged: string | null}>} changes
 * @param {string} backup empty directory on the same file system
 */
export function applyChanges(changes, backup) {
    const undo = [];
    try {
        changes.forEach(({target, staged}, i) => {
            if (existsSync(target)) {
                const previous = path.join(backup, `${i}`);
                renameSync(target, previous);
                undo.push(() => renameSync(previous, target));
            }
            if (staged) {
                renameSync(staged, target);
                undo.push(() => rmSync(target, {recursive: true}));
            }
        });
    } catch (error) {
        undo.reverse().forEach((restore) => restore());
        throw error;
    }
}

/**
 * Options that make git use the token for the organization, and no other credential.
 * @param {NodeJS.ProcessEnv} env
 * @returns {string[]}
 */
export function gitConfig(env) {
    const noHelper = ['-c', 'credential.helper='];
    if (!env[TOKEN_VARIABLE]) return noHelper;
    // The shell that git starts reads the token, so that no argument holds it.
    const answer = `printf 'username=x-access-token\\npassword=%s\\n' "$${TOKEN_VARIABLE}"`;
    const helper = `!f() { if [ "$1" = get ]; then ${answer}; fi; }; f`;
    return [...noHelper, '-c', `credential.${TOKEN_SCOPE}.helper=${helper}`];
}

/**
 * The environment without the git variables of the caller, such as GIT_DIR, and without prompts.
 * @param {NodeJS.ProcessEnv} env
 * @returns {NodeJS.ProcessEnv}
 */
export function gitEnvironment(env) {
    const kept = Object.entries(env).filter(
        ([name]) => !name.startsWith('GIT_') || /^GIT_CONFIG_(GLOBAL|SYSTEM|NOSYSTEM)$/.test(name),
    );
    return {...Object.fromEntries(kept), GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: ''};
}

/**
 * Run the command line.
 * @param {object} options
 * @param {string[]} options.argv
 * @param {string} options.root
 * @param {Record<string, string>} options.pins the version to show of each connector
 * @param {NodeJS.ProcessEnv} options.env
 * @param {(line: string) => void} options.log
 * @param {(line: string) => void} options.error
 * @returns {0 | 1 | 2} the exit code
 */
export function main({argv, root, pins, env, log, error}) {
    try {
        const {values} = parseArgs({args: argv, options: {catalog: {type: 'string', multiple: true}}});
        if (!values.catalog) throw new Error('name at least one catalog with --catalog <dir>');
        return syncConnectorDocs({root, catalogs: values.catalog, pins, env, log}) ? 0 : 2;
    } catch (cause) {
        error(`connector docs sync stopped: ${printable(cause.message, env)}`);
        return 1;
    }
}

/** @returns {Map<string, StateEntry>} by connector id */
function readState(root) {
    const entries = JSON.parse(readFileSync(path.join(root, STATE_FILE), 'utf8'));
    if (!Array.isArray(entries) || entries.some((entry) => typeof entry?.id !== 'string')) {
        throw new Error(`${STATE_FILE} is not a list of connectors`);
    }
    return new Map(entries.map((entry) => [entry.id, entry]));
}

/** Catalogs never drop a product, so a missing one means that a catalog is missing or wrong. */
function checkListed(state, listed) {
    const ids = new Set(listed.map(({id}) => id));
    const missing = [...state.keys()].filter((id) => !ids.has(id));
    if (missing.length > 0) {
        throw new Error(`${missing.join(', ')} of ${STATE_FILE} is in no catalog`);
    }
}

/** Rank by name. A connector without a record takes part with the label of its existing pages. */
function sidebarPositions(pagesDir, connectors, withoutRecord) {
    const existing = withoutRecord
        .map(({id}) => ({id, file: path.join(pagesDir, id, '_category_.json')}))
        .filter(({file}) => existsSync(file))
        .map(({id, file}) => ({id, name: JSON.parse(readFileSync(file, 'utf8')).label}));
    const ranked = [...connectors, ...existing].sort(
        (a, b) => a.name.localeCompare(b.name, 'en') || byId(a, b),
    );
    return new Map(ranked.map(({id}, i) => [id, i + 1]));
}

/** Any problem here belongs to the one connector, so that the others are still updated. */
function syncConnector({connector, position, names, previous, target, staged, env}) {
    try {
        if (!previous && existsSync(target)) {
            throw new Error('its directory exists and was not written by this script');
        }
        const files = renderPages(connector, parsePages(readDocs(connector, env)), position, names);
        const entry = {
            id: connector.id,
            publisher: connector.publisher,
            catalog: connector.catalog,
            version: connector.version,
            commit: connector.manifest.docs.commit,
        };
        const published = {connector, overview: pagePath('overview', files)};
        if (namesHiddenRepository(publishedText(listedRows(published).join('\n')), connector)) {
            throw new Error('its rows in the lists would name a repository that is not public');
        }
        if (isDeepStrictEqual(entry, previous) && isDeepStrictEqual(files, readDirectory(target))) {
            return {id: entry.id, line: `unchanged ${entry.id} ${entry.version}`, entry, published};
        }
        writeDirectory(staged, files);
        const line = previous
            ? `updated ${entry.id} ${previous.version} -> ${entry.version}`
            : `added ${entry.id} ${entry.version}`;
        return {id: entry.id, line, entry, published, staged};
    } catch (error) {
        return failure(connector.id, failureReason(error, connector, env));
    }
}

/**
 * A pinned connector that is not shown fails, so that its pin is removed too. Only pages that
 * the sync recorded are removed.
 * @param {string} id
 * @param {Record<string, string>} pins
 * @param {Map<string, StateEntry>} state
 * @returns {Result}
 */
function removal(id, pins, state) {
    if (!Object.hasOwn(pins, id)) return {id, line: `removed ${id}`, entry: null, staged: null};
    if (!state.has(id)) return failure(id, 'its documentation is not public; unpin it');
    const line = `failed ${id}: its documentation is not public, its pages are removed; unpin it`;
    return {id, line, failed: true, entry: null, staged: null};
}

/**
 * A failed connector keeps its pages, unless they name a repository that is no longer public.
 * @returns {Result}
 */
function keptOrWithdrawn(result, state, pagesDir, secrets) {
    if (!result.failed || !state.has(result.id) || result.entry === null) return result;
    const named = [...readDirectory(path.join(pagesDir, result.id))].some(([file, content]) =>
        namesHiddenRepository(shownText(result.id, file, content), secrets),
    );
    if (!named) return result;
    const line = `${result.line}; its pages are removed, they name a repository that is not public`;
    return {...result, line, entry: null, staged: null};
}

/** @returns {Result} */
function failure(id, reason) {
    return {id, line: `failed ${id}: ${reason}`, failed: true};
}

/** The output is public, so it must not name a repository that the site does not show. */
function failureReason(error, {repository, hiddenRepositories}, env) {
    const {message} = error;
    const reason =
        repository === null ? message.replace(/https?:\/\/[^\s'"]+/gi, '<url>') : message;
    return printable(withoutHiddenRepositories(reason, hiddenRepositories), env);
}

/** One line without the token or a workflow command: GitHub Actions reads `##[` and `::name::`. */
function printable(message, env) {
    const token = env[TOKEN_VARIABLE];
    const text = token ? message.replaceAll(token, '<token>') : message;
    const line = text.trim().replace(/\p{Cc}+/gu, ' ');
    return line.replaceAll('##[', '## [').replaceAll(/:(?=:)/g, ': ').slice(0, MAX_LINE_LENGTH);
}

/**
 * Read the files below the docs path from the docs commit, without a checkout.
 * @returns {Map<string, Buffer>} by path relative to the docs path
 */
function readDocs({id, manifest}, env) {
    const {path: docsPath, commit} = manifest.docs;
    checkDocsPath(docsPath);
    const cwd = mkdtempSync(path.join(tmpdir(), 'connector-docs-'));
    const git = (...args) => runGit(args, cwd, env);
    try {
        git('init', '--quiet', '--bare', '--template=');
        git(
            ...['fetch', '--quiet', '--depth=1', '--no-tags', '--no-write-fetch-head'],
            ...['--no-auto-maintenance', '--', manifest.source.repository, commit],
        );
        const tree = git('ls-tree', '-r', '-z', '-l', '--full-tree', commit, '--', docsPath);
        const files = docsFiles(parseTree(tree.toString('utf8')), docsPath, id);
        return new Map(files.map((file) => [file.path, git('cat-file', 'blob', file.object)]));
    } finally {
        rmSync(cwd, {recursive: true, force: true});
    }
}

function runGit(args, cwd, env) {
    try {
        return execFileSync('git', [...gitConfig(env), ...args], {
            cwd,
            env: gitEnvironment(env),
            stdio: ['ignore', 'pipe', 'pipe'],
            timeout: GIT_TIMEOUT_MS,
            maxBuffer: MAX_GIT_OUTPUT_BYTES,
        });
    } catch (error) {
        const detail = [error.code, error.stderr?.toString('utf8')].filter(Boolean).join(': ');
        throw new Error(`git ${args[0]} failed: ${detail}`, {cause: error});
    }
}

/** Each entry is `<mode> <type> <object> <size>\t<path>`; a submodule has the size `-`. */
function parseTree(text) {
    return text
        .split('\0')
        .filter(Boolean)
        .map((line) => {
            const tab = line.indexOf('\t');
            const [mode, , object, size] = line.slice(0, tab).split(/ +/);
            return {path: line.slice(tab + 1), mode, object, size: Number(size)};
        });
}

/** @returns {Map<string, Buffer>} empty when the directory does not exist */
function readDirectory(dir) {
    if (!existsSync(dir)) return new Map();
    const files = readdirSync(dir, {recursive: true, withFileTypes: true})
        .filter((item) => !item.isDirectory())
        .map((item) => path.join(item.parentPath, item.name));
    return new Map(files.map((file) => [path.relative(dir, file), readFileSync(file)]));
}

function writeDirectory(dir, files) {
    for (const [file, content] of files) {
        const target = path.join(dir, file);
        mkdirSync(path.dirname(target), {recursive: true});
        writeFileSync(target, content);
    }
}

/** The two authored pages that show all connectors. @returns {Array<[string, string]>} by file */
function listTexts(root, state, hidden, results) {
    const read = (file) => readFileSync(path.join(root, file), 'utf8');
    const published = results.flatMap((result) => result.published ?? []);
    const keptIds = results
        .filter(({id, failed, entry}) => failed && entry !== null && state.has(id))
        .map(({id}) => id);
    const withdrawnIds = results
        .filter(({failed, entry}) => failed && entry === null)
        .map(({id}) => id);
    const hiddenIds = [...hidden.map(({id}) => id), ...withdrawnIds];
    return [
        [LIST_FILE, connectorListPage(read(LIST_FILE), {published, keptIds})],
        [VERSIONS_FILE, currentVersionsPage(read(VERSIONS_FILE), {published, hiddenIds})],
    ];
}

function stateText(state, results) {
    const next = new Map(state);
    for (const {id, entry} of results) {
        if (entry) next.set(id, entry);
        if (entry === null) next.delete(id);
    }
    return `${JSON.stringify([...next.values()].sort(byId), null, 2)}\n`;
}

function directoryChanges(pagesDir, results) {
    return results
        .filter(({staged}) => staged !== undefined)
        .map(({id, staged}) => ({target: path.join(pagesDir, id), staged}));
}

/** Stage the texts that differ from the files of the site. */
function textChanges(root, staging, texts) {
    const dir = mkdtempSync(path.join(staging, '.texts-'));
    return [...texts]
        .map(([file, text], i) => ({target: path.join(root, file), staged: path.join(dir, `${i}`), text}))
        .filter(({target, text}) => readFileSync(target, 'utf8') !== text)
        .map(({target, staged, text}) => {
            writeFileSync(staged, text);
            return {target, staged};
        });
}

function byId(a, b) {
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const {connectorVersions} = await import('../src/data/versions.mjs');
    process.exitCode = main({
        argv: process.argv.slice(2),
        root: ROOT,
        pins: connectorVersions,
        env: process.env,
        log: console.log,
        error: console.error,
    });
}
