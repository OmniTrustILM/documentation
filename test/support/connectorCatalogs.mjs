// Editable copies of the fixture connector catalogs.

import {createHash} from 'node:crypto';
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parse, stringify} from 'yaml';

const FIXTURES = fileURLToPath(new URL('../fixtures/connector-catalog/', import.meta.url));

/**
 * The committed fixture catalog; do not write to it.
 * @param {'public' | 'private'} name
 */
export function fixtureCatalog(name) {
    return path.join(FIXTURES, name);
}

/**
 * Copy a fixture catalog to a temporary directory that is removed after the test.
 * @param {import('node:test').TestContext} t
 * @param {'public' | 'private'} name
 * @returns {string} the directory of the copy
 */
export function copyCatalog(t, name) {
    const dir = mkdtempSync(path.join(tmpdir(), `connector-catalog-${name}-`));
    t.after(() => rmSync(dir, {recursive: true, force: true}));
    cpSync(fixtureCatalog(name), dir, {recursive: true});
    return dir;
}

/**
 * Change index.json. The sha256 values are not recomputed.
 * @param {string} dir
 * @param {(index: any) => void} edit changes the index in place
 */
export function editIndex(dir, edit) {
    const file = path.join(dir, 'index.json');
    const index = JSON.parse(readFileSync(file, 'utf8'));
    edit(index);
    writeFileSync(file, `${JSON.stringify(index, null, 2)}\n`);
}

/**
 * Recompute the sha256 of every file the index lists.
 * @param {string} dir
 */
export function refreshHashes(dir) {
    editIndex(dir, (index) => {
        const products = index.products.flatMap((p) => [...p.releases, ...(p.advisories ?? [])]);
        for (const entry of [...index.keys, ...index.publishers, ...products]) {
            const content = readFileSync(path.join(dir, entry.path));
            entry.sha256 = createHash('sha256').update(content).digest('hex');
        }
    });
}

/**
 * Change a YAML record and recompute the hashes.
 * @param {string} dir
 * @param {string} file path of the record in the catalog
 * @param {(record: any) => void} edit changes the record in place
 */
export function editRecord(dir, file, edit) {
    const target = path.join(dir, file);
    const record = parse(readFileSync(target, 'utf8'));
    edit(record);
    writeFileSync(target, stringify(record));
    refreshHashes(dir);
}

/** @param {string} id @param {string} version */
export function releasePath(id, version) {
    return `products/example/${id}/releases/${version}.yaml`;
}

/** @param {string} id @param {number} number */
export function advisoryPath(id, number) {
    return `products/example/${id}/advisories/${number}.yaml`;
}

/**
 * Point one release to another source repository and commit.
 * @param {string} dir
 * @param {string} id
 * @param {string} version
 * @param {{repository: string, commit: string}} source
 */
export function setSource(dir, id, version, {repository, commit}) {
    editRecord(dir, releasePath(id, version), (manifest) => {
        Object.assign(manifest.source, {repository, commit});
        manifest.docs.commit = commit;
    });
}
