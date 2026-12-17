import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parse} from 'yaml';
import {PageError, checkDocsPath, docsFiles, parsePages, renderPages} from './connectorPages.mjs';

const CONNECTOR = {
    id: 'example-authority-connector',
    name: 'Example Authority Connector',
    support: 'official',
    lifecycle: 'active',
    replacedBy: null,
    tombstone: false,
    onRequest: false,
    version: '1.0.0',
    repository: 'https://github.com/example/example-authority-connector',
    hiddenRepositories: [],
    manifest: {
        source: {repository: 'https://github.com/example/example-authority-connector'},
        docs: {path: 'docs/site'},
        descriptor: {spec: {deployment: {kubernetes: {parameters: [{name: 'LOG_LEVEL'}]}}}},
    },
    compatibility: {platform: '^2.20.0'},
    releases: [],
};
const HIDDEN = {
    ...CONNECTOR,
    repository: null,
    hiddenRepositories: [CONNECTOR.manifest.source.repository],
};
const NAMES = new Map([['example-new-connector', 'Example New Connector']]);
const REQUIRED = ['overview.md', 'deployment.md', 'integration-guide.md'];

/** The required pages, with more files or other content. */
function pageSet(files = {}) {
    const required = Object.fromEntries(REQUIRED.map((file) => [file, `# ${file}\n`]));
    const all = Object.entries({...required, ...files});
    return new Map(all.map(([file, content]) => [file, Buffer.from(content)]));
}

function render(files, connector = CONNECTOR) {
    const rendered = renderPages(connector, parsePages(pageSet(files)), 3, NAMES);
    return new Map([...rendered].map(([file, content]) => [file, content.toString('utf8')]));
}

function entry(path, properties = {}) {
    return {path: `docs/site/${path}`, mode: '100644', size: 10, object: 'a'.repeat(40), ...properties};
}

function assertRefused(action, ...parts) {
    assert.throws(action, (error) => {
        assert.ok(error instanceof PageError, `${error.stack}`);
        for (const part of parts) assert.ok(error.message.includes(part), error.message);
        return true;
    });
}

const refusesPage = (content, ...parts) =>
    assertRefused(() => parsePages(pageSet({'overview.md': content})), 'overview.md: ', ...parts);

const acceptsPage = (content, files) =>
    assert.doesNotThrow(() => parsePages(pageSet({'overview.md': content, ...files})));

test('the docs path is a relative path below the repository root', () => {
    for (const path of ['docs/site', 'docs', '.docs/site pages']) checkDocsPath(path);
    for (const path of [undefined, '', '.', '/docs', '../docs', 'docs/../x', 'docs//x', 'docs/', './docs', 'docs\\x']) {
        assertRefused(() => checkDocsPath(path), `${path}`, 'docs path');
    }
});

test('gives the files relative to the docs path', () => {
    const entries = [...REQUIRED, 'img/a.svg', 'img/b.png', 'img/c.jpg'].map((file) => entry(file));
    assert.deepEqual(
        docsFiles(entries, 'docs/site', CONNECTOR.id).map((file) => file.path),
        [...REQUIRED, 'img/a.svg', 'img/b.png', 'img/c.jpg'],
    );
});

test('refuses files that must not be imported', () => {
    const refuses = (file, ...parts) =>
        assertRefused(() => docsFiles([...REQUIRED.map((f) => entry(f)), file], 'docs/site', CONNECTOR.id), ...parts);

    refuses(entry('link.md', {mode: '120000'}), 'link.md: ', 'symbolic link');
    refuses(entry('module', {mode: '160000', size: NaN}), 'module: ', 'submodule');
    refuses(entry('../secret.md'), '../secret.md: ', 'leaves the docs path');
    refuses(entry('a/../../secret.md'), 'a/../../secret.md: ', 'leaves the docs path');
    refuses(entry('/etc/secret.md'), '/etc/secret.md: ', 'leaves the docs path');
    refuses(entry('..\\secret.md'), 'secret.md: ', 'leaves the docs path');
    refuses(entry('line\nbreak.md'), 'leaves the docs path');
    for (const file of ['page.mdx', 'script.js', '_category_.json', 'photo.jpeg', 'IMAGE.PNG', 'md']) {
        refuses(entry(file), `${file}: `, 'file type');
    }
    for (const file of ['@site/a.png', '!a.png', 'a!b.png', '_draft.md', 'a/_b/c.md', '.a.md', 'a#b.md']) {
        refuses(entry(file), `${file}: `, 'a name must start');
    }
    for (const file of ['CLAUDE.md', 'a/agents.md', 'Claude.local.md', 'GEMINI.md', 'copilot-instructions.md']) {
        refuses(entry(file), `${file}: `, 'agent instruction file');
    }
    refuses(entry('big.png', {size: 1024 * 1024 + 1}), 'big.png: ', '1 MB');
});

