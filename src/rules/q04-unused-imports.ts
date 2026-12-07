import type { Rule } from './rule';

export const q04UnusedImports: Rule = {
  id: 'RS-Q04',
  title: 'No unused imports',
  category: 'quality',
  check(_tree, _source, _options) {
    // Implemented in task 6.3
    return [];
  },
};
