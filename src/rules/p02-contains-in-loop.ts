import type { Rule } from './rule';

export const p02ContainsInLoop: Rule = {
  id: 'RS-P02',
  title: 'No contains() on a list inside a loop',
  category: 'performance',
  check(_tree, _source, _options) {
    // Implemented in task 6.5
    return [];
  },
};
