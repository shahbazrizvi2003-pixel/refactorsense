import type { Rule } from './rule';

export const q06ParameterCount: Rule = {
  id: 'RS-Q06',
  title: 'Parameter count limit',
  category: 'quality',
  check(_tree, _source, _options) {
    // Implemented in task 3.4
    return [];
  },
};
