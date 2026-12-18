// Local git repositories and a site root for tests of the connector documentation sync.

import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

const IDENTITY = {
    GIT_AUTHOR_NAME: 'Example Author',
    GIT_AUTHOR_EMAIL: 'author@example.com',
    GIT_AUTHOR_DATE: '2026-01-01T00:00:00Z',
    GIT_COMMITTER_NAME: 'Example Author',
    GIT_COMMITTER_EMAIL: 'author@example.com',
    GIT_COMMITTER_DATE: '2026-01-01T00:00:00Z',
};

/** The three pages every connector needs. */
export const REQUIRED_PAGES = {
    'docs/site/overview.md': '# Overview\n',
    'docs/site/deployment.md': '# Deployment\n',
    'docs/site/integration-guide.md': '# Integration guide\n',
};

/** @param {import('node:test').TestContext} t @param {string} prefix */
export function temporaryDirectory(t, prefix) {
    const dir = mkdtempSync(path.join(tmpdir(), prefix));
    t.after(() => rmSync(dir, {recursive: true, force: true}));
    return dir;
}

/**
 * A place for repositories that git finds under https://github.com/, and an environment in which
 * git ignores the configuration of the developer.
 * @param {import('node:test').TestContext} t
 */
export function repositoryHost(t) {
    const dir = temporaryDirectory(t, 'connector-repositories-');
    const config = path.join(dir, 'gitconfig');
    writeFileSync(config, `[url "file://${dir}/"]\n\tinsteadOf = https://github.com/\n`);
    const env = {
        PATH: process.env.PATH,
        HOME: dir,
        GIT_CONFIG_GLOBAL: config,
        GIT_CONFIG_NOSYSTEM: '1',
    };

    /**
     * Commit files to a repository; `{symlink}` is a symbolic link, `{submodule}` a submodule.
     * @param {string} name such as `example/connector`
     * @param {Record<string, string | Buffer | {symlink: string} | {submodule: string}>} files
     * @returns {{repository: string, commit: string}}
     */
    function commit(name, files) {
        const repository = path.join(dir, name);
        const git = (...args) =>
            execFileSync('git', args, {cwd: repository, env: {...env, ...IDENTITY}, encoding: 'utf8'});

        mkdirSync(repository, {recursive: true});
        git('init', '--quiet');
        git('rm', '-r', '-f', '--quiet', '--ignore-unmatch', '.');
        const submodules = Object.entries(files).filter(([, content]) => content.submodule);
        for (const [file, content] of Object.entries(files)) {
            if (content.submodule) continue;
            const target = path.join(repository, file);
            mkdirSync(path.dirname(target), {recursive: true});
            if (content.symlink) symlinkSync(content.symlink, target);
            else writeFileSync(target, content);
        }
        git('add', '--all');
        for (const [file, {submodule}] of submodules) {
            git('update-index', '--add', '--cacheinfo', `160000,${submodule},${file}`);
        }
        git('commit', '--quiet', '--allow-empty', '--message', 'Docs');
        return {repository: `https://github.com/${name}`, commit: git('rev-parse', 'HEAD').trim()};
    }

    return {env, commit};
}