test('refuses two pages with the same address on the site', () => {
    const files = (...extra) => docsFiles([...REQUIRED, ...extra].map((file) => entry(file)), 'docs/site', CONNECTOR.id);
    assertRefused(() => files('overview/index.md'), 'overview/index.md: ', 'same address', 'overview.md');
    assertRefused(() => files('guide.md', 'guide/README.md'), 'guide/README.md: ', 'guide.md');
    assertRefused(() => files('a/b.md', 'a/b/B.md'), 'a/b/B.md: ', 'a/b.md');
    assertRefused(() => files('index.md', 'readme.md'), 'readme.md: ', 'index.md');
    assertRefused(() => files('example-authority-connector.md', 'index.md'), 'index.md: ', 'same address');
    assert.doesNotThrow(() => files('01-guide.md', 'guide.md', '02-a/b.md', 'a/b.md'));
    assert.doesNotThrow(() => files('a/index.md', 'a/b/a.md', 'b/c.md', 'index.md'));
});

test('accepts an image of 1 MB and a larger page', () => {
    const size = 1024 * 1024;
    const entries = [...REQUIRED.map((f) => entry(f, {size: size + 1})), entry('a.png', {size})];
    assert.equal(docsFiles(entries, 'docs/site', CONNECTOR.id).length, 4);
});

test('refuses a docs path that is missing or not a directory', () => {
    assertRefused(() => docsFiles([], 'docs/site', CONNECTOR.id), 'docs/site', 'does not exist');
    const link = {path: 'docs/site', mode: '120000', size: 4};
    assertRefused(() => docsFiles([link], 'docs/site', CONNECTOR.id), 'docs/site', 'not a directory');
});

test('needs the three required pages, each as a file or as a folder', () => {
    const folders = ['overview/index.md', 'deployment/index.md', 'integration-guide/index.md'];
    assert.equal(docsFiles(folders.map((f) => entry(f)), 'docs/site', CONNECTOR.id).length, 3);
    for (const missing of REQUIRED) {
        const entries = REQUIRED.filter((file) => file !== missing).map((file) => entry(file));
        assertRefused(() => docsFiles(entries, 'docs/site', CONNECTOR.id), `${missing}: `, 'missing');
    }
});

test('refuses front matter that is not allowed', () => {
    refusesPage('---\nslug: /\n---\n', 'slug', 'not allowed');
    refusesPage('---\nsidebar_position: first\n---\n', 'sidebar_position', 'number');
    refusesPage('---\nsidebar_position: .nan\n---\n', 'sidebar_position', 'number');
    refusesPage('---\nsidebar_position: .inf\n---\n', 'sidebar_position', 'number');
    refusesPage('---\ntitle: 2024\n---\n', 'title', 'string');
    refusesPage('---\n- title\n---\n', 'mapping');
    refusesPage('---\ntext\n---\n', 'mapping');
    refusesPage('---\ntitle: [\n---\n', 'not valid YAML');
    refusesPage('---\ntitle: Overview\n\n# Overview\n', 'not closed');
});

test('refuses a page that is not UTF-8', () => {
    refusesPage(Buffer.from([0x23, 0x20, 0xff]), 'UTF-8');
});

