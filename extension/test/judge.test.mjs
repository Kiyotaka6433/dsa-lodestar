import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { judge } = createRequire(import.meta.url)('../lib/core.js');

test('answers are compared the way LeetCode does', () => {
  for (const [actual, expected, want] of [
    ['1000001', '1000002', 'fail'], ['[1000001,5]', '[1000002,5]', 'fail'], ['7', '7', 'pass'],
    ['9007199254740993', '9007199254740992', 'fail'], ['9007199254740993', '9007199254740993', 'pass'],
    ['2.0', '2.00000', 'pass'], ['2', '2.00000', 'pass'], ['0.333333', '0.33333', 'pass'], ['0.34', '0.33333', 'fail'],
    ['1.0E-7', '0.00000', 'pass'], ['-0', '0', 'pass'], ['[[2,1],[3]]', '[[3],[1,2]]', 'order'], ['[1,2]', '[1,3]', 'fail'],
    ['"a1.5"', '"a1.5"', 'pass'], ['"a"', '"b"', 'fail'], ['true', 'true', 'pass'], ['null', 'null', 'pass'], ['5', '?', 'shown'],
    ['[-1,null,3]', '[-1,null,3]', 'pass'], ['["1.5",1000001]', '["1.5",1000002]', 'fail'],
  ]) assert.equal(judge(actual, expected), want, actual + ' vs ' + expected);
});
