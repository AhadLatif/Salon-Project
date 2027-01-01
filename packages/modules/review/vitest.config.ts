import { createVitestConfig } from '@salon/testing/config';

const baseConfig = createVitestConfig({
  include: ['tests/*.test.ts'],
});

export default {
  ...baseConfig,
  test: {
    ...baseConfig.test,
    passWithNoTests: true,
  },
};