test('refuses raw HTML and names the file', () => {
    for (const html of [
        '<div>text</div>',
        'text <span class="badge">x</span>',
        '<script>alert(1)</script>',
        '> - <img src=x onerror=alert(1)>',
        '| a |\n|---|\n| <b>x</b> |',
        '<!-- a --><img src=x>',
        '<!DOCTYPE html>',
        '<?php ?>',
        '<!-- never closed',
        '<!-- a --><br<!-- b -->>',
        '<!-- a -->\n<br onclick="x">',
        ':::note\n<b>x</b>\n:::',
    ]) {
        refusesPage(`# Title\n\n${html}\n`, 'raw HTML');
    }
});

test('refuses comments that a browser closes earlier than the parser', () => {
    refusesPage('<!--> <img src=x onerror=alert(1)> -->\n', 'raw HTML');
    refusesPage('<!---> <img src=x onerror=alert(1)> -->\n', 'raw HTML');
    refusesPage('<!-- a --!> <img src=x onerror=alert(1)> -->\n', 'raw HTML');
});

test('refuses HTML that only looks like code before the site processes the page', () => {
    refusesPage('```mdx-code-block\n<script>alert(1)</script>\n```\n', 'mdx-code-block');
    refusesPage('~~~\n````  mdx-code-block\r\n<script>alert(1)</script>\r\n````\n~~~\n', 'mdx-code-block');
    refusesPage(':::note\n\n```\n:::\n\n<script>alert(1)</script>\n\n```\n', 'raw HTML');
    refusesPage(':a{x="`"} <b> `\n', 'raw HTML');
});

test('refuses a heading with an element that the table of contents does not escape', () => {
    for (const heading of [
        '## ![&lt;img src=x onerror=alert(1)&gt;](https://example.com/a.png)',
        '> ### **![a][b]**\n\n[b]: https://example.com/a.png',
        '## [&lt;b&gt;][b]\n\n[b]: https://example.com',
        ':a[&lt;b&gt;]\n---',
        '## A[^1]\n\n[^1]: b',
    ]) {
        refusesPage(`${heading}\n`, 'a heading must not hold');
    }
    acceptsPage('## *A* **b** ~~c~~ `<d>` [e](https://example.com) &lt;f&gt; at 12:30<br> <!-- g -->\n');
});

test('refuses a diagram', () => {
    for (const fence of ['```plantuml', '~~~ plantuml', '- ````PlantUML']) {
        refusesPage(`${fence}\nA -> B\n`, 'plantuml');
    }
});

