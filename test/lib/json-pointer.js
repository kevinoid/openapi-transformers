/**
 * @copyright Copyright 2026 David Zheng
 * @license MIT
 */

import assert from 'node:assert';

import {
  decodeUriFragmentIdentifier,
  encodeUriFragmentIdentifier,
  getJsonPointer,
} from '../../lib/json-pointer.js';

describe('encodeUriFragmentIdentifier', () => {
  it('encodes no tokens as #', () => {
    assert.strictEqual(encodeUriFragmentIdentifier([]), '#');
  });

  it('encodes an empty token', () => {
    assert.strictEqual(encodeUriFragmentIdentifier(['']), '#/');
  });

  it('encodes ordinary tokens', () => {
    assert.strictEqual(
      encodeUriFragmentIdentifier(['components', 'schemas', 'Foo']),
      '#/components/schemas/Foo',
    );
  });

  it('escapes ~ and / in tokens', () => {
    assert.strictEqual(
      encodeUriFragmentIdentifier(['a/b', 'c~d', '~0', '~1']),
      '#/a~1b/c~0d/~00/~01',
    );
  });

  it('percent-encodes characters not allowed in a fragment', () => {
    assert.strictEqual(
      encodeUriFragmentIdentifier(['e#f', 'g h', 'i%j', 'a+b', 'a?b']),
      '#/e%23f/g%20h/i%25j/a%2Bb/a%3Fb',
    );
  });

  it('percent-encodes non-ASCII characters as UTF-8', () => {
    assert.strictEqual(
      encodeUriFragmentIdentifier(['é']),
      '#/%C3%A9',
    );
  });

  it('does not percent-encode sub-delimiters allowed by RFC 6901', () => {
    assert.strictEqual(
      encodeUriFragmentIdentifier(["a!b'c(d)e*f"]),
      "#/a!b'c(d)e*f",
    );
  });

  it('throws URIError for a lone surrogate', () => {
    assert.throws(
      () => encodeUriFragmentIdentifier(['\u{D800}']),
      URIError,
    );
  });
});

describe('decodeUriFragmentIdentifier', () => {
  it('decodes # as no tokens', () => {
    assert.deepStrictEqual(decodeUriFragmentIdentifier('#'), []);
  });

  it('decodes an empty token', () => {
    assert.deepStrictEqual(decodeUriFragmentIdentifier('#/'), ['']);
  });

  it('decodes ordinary tokens', () => {
    assert.deepStrictEqual(
      decodeUriFragmentIdentifier('#/components/schemas/Foo'),
      ['components', 'schemas', 'Foo'],
    );
  });

  it('unescapes ~0 and ~1 in tokens', () => {
    assert.deepStrictEqual(
      decodeUriFragmentIdentifier('#/a~1b/c~0d'),
      ['a/b', 'c~d'],
    );
  });

  it('decodes ~01 as ~1, not /', () => {
    assert.deepStrictEqual(
      decodeUriFragmentIdentifier('#/a~01b'),
      ['a~1b'],
    );
  });

  it('leaves unknown ~ escapes unchanged', () => {
    assert.deepStrictEqual(
      decodeUriFragmentIdentifier('#/a~2b'),
      ['a~2b'],
    );
  });

  it('percent-decodes tokens', () => {
    assert.deepStrictEqual(
      decodeUriFragmentIdentifier('#/a%20b/%C3%A9'),
      ['a b', 'é'],
    );
  });

  it('decodes %2F within a single token', () => {
    assert.deepStrictEqual(
      decodeUriFragmentIdentifier('#/a%2Fb'),
      ['a/b'],
    );
  });

  it('decodes %7E1 as /', () => {
    assert.deepStrictEqual(
      decodeUriFragmentIdentifier('#/%7E1'),
      ['/'],
    );
  });

  it('round-trips with encodeUriFragmentIdentifier', () => {
    const tokens = ['a/b', 'c~d', 'e#f', 'g h', 'i%j', '', 'é'];
    assert.deepStrictEqual(
      decodeUriFragmentIdentifier(encodeUriFragmentIdentifier(tokens)),
      tokens,
    );
  });

  it('throws TypeError for a non-string', () => {
    assert.throws(
      () => decodeUriFragmentIdentifier(undefined),
      TypeError,
    );
  });

  it('throws URIError for a non-local reference', () => {
    assert.throws(
      () => decodeUriFragmentIdentifier('remote.json#/a'),
      URIError,
    );
  });

  it('throws URIError for an empty string', () => {
    assert.throws(
      () => decodeUriFragmentIdentifier(''),
      URIError,
    );
  });

  it('throws URIError for a fragment without /', () => {
    assert.throws(
      () => decodeUriFragmentIdentifier('#foo'),
      URIError,
    );
    assert.throws(
      () => decodeUriFragmentIdentifier('##'),
      URIError,
    );
  });

  it('throws URIError for malformed percent-encoding', () => {
    assert.throws(
      () => decodeUriFragmentIdentifier('#/%zz'),
      URIError,
    );
  });
});

