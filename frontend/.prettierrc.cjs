module.exports = {
  printWidth: 120,
  singleQuote: true,
  trailingComma: 'all',
  overrides: [
    {
      files: '*.{ts,html,css}',
      options: {
        tabWidth: 4,
        useTabs: false,
      },
    },
    {
      files: '*.ts',
      options: {
        plugins: [require.resolve('@ianvs/prettier-plugin-sort-imports')],
        importOrder: [
          '<BUILTIN_MODULES>',
          '',
          '^@angular/',
          '',
          '^rxjs(/|$)',
          '<THIRD_PARTY_MODULES>',
          '',
          '^@scadalab/',
          '',
          '^[.]',
        ],
        importOrderParserPlugins: ['typescript', 'decorators-legacy'],
        importOrderTypeScriptVersion: '6.0.0',
      },
    },
    {
      files: '*.html',
      options: {
        parser: 'angular',
      },
    },
  ],
};