test('refuses the address of a repository that is not public', () => {
    const connector = HIDDEN;
    const page = {'guide.md': '[x](https://GitHub.com/example/Example-Authority-Connector/issues)\n'};
    assertRefused(() => render(page, connector), 'guide.md: ', 'not public');
    const description = {'guide.md': '---\ndescription: github.com/example/example-authority-connector\n---\nx\n'};
    assertRefused(() => render(description, connector), 'guide.md: ', 'not public');
    for (const encoded of [
        'github&#46;com/example/example-authority-connector',
        'github.com&#x2F;example/example&#45;authority-connector',
        '[x](https://github&period;com/example/example-authority-connector)',
        '![x](a.png "github&#46;com/example/example-authority-connector")',
        '[x](https://github%2Ecom/example/example%2dauthority-connector)',
        '[x](https://github.com/example/example%2Dauthority-connector?%zz%ff)',
        '[x](https://github.com:443/example/example-authority-connector/issues/7)',
        '[x](https://user@github.com/example/./example-authority-connector)',
        '```sh\ngit clone git@GitHub.com:example/example-authority-connector.git\n```',
        '```sh\ngit clone https://github.com/example/example%2Dauthority-connector\n```',
        'see github.com/example/example-authority-connector.',
        '```sh\ngit clone https://github.com:443/example/example-authority-connector\n```',
        '```sh\ngit clone https://github.com/example/temporary/../example-authority-connector\n```',
        '`//github.com/example/temporary/../example-authority-connector`',
        '```sh\ngit clone ssh://git@github.com:22/example/example-authority-connector.git\n```',
        'github.com/example/<!-- source -->example-authority-connector',
        '[x](https://github.com./example/example-authority-connector)',
        '\\<!-- github.com/example/<!-- x -->example-authority-connector',
        '`<!--` github.com/example/<!-- x -->example-authority-connector',
    ]) {
        assertRefused(() => render({'guide.md': `${encoded}\n`, 'a.png': 'png'}, connector), 'not public');
    }
    const changes = [{type: 'fixed', summary: 'see github.com/example/example_authority-connector'}];
    const release = {version: '1.0.0', date: '2026-01-01', changes, repository: null};
    // An older release from a repository that is not public, under a connector that is public now.
    const withChangelog = {
        ...CONNECTOR,
        hiddenRepositories: ['https://github.com/example/example_authority-connector'],
        releases: [release],
    };
    assertRefused(() => render({'guide.md': '<!-- ilm:changelog -->\n'}, withChangelog), 'guide.md: ', 'not public');
    render(page);
    render({'guide.md': '`registry.example.com/example/example-authority-connector`\n'}, connector);
    render({'guide.md': 'github.com/example/example-authority-connector-ng\n'}, connector);
    render({'guide.md': 'mygithub.com/example/example-authority-connector\n'}, connector);
    const otherPort = {
        ...CONNECTOR,
        hiddenRepositories: ['https://github.com:8443/example/example-authority-connector'],
    };
    render({'guide.md': 'github.com/example/example-authority-connector\n'}, otherPort);
    const onOtherPort = {'guide.md': 'github.com:8443/example/example-authority-connector\n'};
    assertRefused(() => render(onOtherPort, otherPort), 'not public');
    const qualified = {
        ...CONNECTOR,
        hiddenRepositories: ['https://github.com./example/example-authority-connector'],
    };
    const plainAddress = {'guide.md': 'github.com/example/example-authority-connector\n'};
    assertRefused(() => render(plainAddress, qualified), 'not public');
    const subdomain = {'guide.md': 'www.github.com/example/example-authority-connector\n'};
    assertRefused(() => render(subdomain, connector), 'not public');
    const escaped = {
        ...HIDDEN,
        hiddenRepositories: ['https://github.com/example/example%2Dauthority-connector'],
    };
    const plain = {'guide.md': 'github.com/example/example-authority-connector\n'};
    assertRefused(() => render(plain, escaped), 'not public');
});

test('accepts comments, line breaks, and HTML inside code', () => {
    acceptsPage('<!-- a\nb - c -->\n\n<!-- d --->\n\n<!---->\n\n| a<br>b<br/>c<br />d<!-- e --> |\n|---|\n');
    acceptsPage('`<div>` and\n\n```html\n<script>alert(1)</script>\n```\n\n    <b>x</b>\n\n1 < 2 \\<b>\n');
});

test('checks the target of links, images and definitions', () => {
    for (const target of [
        'javascript:alert(1)',
        'data:text/html,x',
        'file:///etc/passwd',
        'http:page',
        '/docs/other',
        '//example.com/x',
        '../other.md',
        '%2e%2e/other.md',
        'img/../../other.md',
        'missing.md',
        'img',
        '%zz.md',
        '@site/../img/a.png',
        '%2Fimg/a.png',
        'overview.md?!x',
        '!x!overview.md',
    ]) {
        refusesPage(`[x](${target})\n`, target);
        refusesPage(`![x](${target})\n`, target);
        refusesPage(`[x][y]\n\n[y]: ${target}\n`, target);
    }
    refusesPage('<javascript:alert(1)>\n', 'javascript:alert(1)');
    refusesPage('[x]()\n', 'link');
});

test('accepts only an anchor that the target page has', () => {
    const headings = '# Set up `the` *Connector*!\n\n## Set up\n\n## Set up\n\n## Ports {#ports}\n\n## Más <!-- #more -->\n\n';
    acceptsPage(`${headings}[a](#set-up-the-connector) [b](#set-up-1) [c](#ports) [d](#more) [e](#)\n`);
    acceptsPage('[a](deployment.md#deploymentmd) [b](img/a.png#x)\n', {'img/a.png': 'png'});
    acceptsPage('# Más\n\n[a](#más) [b](#m%C3%A1s)\n');
    for (const target of ['#set-up-2', '#Set-Up', 'deployment.md#nothing']) {
        refusesPage(`${headings}[x](${target})\n`, target, 'heading');
    }
    refusesPage('[x](#%zz)\n', '"#%zz" is not a valid URL');
});

