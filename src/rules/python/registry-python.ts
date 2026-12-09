import type { PythonRule } from './rule-python';
import { pyP01StringConcatLoop } from './py-p01-string-concat-loop';
import { pyQ01NestingDepth } from './py-q01-nesting-depth';
import { pyQ02FunctionLength } from './py-q02-function-length';
import { pyQ03BareExcept } from './py-q03-bare-except';
import { pyQ04UnusedImports } from './py-q04-unused-imports';
import { pyQ05MagicNumbers } from './py-q05-magic-numbers';
import { pyQ06ParameterCount } from './py-q06-parameter-count';
import { pyQ07Complexity } from './py-q07-complexity';

export const pythonRegistry: PythonRule[] = [
  pyP01StringConcatLoop,
  pyQ01NestingDepth,
  pyQ02FunctionLength,
  pyQ03BareExcept,
  pyQ04UnusedImports,
  pyQ05MagicNumbers,
  pyQ06ParameterCount,
  pyQ07Complexity,
];
