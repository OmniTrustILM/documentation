// Find active content and external references in an SVG image.

import sax from 'sax';

const XHTML = 'http://www.w3.org/1999/xhtml';
const XML = 'http://www.w3.org/XML/1998/namespace';
const REFUSED_ELEMENTS = new Set(['script', 'foreignObject']);
const REFERENCE_ATTRIBUTES = new Set(['href', 'src']);
const ANIMATION_REFUSED = new Set(['href', 'src', 'ping', 'base']);
// Raster images and fonts inside the file can neither run a script nor load anything.
const INTERNAL_TARGET = /^\s*(?:#|data:(?:image\/(?:png|jpeg|gif|webp)|font\/[a-z0-9]+)[;,])/i;
const CSS_ESCAPE = /\\(?:([0-9a-f]{1,6})\s?|([^\n]))/gi;
const CSS_URL = /url\(\s*["']?([^"')]*)/gi;
const CSS_LOADS = /@import|image-set\(/i;

/**
 * Say why an SVG must not be shown.
 * @param {Buffer} content
 * @returns {string | null} null when the image is safe
 */
export function svgProblem(content) {
    try {
        checkSvg(new TextDecoder('utf-8', {fatal: true}).decode(content));
        return null;
    } catch (error) {
        return error.message.split('\n')[0];
    }
}

/**
 * Read the text and attribute values of a valid SVG, with references decoded.
 * The text comes twice: joined across elements, as `<tspan>` reads in the image, and split at
 * every element, as separate `<text>` elements read. An address that either reading holds is found.
 * @param {Buffer} content
 * @returns {string}
 */
export function svgText(content) {
    const parser = sax.parser(true);
    const parts = [];
    const values = [];
    parser.ontext = parser.oncdata = (part) => parts.push(part);
    parser.onopentag = ({attributes}) => {
        parts.push('\n');
        values.push(...Object.values(attributes));
    };
    parser.write(content.toString('utf8')).close();
    const split = parts.join('');
    return [split.replaceAll('\n', ''), split, ...values].join('\n');
}

function checkSvg(text) {
    const parser = sax.parser(true, {xmlns: true});
    let style = null;

    parser.onerror = (error) => refuse(`is not valid XML: ${error.message}`);
    parser.ondoctype = () => refuse('has a document type declaration');
    parser.onprocessinginstruction = ({name, body}) => {
        if (name !== 'xml') refuse(`has the processing instruction ${name}`);
        // A browser follows the declaration, so another encoding could hide content from this check.
        const encoding = /encoding\s*=\s*["']([^"']*)/.exec(body)?.[1] ?? 'utf-8';
        if (encoding.toLowerCase() !== 'utf-8') refuse(`has the encoding ${encoding}`);
    };
    parser.onopentag = ({name, local, uri, attributes}) => {
        if (style !== null) refuse('has an element inside a style element');
        if (uri === XHTML || REFUSED_ELEMENTS.has(local)) refuse(`has the element ${name}`);
        Object.values(attributes).forEach(checkAttribute);
        if (local === 'style') style = '';
    };
    parser.ontext = parser.oncdata = (part) => {
        if (style !== null) style += part;
    };
    parser.onclosetag = () => {
        if (style !== null) checkCss(style);
        style = null;
    };
    parser.write(text).close();
}

function checkAttribute({name, local, uri, value}) {
    if (/^on/i.test(local)) refuse(`has the event attribute ${name}`);
    // A base would make a reference to this file a reference to another one.
    if ((uri === XML && local === 'base') || local === 'ping') refuse(`has the attribute ${name}`);
    // An animation can set a reference after the image is loaded.
    if (local === 'attributeName' && ANIMATION_REFUSED.has(value.trim().split(':').at(-1))) {
        refuse(`has an animation of ${value.trim()}`);
    }
    if (REFERENCE_ATTRIBUTES.has(local)) checkTarget(value);
    else checkCss(value);
}

function checkCss(text) {
    // CSS reads CR LF, CR and form feed as a newline before it reads escapes.
    const css = text.replaceAll(/\r\n?|\f/g, '\n').replace(CSS_ESCAPE, (_, code, character) =>
        code ? String.fromCodePoint(Math.min(Number.parseInt(code, 16), 0x10ffff)) : character,
    );
    if (CSS_LOADS.test(css)) refuse('has a style that loads another file');
    for (const [, target] of css.matchAll(CSS_URL)) checkTarget(target);
}

function checkTarget(target) {
    if (!INTERNAL_TARGET.test(target)) refuse(`has the external reference "${target.slice(0, 100)}"`);
}

function refuse(problem) {
    throw new Error(problem);
}