test('says why a relative link is refused', () => {
    refusesPage('[x](../other.md)\n', 'leaves the docs path');
    refusesPage('[x](missing.md#a)\n', 'does not exist');
    refusesPage('[x](/docs/other)\n', 'not allowed');
});

test('accepts web, mail, anchor and existing relative targets', () => {
    const files = {'guide/a b.md': '## Y\n\n[x](../overview.md#y) ![z](../img/a.png)\n', 'img/a.png': 'png'};
    acceptsPage(
        '# X\n\n## Y\n\n[a](https://example.com) [b](HTTP://example.com) [c](mailto:a@example.com) [d](#x)\n' +
            '[e](guide/a%20b.md?x=1#y) [f](./deployment.md) ![g](img/a.png) www.example.com\n' +
            '`[h](/code)`\n',
        files,
    );
});

test('writes each page with the site front matter and its authored text', () => {
    const body = '\r\n# Overview\r\n\r\n<!-- note -->\r\nText  \r\n';
    const page = render({
        'deployment.md': `---\r\ndescription: "2026-01-01"\r\nsidebar_position: 1\r\ntitle: "yes"\r\n---\r\n${body}`,
    }).get('deployment.md');

    const [, frontMatter, text] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(page);
    assert.equal(text, body);
    assert.deepEqual(Object.entries(parse(frontMatter)), [
        ['sidebar_position', 1],
        ['title', 'yes'],
        ['description', '2026-01-01'],
        ['mdx', {format: 'md'}],
        ['parse_number_prefixes', false],
        [
            'custom_edit_url',
            'https://github.com/example/example-authority-connector/blob/HEAD/docs/site/deployment.md',
        ],
    ]);
    assert.match(frontMatter, /"2026-01-01"/, 'a YAML 1.1 reader must not see a date');
    assert.match(frontMatter, /"yes"/, 'a YAML 1.1 reader must not see a boolean');
});

