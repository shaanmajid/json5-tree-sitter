/**
 * @file JSON5 grammar for tree-sitter
 * @author Shaan Majid
 * @license MIT
 *
 * Derived from tree-sitter-json, originally authored by Max Brunsfeld and
 * Amaan Qureshi.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const {
  identifierStartRanges,
  identifierContinueRanges,
} = require('./grammar/identifier-ranges');

module.exports = grammar({
  name: 'json5',

  extras: $ => [
    /[\t\v\f \u00a0\ufeff\n\r\u2028\u2029\u1680\u2000-\u200a\u202f\u205f\u3000]/,
    $.comment,
  ],

  supertypes: $ => [
    $._value,
  ],

  rules: {
    document: $ => $._value,

    _value: $ => choice(
      $.object,
      $.array,
      $.number,
      $.string,
      $.true,
      $.false,
      $.null,
    ),

    object: $ => seq(
      '{', commaSep($.pair), '}',
    ),

    pair: $ => seq(
      field('key', choice($.string, $.identifier)),
      ':',
      field('value', $._value),
    ),

    array: $ => seq(
      '[', commaSep($._value), ']',
    ),

    string: $ => choice(
      quotedString($, '"', $._double_string_content),
      quotedString($, '\'', $._single_string_content),
    ),

    _double_string_content: _ => token.immediate(prec(1, /[^\\"\n\r]+/)),

    _single_string_content: _ => token.immediate(prec(1, /[^\\'\n\r]+/)),

    escape_sequence: _ => token.immediate(seq(
      '\\',
      choice('0', /x[0-9A-Fa-f]{2}/, /u[0-9A-Fa-f]{4}/, '\r\n', /[^0-9xu]/),
    )),

    // Match invalid escapes before `\0` can consume just the leading zero.
    _invalid_escape_sequence: _ => token.immediate(/\\([1-9]|0[0-9]+)/),

    // Reject unescaped CR/LF inside strings instead of skipping them as extras.
    _string_line_terminator: _ => token.immediate(/[\r\n]+/),

    // Requiring two unmatchable tokens prevents recovery from synthesizing a
    // hidden MISSING node and forces an explicit ERROR node instead.
    _string_error: _ => token.immediate(/[^\s\S]/),

    number: _ => {
      const decimal = seq(
        choice(
          seq(/0|[1-9][0-9]*/, optional(/\.[0-9]*/)),
          /\.[0-9]+/,
        ),
        optional(/[eE][+-]?[0-9]+/),
      );

      return token(seq(
        optional(choice('+', '-')),
        choice(decimal, /0[xX][0-9A-Fa-f]+/, 'Infinity', 'NaN'),
      ));
    },

    true: _ => 'true',

    false: _ => 'false',

    null: _ => 'null',

    identifier: _ => token(seq(
      identifierCharacter(identifierStartRanges),
      repeat(identifierCharacter(identifierContinueRanges)),
    )),

    comment: _ => token(choice(
      seq('//', /[^\n\r\u2028\u2029]*/),
      seq(
        '/*',
        /[^*]*\*+([^/*][^*]*\*+)*/,
        '/',
      ),
    )),
  },
});

/**
 * Match a literal code point or its four-digit JSON5 escape.
 *
 * @param {number[][]} ranges Inclusive code point ranges from json5.
 *
 * @returns {ChoiceRule}
 */
function identifierCharacter(ranges) {
  const codePoint = point => point <= 0xffff ?
    '\\u' + point.toString(16).padStart(4, '0') :
    '\\u{' + point.toString(16) + '}';
  const characters = ranges.map(([a, b]) =>
    a === b ? codePoint(a) : codePoint(a) + '-' + codePoint(b),
  );

  // Only BMP characters can be written as a single \uXXXX escape.
  const bmp = new Uint8Array(0x10000);
  for (const [start, end] of ranges) {
    if (start > 0xffff) break;
    bmp.fill(1, start, Math.min(end, 0xffff) + 1);
  }

  return choice(
    new RegExp('[' + characters.join('') + ']', 'u'),
    new RegExp('\\\\u' + hexPattern(bmp, 0, 4)),
  );
}

/**
 * Group hex digits with identical suffixes, e.g. 41 and 51 become [45]1.
 *
 * @param {Uint8Array} bmp Accepted code units.
 * @param {number} prefix Value of the digits already matched.
 * @param {number} remaining Number of digits left to match.
 *
 * @returns {string|null}
 */
function hexPattern(bmp, prefix, remaining) {
  if (!remaining) return bmp[prefix] ? '' : null;

  const groups = new Map();
  for (let digit = 0; digit < 16; digit++) {
    const suffix = hexPattern(bmp, prefix * 16 + digit, remaining - 1);
    if (suffix === null) continue;
    const hex = digit.toString(16);
    const chars = digit < 10 ? hex : hex + hex.toUpperCase();
    groups.set(suffix, (groups.get(suffix) || '') + chars);
  }

  if (!groups.size) return null;
  const alternatives = Array.from(groups, ([suffix, digits]) =>
    (digits.length === 1 ? digits : '[' + digits + ']') + suffix,
  );
  return alternatives.length === 1 ? alternatives[0] : '(?:' + alternatives.join('|') + ')';
}

/**
 * Match a single- or double-quoted JSON5 string while rejecting invalid digit
 * escapes and raw CR/LF terminators.
 *
 * @param {GrammarSymbols<string>} $ Grammar symbols.
 * @param {string} quote Opening and closing quote.
 * @param {RuleOrLiteral} content Quote-specific content.
 *
 * @returns {SeqRule}
 */
function quotedString($, quote, content) {
  return seq(
    quote,
    repeat(choice(alias(content, $.string_content), $.escape_sequence)),
    choice(
      quote,
      seq(
        choice($._invalid_escape_sequence, $._string_line_terminator),
        $._string_error,
        $._string_error,
      ),
    ),
  );
}

/**
 * Creates a rule to match one or more of the rules separated by a comma
 *
 * @param {RuleOrLiteral} rule
 *
 * @returns {SeqRule}
 */
function commaSep1(rule) {
  return seq(rule, repeat(seq(',', rule)), optional(','));
}

/**
 * Creates a rule to optionally match one or more of the rules separated by a comma
 *
 * @param {RuleOrLiteral} rule
 *
 * @returns {ChoiceRule}
 */
function commaSep(rule) {
  return optional(commaSep1(rule));
}
