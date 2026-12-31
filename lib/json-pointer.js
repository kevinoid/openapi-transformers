/**
 * @copyright Copyright 2026 David Zheng
 * @license MIT
 */

/** Encodes JSON Pointer reference tokens as a URI fragment identifier.
 *
 * Each token is escaped as specified by RFC 6901 Section 3 (`~` as `~0`
 * and `/` as `~1`), then percent-encoded as specified by RFC 6901
 * Section 6 for representation in a URI fragment identifier.
 *
 * @param {Array<string>} tokens Reference tokens to encode.
 * @returns {string} URI fragment identifier for the tokens, beginning
 * with `#`.
 * @throws {URIError} If a token contains a lone surrogate, which cannot
 * be percent-encoded.
 */
export function encodeUriFragmentIdentifier(tokens) {
  return tokens.reduce(
    (ref, token) => `${ref}/${
      encodeURIComponent(token.replaceAll('~', '~0').replaceAll('/', '~1'))
    }`,
    '#',
  );
}

/** Decodes a URI fragment identifier to JSON Pointer reference tokens.
 *
 * The fragment is split on literal `/` before percent-decoding each
 * token, so an encoded `/` (`%2F`) remains part of a single token.
 * Unknown `~` escape sequences are left unchanged.  Both match the
 * behavior of the previously-used json-ptr package.
 *
 * @param {string} ref URI fragment identifier to decode, beginning
 * with `#`.
 * @returns {Array<string>} Reference tokens in the fragment.
 * @throws {TypeError} If ref is not a string.
 * @throws {URIError} If ref is not a local JSON Pointer fragment
 * identifier or contains malformed percent-encoding.
 */
export function decodeUriFragmentIdentifier(ref) {
  if (typeof ref !== 'string') {
    throw new TypeError('ref must be a string');
  }

  if (ref[0] !== '#') {
    throw new URIError(
      'Invalid JSON Pointer syntax; '
      + 'URI fragment identifiers must begin with a hash.',
    );
  }

  const body = ref.slice(1);
  if (body === '') {
    return [];
  }

  if (body[0] !== '/') {
    throw new URIError('Invalid JSON Pointer syntax.');
  }

  return body.slice(1).split('/').map((token) => decodeURIComponent(token)
    .replaceAll('~1', '/')
    .replaceAll('~0', '~'));
}

/** Gets the value at a JSON Pointer URI fragment identifier in a value.
 *
 * Only own properties of objects and canonical array indices are
 * resolved, so inherited properties (e.g. `toString`) and Array
 * metadata (e.g. `length`) are not reachable.
 *
 * @param {*} value Value to resolve the pointer against.
 * @param {string} ref URI fragment identifier to resolve, beginning
 * with `#`.
 * @returns {*} Value at the pointer, or undefined if any token cannot
 * be resolved.
 * @throws {TypeError} If ref is not a string.
 * @throws {URIError} If ref is not a local JSON Pointer fragment
 * identifier or contains malformed percent-encoding.
 */
export function getJsonPointer(value, ref) {
  let result = value;
  for (const token of decodeUriFragmentIdentifier(ref)) {
    if (result === null || typeof result !== 'object') {
      return undefined;
    }

    if (Array.isArray(result)) {
      if (!/^(?:0|[1-9]\d*)$/.test(token)) {
        return undefined;
      }

      const index = Number(token);
      if (index >= result.length || !Object.hasOwn(result, token)) {
        return undefined;
      }

      result = result[index];
    } else {
      if (!Object.hasOwn(result, token)) {
        return undefined;
      }

      result = result[token];
    }
  }

  return result;
}
