import {test} from 'node:test';
import assert from 'node:assert/strict';
import {svgProblem} from './connectorSvg.mjs';

const svg = (content, attributes = '') =>
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attributes}>${content}</svg>`;

const accepts = (text) => assert.equal(svgProblem(Buffer.from(text)), null, text);

const refuses = (text, part) => {
    const problem = svgProblem(Buffer.from(text));
    assert.ok(problem?.includes(part), `${text}: ${problem}`);
};

test('accepts a drawing with internal references', () => {
    accepts(`<?xml version="1.0" encoding="UTF-8"?>\n<!-- a drawing -->\n${svg('<path d="M0 0"/>')}`);
    accepts(svg('<use href="#a"/><use xlink:href="#b"/><path fill="url(#c)" style="mask: url(\'#d\')"/>'));
    accepts(svg('<style>.a { fill: url(#b) } .b::after { content: "\\201C" }</style>'));
    accepts(svg('<image href="data:image/png;base64,AAAA"/>'));
    accepts(svg('<style>@font-face { src: url(data:font/woff2;base64,AAAA) }</style>'));
    accepts(svg('<text>script onclick="x" url(https://example.com)</text>'));
    accepts(svg('<animate attributeName="opacity" values="0;1"/>'));
});

test('refuses scripts', () => {
    refuses(svg('<script>alert(1)</script>'), 'the element script');
    refuses('<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:script/></s:svg>', 'the element s:script');
    refuses(svg('<h:img xmlns:h="http://www.w3.org/1999/xhtml"/>'), 'the element h:img');
    refuses(svg('<foreignObject/>'), 'the element foreignObject');
    refuses(svg('', 'onload="alert(1)"'), 'the event attribute onload');
    refuses(svg('<a href="javascript:alert(1)"/>'), 'the external reference "javascript:alert(1)"');
    refuses(svg('<a href="java&#115;cript:alert(1)"/>'), 'the external reference "javascript:alert(1)"');
    refuses(svg('<a><set attributeName="href" to="javascript:alert(1)"/></a>'), 'an animation of href');
    refuses(svg('<a><set attributeName=" xlink:href " to="#"/></a>'), 'an animation of xlink:href');
    refuses(svg('<g><set attributeName="xml:base" to="https://example.com/"/></g>'), 'an animation of xml:base');
});

test('refuses external references', () => {
    refuses(svg('<image href="https://example.com/a.png"/>'), '"https://example.com/a.png"');
    refuses(svg('<image xlink:href="//example.com/a.png"/>'), '"//example.com/a.png"');
    refuses(svg('<use href="other.svg#a"/>'), '"other.svg#a"');
    refuses(svg('<g xml:base="https://example.com/a.svg"><use href="#a"/></g>'), 'xml:base');
    refuses(svg('<a href="#a" ping="#a https://example.com"/>'), 'the attribute ping');
    refuses(svg('<image href="data:image/svg+xml,x"/>'), '"data:image/svg+xml,x"');
    refuses(svg('<path fill="url( \'https://example.com/a\')"/>'), '"https://example.com/a"');
    refuses(svg('<path style="fill: u\\72 l(https://example.com)"/>'), '"https://example.com"');
    refuses(svg('<style>@import "a.css";</style>'), 'loads another file');
    refuses(svg('<style>@im<!-- -->po<![CDATA[rt]]> "a.css";</style>'), 'loads another file');
    refuses(svg('<style>@\\69mport "a.css";</style>'), 'loads another file');
    for (const end of ['&#13;&#10;', '&#13;']) {
        refuses(svg(`<style>@\\69${end}mport "a.css";</style>`), 'loads another file');
    }
    refuses(svg('<style>a { background: image-set("a.png" 1x) }</style>'), 'loads another file');
    refuses(svg('<style>@im<g/>port "a.css";</style>'), 'an element inside a style element');
});

test('refuses what a browser could read differently', () => {
    refuses(`<!DOCTYPE svg [<!ENTITY x "y">]>${svg('')}`, 'a document type declaration');
    refuses(`<?xml-stylesheet href="a.css"?>${svg('')}`, 'the processing instruction xml-stylesheet');
    refuses(`<?xml version="1.0" encoding="utf-7"?>${svg('')}`, 'the encoding utf-7');
    refuses('<svg><path></svg>', 'not valid XML');
    assert.ok(svgProblem(Buffer.from([0xff, 0xfe, 0x3c, 0x00])));
});

test('gives a problem of one line', () => {
    assert.ok(!svgProblem(Buffer.from('<svg><a></svg>')).includes('\n'));
});
