import type { Rule } from './rule';

export const p01StringConcatLoop: Rule = {
  id: 'RS-P01',
  title: 'No string concatenation in a loop',
  category: 'performance',
  check(_tree, _source, _options) {
    // Implemented in task 3.2
    return [];
  },
};
