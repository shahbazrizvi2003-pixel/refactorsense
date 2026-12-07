import type { Rule } from './rule';

export const q05MagicNumbers: Rule = {
  id: 'RS-Q05',
  title: 'No magic numbers',
  category: 'quality',
  check(_tree, _source, _options) {
    // Implemented in task 6.4
    return [];
  },
};
