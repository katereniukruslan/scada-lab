// @ts-check
// One ESLint config for the app and every library (ADR-0020); each project's eslint.config.mjs re-exports it.
// The strictest sets of typescript-eslint and angular-eslint, plus the rules of docs/frontend-architecture.md,
// "Code style". No eslint-disable: if a rule is in the way, we discuss the rule.
import { readdirSync } from 'node:fs';
import eslint from '@eslint/js';
import nx from '@nx/eslint-plugin';
import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// ---------------------------------------------------------------------------------------------------------------
// Boundaries between the folders of the app (ADR-0014, ADR-0021). Nx tags see projects, not folders, so these are
// import-path rules. A relative import is matched by its path segments: `../../core/telemetry` names `core`.
// ESLint applies one `no-restricted-imports` setting per file, so every file falls into exactly one group below.
// ---------------------------------------------------------------------------------------------------------------
const APP = 'apps/hmi/src/app';
const LAYERS = ['core', 'layout', 'ui', 'pattern', 'feature'];

/** Sub-folders of an app folder, read when lint starts: a new feature or domain is covered without editing this file. */
const foldersOf = (path) =>
  readdirSync(`${import.meta.dirname}/${APP}/${path}`, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

/** A relative import that goes through the folder `name`. */
const viaFolder = (name, message) => ({ regex: `^\\.{1,2}/(?:.+/)?${name}(?:/|$)`, message });

const layer = (name, why) => viaFolder(name, `${why} (ADR-0014).`);
const notDomain = {
  group: ['@scadalab/domain/*'],
  message: 'ui knows no domain types: it gets view types (ADR-0014).',
};
const notClient = {
  group: ['@scadalab/api-client/*'],
  message: 'Only core/<domain>/api/ calls the generated client; the rest uses our models (ADR-0015, ADR-0019).',
};
const notZod = {
  group: ['zod'],
  message: 'Zod only in core/<domain>/api/: schemas stay inside the domain (ADR-0015).',
};
const notTransport = {
  group: ['@microsoft/signalr'],
  message: 'SignalR lives only in core/realtime/signalr/: everything else uses RealtimeChannels (ADR-0007, ADR-0014).',
};
const notThirdPartyUi = {
  group: ['@scadalab/ui-kit', '@angular/material*', 'primeng*', 'echarts*', 'uplot*'],
  message: 'The UI kit and charts only in ui/ and layout/; features use ui/ components (ADR-0007, ADR-0022).',
};

/**
 * One group of files and what they may not import. `basePath` is the workspace root: Nx runs `eslint .` inside each
 * project, and without it the globs would be read relative to that project.
 */
const restrict = (files, patterns, ignores = []) => ({
  basePath: import.meta.dirname,
  files,
  ignores,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

const features = foldersOf('feature');
const domains = foldersOf('core').filter((name) => name !== 'realtime');

const appBoundaries = [
  // The app root: wires everything; features only lazily (a dynamic import() is not checked by this rule).
  restrict(
    [`${APP}/*.ts`],
    [
      layer('feature', 'A feature is loaded lazily from app.routes.ts'),
      notClient,
      notZod,
      notTransport,
      // The composition root wires the kit's providers (theme, icons) and nothing else from it (ADR-0022).
      { ...notThirdPartyUi, allowImportNames: ['provideUiKit'] },
    ],
  ),
  restrict(
    [`${APP}/ui/**/*.ts`],
    [
      ...['core', 'layout', 'pattern', 'feature'].map((name) =>
        layer(name, `ui depends on nothing but ui, not ${name}`),
      ),
      notDomain,
      notClient,
      notZod,
      notTransport,
    ],
  ),
  restrict(
    [`${APP}/layout/**/*.ts`],
    [
      layer('pattern', 'layout depends on ui and core only'),
      layer('feature', 'layout depends on ui and core only'),
      notClient,
      notZod,
      notTransport,
    ],
  ),
  restrict(
    [`${APP}/pattern/**/*.ts`],
    [
      layer('layout', 'pattern depends on ui and core only'),
      layer('feature', 'pattern depends on ui and core only'),
      notClient,
      notZod,
      notTransport,
      notThirdPartyUi,
    ],
  ),
  // Features never import each other: each feature folder gets its own group.
  ...features.map((name) =>
    restrict(
      [`${APP}/feature/${name}/**/*.ts`],
      [
        layer('layout', 'A feature depends on pattern, ui and core'),
        ...features
          .filter((other) => other !== name)
          .map((other) => viaFolder(other, `Features never import each other: move shared code down (ADR-0014).`)),
        notClient,
        notZod,
        notTransport,
        notThirdPartyUi,
      ],
    ),
  ),
  // core/realtime: the transport every domain uses; it knows no domain, and only its signalr/ folder knows SignalR.
  ...[[], [notTransport]].map((transport) =>
    restrict(
      [transport.length === 0 ? `${APP}/core/realtime/signalr/**/*.ts` : `${APP}/core/realtime/**/*.ts`],
      [
        ...['ui', 'layout', 'pattern', 'feature'].map((name) => layer(name, `core does not import ${name}`)),
        ...domains.map((name) => viaFolder(name, 'core/realtime knows no domain (ADR-0014).')),
        notClient,
        notZod,
        notThirdPartyUi,
        ...transport,
      ],
      transport.length === 0 ? [] : [`${APP}/core/realtime/signalr/**`],
    ),
  ),
  // Domains are independent; each meets only core/realtime. Zod and the client only in api/.
  ...domains.flatMap((name) => {
    const base = [
      ...['ui', 'layout', 'pattern', 'feature'].map((layerName) =>
        layer(layerName, `core does not import ${layerName}`),
      ),
      ...domains
        .filter((other) => other !== name)
        .map((other) =>
          viaFolder(other, 'Domains in core are independent; they meet in feature and pattern (ADR-0014).'),
        ),
      notTransport,
      notThirdPartyUi,
    ];
    return [
      restrict([`${APP}/core/${name}/**/*.ts`], [...base, notClient, notZod], [`${APP}/core/${name}/api/**`]),
      restrict([`${APP}/core/${name}/api/**/*.ts`], base),
    ];
  }),
  // A domain library never calls the server (ADR-0021). Nx cannot see this import: see `allow` below.
  restrict(['libs/domain/**/*.ts'], [notClient]),
];

export default defineConfig([
  {
    // Generated code (ADR-0015, ADR-0019) and build output are never linted.
    ignores: ['**/dist', '**/out-tsc', '**/.angular', 'libs/api-client/**'],
  },
  {
    files: ['**/*.ts'],
    plugins: { '@nx': nx },
    extends: [
      eslint.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      angular.configs.tsRecommended,
    ],
    languageOptions: {
      // Each file is checked with the nearest tsconfig (the app's, a library's, their spec configs).
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    processor: angular.createProcessor(),
    rules: {
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'hmi', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'hmi', style: 'kebab-case' }],
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/prefer-signals': 'error',
      // `as` means "trust me"; a parser trusts nothing and narrows with checks. `as const` stays allowed.
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      // An Angular component or directive is a class even when its decorator holds all of it.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      // Like access modifiers in C#: every member says who may use it.
      '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'explicit' }],
      // Boundaries between projects (ADR-0020, ADR-0021): tags in each project.json.
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          // The api-client alias points into dist/ (ADR-0019), which Nx maps to the root project and reports as
          // "imports of apps". Who may import the client is checked by no-restricted-imports above.
          allow: ['^.*/eslint\\.config\\.mjs$', '^@scadalab/api-client/.*$'],
          depConstraints: [
            {
              // The kit is reached only through libs/ui-kit (ADR-0022).
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: ['type:domain', 'type:api-client', 'type:ui-kit'],
              bannedExternalImports: ['@siemens/ix*'],
            },
            { sourceTag: 'type:ui-kit', onlyDependOnLibsWithTags: [] },
            {
              // A domain library is pure TypeScript: no framework, no streams, no schemas, no transport.
              sourceTag: 'type:domain',
              onlyDependOnLibsWithTags: ['type:domain'],
              bannedExternalImports: ['@angular/*', 'rxjs', 'rxjs/*', 'zod', '@microsoft/signalr'],
            },
            { sourceTag: 'type:api-client', onlyDependOnLibsWithTags: [] },
            { sourceTag: 'scope:telemetry', onlyDependOnLibsWithTags: ['scope:telemetry', 'scope:shared'] },
          ],
        },
      ],
    },
  },
  ...appBoundaries,
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      '@angular-eslint/template/no-any': 'error',
      '@angular-eslint/template/prefer-control-flow': 'error',
      // Past ten branches a template is several components in one: move a branch's markup into a child component.
      '@angular-eslint/template/cyclomatic-complexity': ['error', { maxComplexity: 10 }],
    },
  },
]);
