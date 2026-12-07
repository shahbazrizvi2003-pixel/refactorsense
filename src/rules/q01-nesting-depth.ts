import type { Rule } from './rule';

export const q01NestingDepth: Rule = {
  id: 'RS-Q01',
  title: 'Nesting depth limit',
  category: 'quality',
  check(_tree, _source, _options) {
    // Implemented in task 6.1
    return [];
  },
};