test('writes a page without front matter or with an empty one', () => {
    const pages = render({'guide.md': '# A\n', 'deployment.md': '---\n---\n# B\n'});
    assert.match(pages.get('guide.md'), /^---\nmdx:\n {2}format: "md"\nparse_number_prefixes: false\n[^\n]+\n---\n# A\n$/);
    assert.match(pages.get('deployment.md'), /\n---\n# B\n$/);
});

test('encodes the edit URL and leaves it out for a repository that must not be shown', () => {
    const url = 'https://github.com/example/example-authority-connector/blob/HEAD/docs/site/a%20%23b.md';
    assert.ok(render({'a #b.md': 'x'}).get('a #b.md').includes(url));

    const page = render({}, {...CONNECTOR, repository: null}).get('overview.md');
    assert.match(page, /\ncustom_edit_url: null\n/);
    assert.doesNotMatch(page, /github\.com/);
});

test('writes the edit URL in the form of the repository host', () => {
    const editUrl = (repository) => {
        const page = render({}, {...CONNECTOR, repository}).get('overview.md');
        return /\ncustom_edit_url: "(.*)"\n/.exec(page)[1];
    };
    const file = 'docs/site/overview.md';
    assert.equal(editUrl('https://gitlab.com/o/n'), `https://gitlab.com/o/n/-/blob/HEAD/${file}`);
    assert.equal(
        editUrl('https://bitbucket.org/o/n'),
        `https://bitbucket.org/o/n/src/HEAD/${file}`,
    );
    assert.equal(
        editUrl('https://git.example.com/o/n'),
        `https://git.example.com/o/n/blob/HEAD/${file}`,
    );
});

test('copies images unchanged', () => {
    const image = Buffer.from([0x89, 0x50, 0xff, 0x00]);
    const rendered = renderPages(CONNECTOR, parsePages(pageSet({'img/a.png': image})), 1, NAMES);
    assert.deepEqual(rendered.get('img/a.png'), image);
    assert.ok(!rendered.has('img/_category_.json'));
});

test('refuses the owner and name of a repository that is not public, without a host', () => {
    const path = 'example/example-authority-connector';
    const hidden = {...HIDDEN, hiddenPaths: [path]};
    assertRefused(() => render({'guide.md': `gh repo clone ${path}\n`}, hidden), 'not public');
    assertRefused(() => render({'guide.md': `\`${path}.git\`\n`}, hidden), 'not public');
    for (const shown of [`registry.example.com/${path}`, `${path}-ng`, `docs/${path}`]) {
        assert.doesNotThrow(() => render({'guide.md': `${shown}\n`}, hidden), shown);
    }
});

test('refuses the addresses on which GitHub serves a repository that is not public', () => {
    const path = 'example/example-authority-connector';
    for (const address of [
        `https://raw.githubusercontent.com/${path}/main/guide.md`,
        `https://api.github.com/repos/${path}/contents/guide.md`,
        `https://codeload.github.com/${path}/zip/main`,
    ]) {
        assertRefused(() => render({'guide.md': `<${address}>\n`}, HIDDEN), 'not public');
    }
    for (const address of [
        `https://raw.githubusercontent.com/${path}-ng/main/guide.md`,
        'https://api.github.com/repos/example/other',
    ]) {
        assert.doesNotThrow(() => render({'guide.md': `<${address}>\n`}, HIDDEN), address);
    }
});

test('refuses front matter that names a repository that is not public', () => {
    for (const title of [
        'github.com/example/example-authority-connector',
        '"github\\x2Ecom/example/example-authority-connector"',
    ]) {
        const page = {'guide.md': `---\ntitle: ${title}\n---\n# Guide\n`};
        assertRefused(() => render(page, HIDDEN), 'guide.md: ', 'not public');
    }
});

test('refuses a file whose path names a repository that is not public', () => {
    const folder = 'github.com/example/example-authority-connector';
    const refuse = (files) =>
        assertRefused(() => render(files, HIDDEN), `${folder}/`, 'not public');
    refuse({[`${folder}/guide.md`]: 'x\n'});
    refuse({[`${folder}/a.png`]: 'png'});
    assertRefused(() => render({[`${folder}.md`]: 'x\n'}, HIDDEN), `${folder}.md: `, 'not public');
    assert.doesNotThrow(() => render({[`${folder}/guide.md`]: 'x\n'}));
});

test('refuses an SVG image that names a repository that is not public', () => {
    const connector = HIDDEN;
    const svg = (text) => `<svg xmlns="http://www.w3.org/2000/svg"><text>${text}</text></svg>`;
    for (const text of [
        'github.com/example/example-authority-connector',
        'github&#46;com/example/example&#x2D;authority-connector',
        'github.com&#x2f;example/example%2Dauthority-connector',
        'github.com/example/<tspan>example-<![CDATA[authority]]></tspan><!-- x -->-connector',
        'git clone https://github.com:443/example/example-authority-connector',
        'Source</text><text>github.com/example/example-authority-connector',
        'https://github.com/example/x/%2E%2E/example-authority-connector',
        'github.com/example/<desc/>example-authority-connector',
        'github.com/example/<s:tspan xmlns:s="http://www.w3.org/2000/svg">example-</s:tspan>' +
            'authority-connector',
    ]) {
        assertRefused(() => render({'img/a.svg': svg(text)}, connector), 'img/a.svg: ', 'not public');
    }
    assert.doesNotThrow(() => render({'img/a.svg': svg('github.com/example/example-authority-connector')}));
    assert.doesNotThrow(() => render({'img/a.svg': svg('&amp;&lt;&#65;')}, connector));
    const named = {...connector, name: 'Example (github.com/example/example-authority-connector)'};
    assertRefused(() => render({}, named), '_category_.json: ', 'not public');
});

test('refuses an SVG image with a script and names the file', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>';
    assertRefused(() => parsePages(pageSet({'img/a.svg': svg})), 'img/a.svg: ', 'the element script');
});

test('describes the connector in the sidebar', () => {
    assert.deepEqual(JSON.parse(render().get('_category_.json')), {
        label: 'Example Authority Connector',
        position: 3,
        link: {type: 'doc', id: 'overview'},
    });
});

test('links an overview folder by its full document id', () => {
    const files = pageSet({'overview/index.md': '# Overview\n'});
    files.delete('overview.md');
    const rendered = renderPages(CONNECTOR, parsePages(files), 3, NAMES);
    assert.deepEqual(JSON.parse(rendered.get('_category_.json')).link, {
        type: 'doc',
        id: 'certificate-key/connectors/available-connectors/example-authority-connector/overview/index',
    });
});

test('describes each folder with pages in the sidebar', () => {
    const category = (files, folder) =>
        JSON.parse(render(files).get(`${folder}/_category_.json`));

    const label = (index) => category({'guide/index.md': index}, 'guide').label;
    assert.equal(label('---\nsidebar_label: A\ntitle: B\n---\n# C\n'), 'A');
    assert.equal(label('---\ntitle: B\n---\n# C\n'), 'B');
    assert.equal(label('Text\n\n# The `C` *guide*:x\n\n## D\n'), 'The C guide:x');
    assert.equal(label('Text\n'), 'Guide');

    assert.deepEqual(category({'guide/index.md': '---\nsidebar_position: 7\n---\n'}, 'guide'), {
        label: 'Guide',
        position: 7,
    });
    const nested = {'set-up_guide/first-steps/a.md': 'x'};
    assert.deepEqual(category(nested, 'set-up_guide'), {label: 'Set up guide'});
    assert.deepEqual(category(nested, 'set-up_guide/first-steps'), {label: 'First steps'});
});

/** The text after the front matter of a page with this content. */
function renderBody(content, {file = 'guide.md', connector} = {}) {
    return render({[file]: content}, connector).get(file).replace(/^---\n[\s\S]*?\n---\n/, '');
}

const PARAMETERS = [
    '| Name | Default | Required | Secret | Description |',
    '|---|---|---|---|---|',
    '| `LOG_LEVEL` | – | No | No | – |',
].join('\n');

test('replaces a marker by a generated table', () => {
    assert.equal(
        renderBody('# A\n\n<!-- ilm:parameters -->\n\nText\n'),
        `# A\n\n\n${PARAMETERS}\n\n\nText\n`,
    );
    assert.equal(renderBody('<!--ilm:parameters-->'), `\n${PARAMETERS}\n`);
    for (const blank of ['', '\n', '\r\n \t\r\n\r\n']) {
        const body = renderBody(`A\n\n<!-- ilm:parameters -->${blank}<!-- /ilm:parameters -->\nB\n`);
        assert.equal(body, `A\n\n\n${PARAMETERS}\n\nB\n`);
    }
});

test('a generated table does not merge with the text around its marker', () => {
    const [page] = parsePages(
        pageSet({'overview.md': renderBody('Before\n<!-- ilm:parameters -->\nAfter\n')}),
    ).pages;
    assert.deepEqual(page.tree.children.map(({type}) => type), ['paragraph', 'table', 'paragraph']);
    assert.equal(page.tree.children[1].children.length, 2);
});

test('keeps authored content between markers byte for byte', () => {
    const content = '\r\n\r\n| Näme  | b |\r\n|:--|--|\n| `a\\|b` | <br> |  \r\n\r\n<!-- note -->\n';
    assert.equal(
        renderBody(`# A\r\n\r\n<!-- ilm:parameters -->${content}<!-- /ilm:parameters -->\r\nEnd`),
        `# A\r\n\r\n${content}\r\nEnd`,
    );
});

test('handles several markers and other comments on a page', () => {
    const body = renderBody(
        [
            '<!-- ilm:parameters -->',
            '<!-- ilm:sizing -->',
            'Own sizes',
            '<!-- /ilm:sizing -->',
            '<!-- see ilm:parameters --><!-- ilm:parameters -->',
            'End',
        ].join('\n'),
    );
    assert.equal(
        body,
        `\n${PARAMETERS}\n\n\nOwn sizes\n\n<!-- see ilm:parameters -->\n${PARAMETERS}\n\nEnd`,
    );
});

test('leaves a marker inside code as it is', () => {
    const content =
        'Use `<!-- ilm:parameters -->`:\n\n```md\n<!-- ilm:parameters -->\n<!-- ilm:unknown -->\n```\n\n' +
        '    <!-- /ilm:sizing -->\n';
    assert.equal(renderBody(content), content);
});

test('refuses markers that are unknown or in a wrong place', () => {
    for (const name of ['unknown', 'Parameters', '', 'parameters x', 'toString']) {
        refusesPage(`<!-- ilm:${name} -->\n`, `ilm:${name}`.trim(), 'unknown marker');
    }
    refusesPage('<!-- ILM:parameters -->\n', 'ILM:parameters', 'unknown marker');
    refusesPage('<!-- /ilm:unknown -->\n', '/ilm:unknown', 'unknown marker');

    const open = (name) => `<!-- ilm:${name} -->\n\n`;
    const close = (name) => `<!-- /ilm:${name} -->\n\n`;
    const noOpening = 'does not directly follow its opening marker';
    refusesPage(close('sizing'), '/ilm:sizing', noOpening);
    refusesPage(close('sizing') + open('sizing'), '/ilm:sizing', noOpening);
    refusesPage(open('sizing') + close('sizing') + close('sizing'), '/ilm:sizing', noOpening);
    refusesPage(open('sizing') + close('parameters'), '/ilm:parameters', noOpening);
    refusesPage(
        open('sizing') + open('parameters') + close('sizing') + close('parameters'),
        '/ilm:sizing',
        noOpening,
    );

    for (const nested of [
        'Text <!-- ilm:sizing --> text',
        '> <!-- ilm:sizing -->',
        '> <!--\n> ilm:sizing\n> -->',
        '- <!-- /ilm:sizing -->',
        '| <!-- ilm:sizing --> |\n|---|',
        ':::note\n\n<!-- ilm:sizing -->\n\n:::',
    ]) {
        refusesPage(`${nested}\n`, 'ilm:sizing', 'top level');
    }
});

const HEADER_START = '|  |  |\n|---|---|\n| Version | `1.0.0` |\n';
const DEPRECATED = {...CONNECTOR, lifecycle: 'deprecated', replacedBy: 'example-new-connector'};

test('puts the header after the first heading of the overview only', () => {
    const overview = (content) => renderBody(content, {file: 'overview.md'});

    assert.ok(overview('Intro\n\n# A\nText\n\n# B\n').startsWith(`Intro\n\n# A\n\n${HEADER_START}`));
    assert.match(overview('# A\nText\n'), /\|\n\nText\n$/);
    assert.ok(overview('A\n===').startsWith(`A\n===\n\n${HEADER_START}`));
    assert.ok(overview('> # Quote\n').startsWith(HEADER_START), 'no heading of the page itself');
    assert.match(overview('Text\n'), /\|\n\nText\n$/);
    assert.ok(overview('<!-- ilm:parameters -->').startsWith(HEADER_START));
    assert.equal(renderBody('# A\n'), '# A\n');
    assert.equal(renderBody('# A\n', {file: 'guide/overview.md'}), '# A\n');
});

test('links the private repository section from where the overview is', () => {
    const connector = {...CONNECTOR, onRequest: true, repository: null};
    const files = pageSet({'overview/index.md': '# Overview\n'});
    files.delete('overview.md');
    const folder = renderPages(connector, parsePages(files), 1, NAMES).get('overview/index.md');

    const section = 'current-versions.md#private-repository)';
    assert.ok(folder.includes(`](../../../../${section}`));
    assert.ok(render({}, connector).get('overview.md').includes(`](../../../${section}`));
});

test('warns on every page of a connector that should not be installed again', () => {
    const warning = ':::warning\n\nThis connector is deprecated';
    const pages = render({'guide/a.md': 'Text\n'}, DEPRECATED);
    for (const file of [...REQUIRED, 'guide/a.md']) {
        assert.ok(pages.get(file).includes(warning), file);
        assert.ok(pages.get(file).includes('Example New Connector'), file);
    }
    assert.match(renderBody('# A\nText\n', {connector: DEPRECATED}), /^# A\n\n:::warning\n[\s\S]*\n:::\n\nText\n$/);
    assert.match(
        renderBody('# A\n', {file: 'overview.md', connector: DEPRECATED}),
        /^# A\n\n:::warning\n[\s\S]*\n:::\n\n\| {2}\| {2}\|\n/,
    );
});
