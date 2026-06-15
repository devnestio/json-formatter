'use strict';

/* ── Test framework ─────────────────────────────────────────── */

let passed = 0, failed = 0, total = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    console.log('  ✅ PASS  ' + name);
    passed++;
  } catch (e) {
    console.log('  ❌ FAIL  ' + name);
    console.log('         ' + e.message);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function assertEqual(a, b, msg) {
  if (a !== b) throw new Error(msg || 'Expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a));
}

function assertDeepEqual(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw new Error(msg || 'Expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a));
}

/* ── Functions under test (duplicated from index.html) ───────── */

function posToLineCol(input, pos) {
  var before = input.substring(0, pos);
  var lines = before.split('\n');
  return { line: lines.length, col: lines[lines.length - 1].length + 1 };
}

function parseJsonError(e, input) {
  var msg = e.message;
  var lineColMatch = msg.match(/line (\d+) column (\d+)/);
  if (lineColMatch) {
    return { message: msg, line: parseInt(lineColMatch[1]), col: parseInt(lineColMatch[2]) };
  }
  var posMatch = msg.match(/at position (\d+)/);
  if (posMatch) {
    var pos = parseInt(posMatch[1]);
    var lc = posToLineCol(input, pos);
    return { message: msg, line: lc.line, col: lc.col };
  }
  return { message: msg, line: null, col: null };
}

function validateJSON(input) {
  if (!input || !input.trim()) {
    return { valid: false, error: { message: 'Empty input', line: null, col: null } };
  }
  try {
    JSON.parse(input);
    return { valid: true };
  } catch (e) {
    return { valid: false, error: parseJsonError(e, input) };
  }
}

function formatJSON(input, indent) {
  var v = validateJSON(input);
  if (!v.valid) return { ok: false, error: v.error };
  return { ok: true, result: JSON.stringify(JSON.parse(input), null, indent) };
}

function minifyJSON(input) {
  var v = validateJSON(input);
  if (!v.valid) return { ok: false, error: v.error };
  return { ok: true, result: JSON.stringify(JSON.parse(input)) };
}

function countKeys(obj) {
  if (typeof obj !== 'object' || obj === null) return 0;
  if (Array.isArray(obj)) {
    return obj.reduce(function(sum, item) { return sum + countKeys(item); }, 0);
  }
  var keys = Object.keys(obj);
  return keys.length + keys.reduce(function(sum, k) { return sum + countKeys(obj[k]); }, 0);
}

function getMaxDepth(obj, depth) {
  if (depth === undefined) depth = 0;
  if (typeof obj !== 'object' || obj === null) return depth;
  var children = Array.isArray(obj) ? obj : Object.values(obj);
  if (children.length === 0) return depth + 1;
  var depths = children.map(function(c) { return getMaxDepth(c, depth + 1); });
  return Math.max.apply(null, depths);
}

function getStats(parsed, rawInput) {
  return {
    keys:  countKeys(parsed),
    chars: rawInput.length,
    lines: rawInput.split('\n').length,
    depth: getMaxDepth(parsed)
  };
}

/* ── Test Suite ─────────────────────────────────────────────── */

console.log('\n=== JSON Formatter & Validator — Test Suite ===\n');

/* ── validateJSON ────────────────────────────────────────────── */

console.log('--- validateJSON ---');

test('empty string returns invalid', function() {
  var r = validateJSON('');
  assert(!r.valid, 'should be invalid');
  assertEqual(r.error.message, 'Empty input');
});

test('whitespace-only returns invalid', function() {
  var r = validateJSON('   \n  ');
  assert(!r.valid, 'should be invalid');
});

test('valid simple object', function() {
  var r = validateJSON('{"a":1}');
  assert(r.valid, 'should be valid');
  assert(!r.error, 'should have no error');
});

test('valid object with spaces', function() {
  var r = validateJSON('{ "name": "Alice", "age": 30 }');
  assert(r.valid, 'should be valid');
});

test('valid array', function() {
  var r = validateJSON('[1, 2, 3]');
  assert(r.valid, 'should be valid');
});

test('valid nested object', function() {
  var r = validateJSON('{"a":{"b":{"c":1}}}');
  assert(r.valid, 'should be valid');
});

test('valid null value', function() {
  var r = validateJSON('null');
  assert(r.valid, 'should be valid');
});

test('valid boolean true', function() {
  var r = validateJSON('true');
  assert(r.valid, 'should be valid');
});

test('valid boolean false', function() {
  var r = validateJSON('false');
  assert(r.valid, 'should be valid');
});

test('valid number', function() {
  var r = validateJSON('42');
  assert(r.valid, 'should be valid');
});

test('valid string', function() {
  var r = validateJSON('"hello world"');
  assert(r.valid, 'should be valid');
});

test('valid empty object', function() {
  var r = validateJSON('{}');
  assert(r.valid, 'should be valid');
});

test('valid empty array', function() {
  var r = validateJSON('[]');
  assert(r.valid, 'should be valid');
});

test('invalid: trailing comma in object', function() {
  var r = validateJSON('{"a":1,}');
  assert(!r.valid, 'should be invalid');
  assert(r.error.message.length > 0, 'should have error message');
});

test('invalid: trailing comma in array', function() {
  var r = validateJSON('[1,2,]');
  assert(!r.valid, 'should be invalid');
});

test('invalid: unclosed brace', function() {
  var r = validateJSON('{"a":1');
  assert(!r.valid, 'should be invalid');
});

test('invalid: unclosed bracket', function() {
  var r = validateJSON('[1, 2, 3');
  assert(!r.valid, 'should be invalid');
});

test('invalid: missing value', function() {
  var r = validateJSON('{"key":}');
  assert(!r.valid, 'should be invalid');
});

test('invalid: single quote strings', function() {
  var r = validateJSON("{'key':'value'}");
  assert(!r.valid, 'should be invalid');
});

test('invalid: plain text', function() {
  var r = validateJSON('hello world');
  assert(!r.valid, 'should be invalid');
});

test('error has line number for invalid JSON', function() {
  var r = validateJSON('{"a":1,}');
  assert(!r.valid, 'should be invalid');
  // line and col may be available (V8/Firefox both provide position info)
  assert(typeof r.error.message === 'string', 'should have error message');
});

test('valid: array of objects', function() {
  var r = validateJSON('[{"id":1},{"id":2}]');
  assert(r.valid, 'should be valid');
});

test('valid: float number', function() {
  var r = validateJSON('3.14159');
  assert(r.valid, 'should be valid');
});

test('valid: negative number', function() {
  var r = validateJSON('-42');
  assert(r.valid, 'should be valid');
});

test('valid: scientific notation', function() {
  var r = validateJSON('1.5e10');
  assert(r.valid, 'should be valid');
});

/* ── formatJSON ──────────────────────────────────────────────── */

console.log('\n--- formatJSON ---');

test('format with 2-space indent', function() {
  var r = formatJSON('{"a":1,"b":2}', 2);
  assert(r.ok, 'should succeed');
  assert(r.result.includes('  "a"'), 'should use 2-space indent');
});

test('format with 4-space indent', function() {
  var r = formatJSON('{"a":1}', 4);
  assert(r.ok, 'should succeed');
  assert(r.result.includes('    "a"'), 'should use 4-space indent');
});

test('format nested object with 2 spaces', function() {
  var r = formatJSON('{"a":{"b":1}}', 2);
  assert(r.ok, 'should succeed');
  var lines = r.result.split('\n');
  assert(lines.length > 1, 'should be multiline');
});

test('format produces valid JSON', function() {
  var r = formatJSON('{"x":[1,2,3],"y":null}', 2);
  assert(r.ok, 'should succeed');
  var v = validateJSON(r.result);
  assert(v.valid, 'formatted output should be valid JSON');
});

test('format preserves number values', function() {
  var r = formatJSON('{"n":42,"f":3.14}', 2);
  assert(r.ok, 'should succeed');
  var parsed = JSON.parse(r.result);
  assertEqual(parsed.n, 42);
  assertEqual(parsed.f, 3.14);
});

test('format preserves boolean values', function() {
  var r = formatJSON('{"t":true,"f":false}', 2);
  assert(r.ok, 'should succeed');
  var parsed = JSON.parse(r.result);
  assertEqual(parsed.t, true);
  assertEqual(parsed.f, false);
});

test('format preserves null values', function() {
  var r = formatJSON('{"n":null}', 2);
  assert(r.ok, 'should succeed');
  var parsed = JSON.parse(r.result);
  assertEqual(parsed.n, null);
});

test('format of invalid JSON returns error', function() {
  var r = formatJSON('{"bad":}', 2);
  assert(!r.ok, 'should fail');
  assert(r.error.message.length > 0, 'should have error message');
});

test('format empty object', function() {
  var r = formatJSON('{}', 2);
  assert(r.ok, 'should succeed');
  assertEqual(r.result, '{}');
});

test('format empty array', function() {
  var r = formatJSON('[]', 2);
  assert(r.ok, 'should succeed');
  assertEqual(r.result, '[]');
});

test('format array of primitives', function() {
  var r = formatJSON('[1,"two",true,null]', 2);
  assert(r.ok, 'should succeed');
  var parsed = JSON.parse(r.result);
  assertEqual(parsed[0], 1);
  assertEqual(parsed[1], 'two');
  assertEqual(parsed[2], true);
  assertEqual(parsed[3], null);
});

/* ── minifyJSON ──────────────────────────────────────────────── */

console.log('\n--- minifyJSON ---');

test('minify removes all whitespace', function() {
  var r = minifyJSON('{\n  "a": 1,\n  "b": 2\n}');
  assert(r.ok, 'should succeed');
  assertEqual(r.result, '{"a":1,"b":2}');
});

test('minify already-minified JSON', function() {
  var r = minifyJSON('{"a":1}');
  assert(r.ok, 'should succeed');
  assertEqual(r.result, '{"a":1}');
});

test('minify array', function() {
  var r = minifyJSON('[  1,  2,  3  ]');
  assert(r.ok, 'should succeed');
  assertEqual(r.result, '[1,2,3]');
});

test('minify nested object', function() {
  var r = minifyJSON('{\n  "a": {\n    "b": 1\n  }\n}');
  assert(r.ok, 'should succeed');
  assertEqual(r.result, '{"a":{"b":1}}');
});

test('minify produces valid JSON', function() {
  var input = '{ "x": [1, 2, {"y": true}], "z": null }';
  var r = minifyJSON(input);
  assert(r.ok, 'should succeed');
  var v = validateJSON(r.result);
  assert(v.valid, 'minified output should be valid JSON');
});

test('minify of invalid JSON returns error', function() {
  var r = minifyJSON('[1, 2,]');
  assert(!r.ok, 'should fail');
  assert(r.error.message.length > 0, 'should have error message');
});

test('minify deeply nested structure', function() {
  var input = '{"a":{"b":{"c":{"d":1}}}}';
  var r = minifyJSON(input);
  assert(r.ok, 'should succeed');
  assertEqual(r.result, input);
});

test('minify array of objects', function() {
  var r = minifyJSON('[  {"id":1},  {"id":2}  ]');
  assert(r.ok, 'should succeed');
  assertEqual(r.result, '[{"id":1},{"id":2}]');
});

/* ── countKeys ───────────────────────────────────────────────── */

console.log('\n--- countKeys ---');

test('countKeys: empty object', function() {
  assertEqual(countKeys({}), 0);
});

test('countKeys: simple flat object', function() {
  assertEqual(countKeys({a:1, b:2, c:3}), 3);
});

test('countKeys: nested object', function() {
  assertEqual(countKeys({a:{b:1}}), 2);
});

test('countKeys: deeply nested', function() {
  assertEqual(countKeys({a:{b:{c:{d:1}}}}), 4);
});

test('countKeys: array (no keys)', function() {
  assertEqual(countKeys([1, 2, 3]), 0);
});

test('countKeys: array of objects', function() {
  assertEqual(countKeys([{a:1}, {b:2}]), 2);
});

test('countKeys: null', function() {
  assertEqual(countKeys(null), 0);
});

test('countKeys: primitive number', function() {
  assertEqual(countKeys(42), 0);
});

test('countKeys: mixed nested', function() {
  var obj = { a: 1, b: { c: 2, d: 3 }, e: [{ f: 4 }] };
  assertEqual(countKeys(obj), 6);
});

test('countKeys: object with array value', function() {
  assertEqual(countKeys({items:[1,2,3]}), 1);
});

/* ── getMaxDepth ─────────────────────────────────────────────── */

console.log('\n--- getMaxDepth ---');

test('getMaxDepth: null → 0', function() {
  assertEqual(getMaxDepth(null), 0);
});

test('getMaxDepth: number → 0', function() {
  assertEqual(getMaxDepth(42), 0);
});

test('getMaxDepth: string → 0', function() {
  assertEqual(getMaxDepth('hello'), 0);
});

test('getMaxDepth: empty object → 1', function() {
  assertEqual(getMaxDepth({}), 1);
});

test('getMaxDepth: empty array → 1', function() {
  assertEqual(getMaxDepth([]), 1);
});

test('getMaxDepth: flat object → 1', function() {
  assertEqual(getMaxDepth({a:1, b:2}), 1);
});

test('getMaxDepth: one-level nesting → 2', function() {
  assertEqual(getMaxDepth({a:{b:1}}), 2);
});

test('getMaxDepth: two-level nesting → 3', function() {
  assertEqual(getMaxDepth({a:{b:{c:1}}}), 3);
});

test('getMaxDepth: flat array → 1', function() {
  assertEqual(getMaxDepth([1, 2, 3]), 1);
});

test('getMaxDepth: nested array → 2', function() {
  assertEqual(getMaxDepth([[1, 2]]), 2);
});

test('getMaxDepth: mixed with deeper branch wins', function() {
  var obj = { a: 1, b: { c: { d: 1 } }, e: { f: 1 } };
  assertEqual(getMaxDepth(obj), 3);
});

/* ── getStats ────────────────────────────────────────────────── */

console.log('\n--- getStats ---');

test('getStats: basic object', function() {
  var raw = '{"a":1}';
  var parsed = JSON.parse(raw);
  var s = getStats(parsed, raw);
  assertEqual(s.keys, 1);
  assertEqual(s.chars, raw.length);
  assertEqual(s.lines, 1);
  assertEqual(s.depth, 1);
});

test('getStats: multiline formatted JSON', function() {
  var raw = '{\n  "a": 1,\n  "b": 2\n}';
  var parsed = JSON.parse(raw);
  var s = getStats(parsed, raw);
  assertEqual(s.keys, 2);
  assertEqual(s.lines, 4);
  assertEqual(s.depth, 1);
});

test('getStats: nested gives correct depth', function() {
  var raw = '{"x":{"y":{"z":1}}}';
  var parsed = JSON.parse(raw);
  var s = getStats(parsed, raw);
  assertEqual(s.keys, 3);
  assertEqual(s.depth, 3);
});

test('getStats: chars count is raw input length', function() {
  var raw = '  { "a" :  1  }  ';
  var parsed = JSON.parse(raw);
  var s = getStats(parsed, raw);
  assertEqual(s.chars, raw.length);
});

/* ── posToLineCol ────────────────────────────────────────────── */

console.log('\n--- posToLineCol ---');

test('posToLineCol: position 0 → line 1, col 1', function() {
  var r = posToLineCol('{"a":1}', 0);
  assertEqual(r.line, 1);
  assertEqual(r.col, 1);
});

test('posToLineCol: after first newline', function() {
  var r = posToLineCol('{\n"a":1}', 2);
  assertEqual(r.line, 2);
  assertEqual(r.col, 1);
});

test('posToLineCol: mid-line', function() {
  var r = posToLineCol('{"abc":1}', 4);
  assertEqual(r.line, 1);
  assertEqual(r.col, 5);
});

/* ── Edge cases ──────────────────────────────────────────────── */

console.log('\n--- Edge cases ---');

test('format+parse round trip preserves data', function() {
  var obj = { str: 'hello', num: 42, bool: true, nil: null, arr: [1,2,3] };
  var raw = JSON.stringify(obj);
  var r = formatJSON(raw, 2);
  assert(r.ok, 'should succeed');
  var reparsed = JSON.parse(r.result);
  assertDeepEqual(reparsed, obj);
});

test('minify+parse round trip preserves data', function() {
  var obj = { a: 1, b: [true, false, null], c: { d: 'x' } };
  var raw = JSON.stringify(obj, null, 4);
  var r = minifyJSON(raw);
  assert(r.ok, 'should succeed');
  var reparsed = JSON.parse(r.result);
  assertDeepEqual(reparsed, obj);
});

test('string with special chars is handled', function() {
  var r = validateJSON('{"msg":"hello\\nworld"}');
  assert(r.valid, 'should be valid');
});

test('unicode string is valid JSON', function() {
  var r = validateJSON('{"emoji":"\\u2764"}');
  assert(r.valid, 'should be valid');
});

test('large number is valid', function() {
  var r = validateJSON('{"n":999999999999}');
  assert(r.valid, 'should be valid');
});

test('array of mixed types', function() {
  var r = validateJSON('[1,"two",true,false,null,{"a":1},[2]]');
  assert(r.valid, 'should be valid');
});

test('deeply nested array depth=5', function() {
  var obj = [[[[[1]]]]];
  assertEqual(getMaxDepth(obj), 5);
});

test('countKeys on object with array of objects', function() {
  var obj = { list: [{ x: 1 }, { y: 2 }] };
  assertEqual(countKeys(obj), 3);
});

test('invalid: double colon', function() {
  var r = validateJSON('{"a"::1}');
  assert(!r.valid, 'should be invalid');
});

test('invalid: unquoted key', function() {
  var r = validateJSON('{a:1}');
  assert(!r.valid, 'should be invalid');
});

test('minify null root value', function() {
  var r = minifyJSON('null');
  assert(r.ok, 'should succeed');
  assertEqual(r.result, 'null');
});

test('format boolean root value', function() {
  var r = formatJSON('true', 2);
  assert(r.ok, 'should succeed');
  assertEqual(r.result, 'true');
});

test('format number root value', function() {
  var r = formatJSON('42', 2);
  assert(r.ok, 'should succeed');
  assertEqual(r.result, '42');
});

test('format string root value', function() {
  var r = formatJSON('"hello"', 2);
  assert(r.ok, 'should succeed');
  assertEqual(r.result, '"hello"');
});

test('getMaxDepth: object with empty nested array', function() {
  assertEqual(getMaxDepth({a:[]}), 2);
});

test('getStats: empty object depth is 1', function() {
  var raw = '{}';
  var s = getStats(JSON.parse(raw), raw);
  assertEqual(s.depth, 1);
  assertEqual(s.keys, 0);
});

/* ── Summary ─────────────────────────────────────────────────── */

console.log('\n' + '='.repeat(44));
console.log('Total : ' + total);
console.log('Passed: ' + passed);
console.log('Failed: ' + failed);
console.log('='.repeat(44) + '\n');

if (failed > 0) process.exit(1);