describe('getJsonPointer', () => {
  const doc = {
    components: {
      schemas: {
        Foo: { type: 'string' },
        'a/b': 1,
        '': 2,
      },
    },
    arr: [10, 20],
    nil: null,
    num: 5,
  };

  it('gets the whole value for #', () => {
    assert.strictEqual(getJsonPointer(doc, '#'), doc);
  });

  it('gets a nested value', () => {
    assert.deepStrictEqual(
      getJsonPointer(doc, '#/components/schemas/Foo'),
      { type: 'string' },
    );
  });

  it('gets a value with / in its key', () => {
    assert.strictEqual(getJsonPointer(doc, '#/components/schemas/a~1b'), 1);
  });

  it('gets a value with an empty key', () => {
    assert.strictEqual(getJsonPointer(doc, '#/components/schemas/'), 2);
  });

  it('gets an array element', () => {
    assert.strictEqual(getJsonPointer(doc, '#/arr/1'), 20);
  });

  it('returns undefined for a missing key', () => {
    assert.strictEqual(getJsonPointer(doc, '#/missing'), undefined);
  });

  it('returns undefined when traversing through null', () => {
    assert.strictEqual(getJsonPointer(doc, '#/nil/x'), undefined);
  });

  it('returns undefined when traversing through a primitive', () => {
    assert.strictEqual(getJsonPointer(doc, '#/num/x'), undefined);
  });

  it('returns undefined for - array index', () => {
    assert.strictEqual(getJsonPointer(doc, '#/arr/-'), undefined);
  });

  it('returns undefined for non-canonical array indices', () => {
    assert.strictEqual(getJsonPointer(doc, '#/arr/01'), undefined);
    assert.strictEqual(getJsonPointer(doc, '#/arr/00'), undefined);
    assert.strictEqual(getJsonPointer(doc, '#/arr/1.0'), undefined);
  });

  it('returns undefined for an out-of-range array index', () => {
    assert.strictEqual(getJsonPointer(doc, '#/arr/2'), undefined);
  });

  it('does not resolve inherited properties', () => {
    assert.strictEqual(
      getJsonPointer(doc, '#/components/toString'),
      undefined,
    );
    assert.strictEqual(getJsonPointer(doc, '#/__proto__'), undefined);
  });

  it('does not resolve Array length', () => {
    assert.strictEqual(getJsonPointer(doc, '#/arr/length'), undefined);
  });

  it('does not resolve inherited array indices', () => {
    const arr = Array.from({ length: 1 });
    Object.setPrototypeOf(arr, { 0: 'inherited' });
    assert.strictEqual(getJsonPointer(arr, '#/0'), undefined);
  });

  it('gets a numeric-looking key of a non-array object', () => {
    assert.strictEqual(getJsonPointer({ '01': 'x' }, '#/01'), 'x');
  });

  it('gets a value from a null-prototype object', () => {
    const obj = Object.create(null);
    obj.a = 1;
    assert.strictEqual(getJsonPointer(obj, '#/a'), 1);
  });

  it('gets an own __proto__ property', () => {
    const obj = JSON.parse('{"__proto__": 1}');
    assert.strictEqual(getJsonPointer(obj, '#/__proto__'), 1);
  });

  it('throws URIError for a malformed fragment', () => {
    assert.throws(
      () => getJsonPointer(doc, '#foo'),
      URIError,
    );
  });
});
