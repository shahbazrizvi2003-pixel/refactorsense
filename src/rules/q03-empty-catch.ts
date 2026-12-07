import type { Rule } from './rule';

export const q03EmptyCatch: Rule = {
  id: 'RS-Q03',
  title: 'No empty catch blocks',
  category: 'quality',
  check(_tree, _source, _options) {
    // Implemented in task 3.3
    return [];
  },
};
