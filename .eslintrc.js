module.exports = {
  parser: '@typescript-eslint/parser',
  parserOptions: {
    project: 'tsconfig.json',
    tsconfigRootDir : __dirname,
    sourceType: 'module',
  },
  plugins: ['@typescript-eslint/eslint-plugin'],
  extends: [
    'plugin:@typescript-eslint/recommended',
    'plugin:prettier/recommended',
  ],
  root: true,
  env: {
    node: true,
    jest: true,
  },
  ignorePatterns: ['.eslintrc.js'],
  rules: {
    '@typescript-eslint/interface-name-prefix': 'off',
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@typescript-eslint/no-explicit-any': 'off',
    // `const { password, ...rest } = user` é o jeito de tirar campos de um objeto;
    // parâmetros que precisam existir mas não são usados começam com `_`.
    '@typescript-eslint/no-unused-vars': [
      'warn',
      { ignoreRestSiblings: true, argsIgnorePattern: '^_' },
    ],
  },
  overrides: [
    {
      // Estes arquivos declaram tipos globais (sem export) usados em outros
      // arquivos; o ESLint não enxerga esse uso.
      files: ['src/**/types/*.ts', 'src/**/*.types.ts'],
      rules: { '@typescript-eslint/no-unused-vars': 'off' },
    },
  ],
};
