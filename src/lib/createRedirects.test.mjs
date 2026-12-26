import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRedirects} from './createRedirects.mjs';

const movedPages = [
    'overview',
    'configuration',
    'native-signing-api',
    'signing-request-attributes',
    'standards-and-compliance',
    'pades-formatting-connector/overview',
    'pades-formatting-connector/integration-guide',
];

for (const page of movedPages) {
    test(`the content-signing address of ${page} redirects to document signing`, () => {
        assert.equal(createRedirects(`/docs/signing/document-signing/${page}`), `/docs/signing/content-signing/${page}`);
    });
}

test('a custom-signing page has no earlier address', () => {
    assert.equal(createRedirects('/docs/signing/custom-signing/overview'), undefined);
});

test('the SignServer landing page leaves the signing introduction in place', () => {
    assert.equal(createRedirects('/docs/signserver/introduction'), undefined);
    assert.equal(createRedirects('/docs/signserver/csc-component/overview'), '/docs/signing/csc-component/overview');
});
