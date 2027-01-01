// @ts-check
// One ESLint config for the app and every library (ADR-0020); each project's eslint.config.mjs re-exports it.
// The strictest sets of typescript-eslint and angular-eslint, plus the rules of docs/frontend/architecture.md
// and the skills in .agents/skills. No eslint-disable: if a rule is in the way, we discuss the rule.
import { readdirSync } from 'node:fs';
import eslint from '@eslint/js';
import nx from '@nx/eslint-plugin';
import stylistic from '@stylistic/eslint-plugin';
import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// ---------------------------------------------------------------------------------------------------------------
// Boundaries between the folders of the app (ADR-0014, ADR-0021). Nx tags see projects, not folders, so these are
// import-path rules. A relative import is matched by its path segments: `../../domain/telemetry` names `domain`.
// ESLint applies one `@typescript-eslint/no-restricted-imports` setting per file, so every file falls into exactly one group below.
// ---------------------------------------------------------------------------------------------------------------
const APP = 'apps/hmi/src/app';

/** Sub-folders of an app folder, read when lint starts: a new feature or domain is covered without editing this file. */
const foldersOf = (path) =>
  readdirSync(`${import.meta.dirname}/${APP}/${path}`, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

/** A relative import that goes through the folder `name`. */
const viaFolder = (name, message) => ({ regex: `^\\.{1,2}/(?:.+/)?${name}(?:/|$)`, message });

const layer = (name, why) => viaFolder(name, `${why} (ADR-0014).`);
const notClient = {
  regex: '^@scadalab/api(?:/|$)',
  message: 'Only domain/<name>/api/ calls the generated client; the rest uses our models (ADR-0015, ADR-0019).',
};
/** The test of a screen may play the server: it takes the types of the answers, so an old field does not compile. */
const answerTypesOnly = [
  { ...notClient, regex: '^@scadalab/api(?!/[^/]+/model$)(?:/|$)' },
  {
    regex: '^@scadalab/api/[^/]+/model$',
    allowTypeImports: true,
    message: 'The test of a screen takes only the types of the answers: import type.',
  },
];
/** The app root sets up what the clients share (`provideApi` from `@scadalab/api`) and calls none of them. */
const notDomainClient = { ...notClient, regex: '^@scadalab/api/' };
const ownClientOnly = (name) => ({
  regex: `^@scadalab/api(?!/${name}(?:/|$))(?:/|$)`,
  message: `domain/${name}/api/ calls only its own client, @scadalab/api/${name} (ADR-0019).`,
});
const notZod = {
  group: ['zod'],
  message: 'Zod only in domain/<name>/api/ and in the schema of a form, <name>-form.schema.ts (ADR-0015).',
};
const notWholeZod = { regex: '^zod$', message: 'Import zod/mini: it is many times smaller (ADR-0015).' };
const notTransport = {
  group: ['@microsoft/signalr'],
  message: 'SignalR lives only in core/channels/signalr/: everything else uses ChannelRegistry (ADR-0007, ADR-0014).',
};
const notStateLibrary = {
  group: ['@ngrx/*'],
  message:
    'Stores are built only in core/*/state/ and domain/*/state/ (NgRx SignalStore); the other layers read them (ADR-0026).',
};
const thirdPartyUi = ['@angular/aria*', '@angular/cdk*', '@angular/material*', 'primeng*', 'echarts*', 'uplot*'];
/** Headless code (app root, core, domain) imports no UI library at all. */
const notThirdPartyUi = {
  group: thirdPartyUi,
  message: 'Headless code imports no UI library: presentation lives in ui, pattern, layout and feature (ADR-0007).',
};
/**
 * Angular Aria and the Angular CDK are treated alike: headless behaviour from the Angular team, no look of their own.
 * Presentation layers import the approved entry points directly, without a re-export: a re-export would hide the
 * origin and isolate nothing, the API stays in the templates. An entry point is approved by adding it here when it is
 * first needed, a decision recorded in ADR-0033; ui/ may use any. Other UI and chart libraries get a ui/ wrapper.
 * `group` uses gitignore syntax: `!` re-allows one entry point.
 */
const approvedAngularUi = ['@angular/aria/accordion', '@angular/aria/grid', '@angular/aria/toolbar'];
const approvedAngularUiOnly = {
  group: [
    // `/*`, not `*`: an excluded parent cannot have an entry re-allowed below it (gitignore rule).
    '@angular/aria/*',
    '@angular/cdk/*',
    ...approvedAngularUi.map((entry) => `!${entry}`),
    ...thirdPartyUi.filter((pattern) => !/^@angular\/(aria|cdk)/.test(pattern)),
  ],
  message: `Outside ui/ only the approved Angular Aria and CDK entry points (${approvedAngularUi.join(', ')}); approve one in eslint.config.mjs (ADR-0033), other UI and chart libraries get a ui/ wrapper (ADR-0007).`,
};
/**
 * Core slices may depend on each other, as infrastructure does, through the other slice's index.ts only; madge
 * (pnpm check:cycles) rejects a cycle between them.
 */
const publicCoreSliceOnly = (name) => ({
  regex: `^\\.{1,2}/(?:.+/)?${name}/(?!index$).+`,
  message: `Import core/${name} through its index.ts: core slices use each other's public API only.`,
});
/** Requests and the connection do not know each other: a read by request works where there is no connection. */
const notChannels = layer('channels', 'A read by request does not know the connection: take the event as an option');
const requestSlices = ['requests', 'retry'];
const notConnectionStore = {
  regex: '(?:^|/)core/channels(?:/|$)',
  importNames: ['ConnectionStore'],
  message: 'ConnectionStore is for showing the connection. A domain has the state of its own stream, or CONNECTION_RESTORED (docs/frontend/architecture.md, Live data).',
};
const publicUiOnly = {
  regex: '(?:^|/)ui/(?!(?:index|symbols(?:/index)?)$).+',
  message: 'Import UI components and utilities through app/ui/index.ts, diagram symbols through app/ui/symbols/index.ts (ADR-0022).',
};

/**
 * One group of files and what they may not import. `basePath` is the workspace root: Nx runs `eslint .` inside each
 * project, and without it the globs would be read relative to that project.
 */
const restrict = (files, patterns, ignores = []) => ({
  basePath: import.meta.dirname,
  files,
  ignores,
  rules: {
    '@typescript-eslint/no-restricted-imports': [
      'error',
      {
        patterns: [
          publicDomainOnly,
          signalFormsOnly,
          ...(files[0].includes('/ui/') ? [] : [notBareFormField]),
          ...(files[0].includes('/api/') ? [] : [noHttpClient]),
          ...patterns,
        ],
      },
    ],
  },
});

const publicDomainOnly = {
  regex: '(?:^|/)domain/[^/]+/(?!index$).+',
  message: 'Import the domain public API through its index.ts (ADR-0028).',
};
const noHttpClient = {
  group: ['@angular/common/http'],
  importNames: ['HttpClient', 'httpResource'],
  message: 'Use a domain store or resource. Only domain API adapters make HTTP requests.',
};
const signalFormsOnly = {
  regex: '^@angular/forms$',
  message: 'Use Signal Forms, @angular/forms/signals: one way for every form (skill hmi-angular).',
};
const notBareFormField = {
  group: ['@angular/forms/signals'],
  importNames: ['FormField'],
  message: 'Use a directive from ui/field, which brings FormField and its accessibility (skill hmi-angular).',
};
const noModelState = {
  group: ['@angular/core'],
  allowTypeImports: true,
  message: 'Keep reactive state and DI outside model/.',
};

const features = foldersOf('feature');
const domains = foldersOf('domain');
const coreSlices = foldersOf('core');
const noPresentation = ['ui', 'layout', 'pattern', 'feature', 'tmp'].map((name) =>
  layer(name, 'Headless code cannot import presentation code'),
);

/** tmp/ holds throwaway screens (the style gallery): nothing in the product may depend on it. */
const notTmp = layer('tmp', 'Product code never imports tmp/: it is deleted when done');

/** Repeated in every group that sets `no-restricted-syntax`: a later group replaces the rule, it does not add to it. */
const notOwnClock = {
  selector: 'NewExpression[callee.name="Date"][arguments.length=0]',
  message: 'Inject NOW from core/time, or take the moment as a parameter in model/: a test gives its own time.',
};
const lazyOnlyInRoutes = {
  selector: 'ImportExpression',
  message: 'import() only in app.routes.ts: the rules about layers do not see it (ADR-0014).',
};
/** Whoever gets data only reads them: the type says so once, for every `input` and store that uses it. A local array may still be filled. */
const mutableArray = ':matches(:not(TSTypeOperator[operator="readonly"]) > TSArrayType, TSTypeReference[typeName.name=/^(Array|Map|Set)$/])';
const readonlyData = [
  {
    selector:
      ':matches(TSInterfaceBody, TSTypeAliasDeclaration > TSTypeLiteral, TSTypeAliasDeclaration > :matches(TSUnionType, TSIntersectionType) > TSTypeLiteral) > TSPropertySignature[readonly!=true][key.name!="$implicit"]',
    message: 'A field of a type is readonly. $implicit is not: Angular gives a template its new value there.',
  },
  ...[
    `TSInterfaceBody ${mutableArray}`,
    `TSTypeAliasDeclaration ${mutableArray}`,
    `PropertyDefinition > CallExpression:matches([callee.name=/^(input|model|output|signal|computed|linkedSignal)$/], [callee.object.name=/^(input|model)$/]) > TSTypeParameterInstantiation ${mutableArray}`,
  ].map((selector) => ({ selector, message: 'Write readonly T[], ReadonlyMap or ReadonlySet: whoever gets the data only reads them.' })),
];
const noEffect = {
  selector: 'ImportDeclaration[source.value="@angular/core"] ImportSpecifier[imported.name=/^(effect|afterRenderEffect)$/]',
  message: 'A screen derives with computed or linkedSignal and acts in a method; an effect is for a directive that leads out of Angular (docs/frontend/data-flow.md).',
};
const noOwnStreams = ['ImportDeclaration[source.value="rxjs"] ImportSpecifier[imported.name=/Subject$/]', 'ImportSpecifier[imported.name="toObservable"]'].map(
  (selector) => ({ selector, message: 'Presentation reads signals; a stream belongs in domain/<name>/state (docs/frontend/data-flow.md).' }),
);
const notOwnUrl = {
  selector: 'ImportDeclaration[source.value="@angular/router"] ImportSpecifier[imported.name=/^(Router|ActivatedRoute)$/]',
  message: 'Read and change the address through PAGE_URL from core/navigation; a link is a routerLink (docs/frontend/data-flow.md).',
};
const presentationSyntax = (folder, ...rules) => ({
  basePath: import.meta.dirname,
  files: [`${APP}/${folder}/**/*.ts`],
  ignores: ['**/*.spec.ts'],
  rules: { 'no-restricted-syntax': ['error', notOwnClock, lazyOnlyInRoutes, ...readonlyData, ...rules] },
});

const appBoundaries = [
  {
    basePath: import.meta.dirname,
    files: [`${APP}/**/*.ts`],
    ignores: [`${APP}/**/*.spec.ts`, `${APP}/core/time/now.ts`],
    rules: {
      'no-restricted-syntax': ['error', notOwnClock, lazyOnlyInRoutes, ...readonlyData],
      'no-restricted-properties': ['error', { object: 'Date', property: 'now', message: notOwnClock.message }],
    },
  },
  {
    // Another rule than in `restrict`: that one also holds for the specs, which are the users of testing/.
    basePath: import.meta.dirname,
    files: [`${APP}/**/*.ts`],
    ignores: ['**/*.spec.ts', '**/*.harness.ts', '**/testing/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '(?:^|/)testing(?:/|$)', message: 'Helpers for tests stay out of the application.' }] },
      ],
    },
  },
  // The app root: wires everything; features only lazily.
  restrict(
    [`${APP}/*.ts`],
    [
      layer('feature', 'A feature is loaded lazily from app.routes.ts'),
      notDomainClient,
      notZod,
      notTransport,
      notStateLibrary,
      notThirdPartyUi,
      publicUiOnly,
    ],
  ),
  restrict(
    [`${APP}/ui/**/*.ts`],
    [
      ...['core', 'domain', 'layout', 'pattern', 'feature', 'tmp'].map((name) =>
        layer(name, `ui depends on nothing but ui, not ${name}`),
      ),
      notClient,
      notZod,
      notTransport,
      notStateLibrary,
    ],
    [`${APP}/ui/index.ts`],
  ),
  restrict(
    [`${APP}/layout/**/*.ts`],
    [
      layer('pattern', 'layout depends on ui, domain and core only'),
      layer('feature', 'layout depends on ui, domain and core only'),
      publicUiOnly,
      approvedAngularUiOnly,
      notTmp,
      notClient,
      notZod,
      notTransport,
      notStateLibrary,
    ],
  ),
  restrict(
    [`${APP}/pattern/**/*.ts`],
    [
      layer('layout', 'pattern depends on ui, domain and core only'),
      layer('feature', 'pattern depends on ui, domain and core only'),
      publicUiOnly,
      notTmp,
      notClient,
      notZod,
      notTransport,
      approvedAngularUiOnly,
      notStateLibrary,
    ],
  ),
  // Features never import each other: each feature folder gets its own group.
  ...features.flatMap((name) => {
    const path = `${APP}/feature/${name}`;
    const base = [
      layer('layout', 'A feature depends on pattern, ui, domain and core'),
      publicUiOnly,
      notTmp,
      ...features
        .filter((other) => other !== name)
        .map((other) => viaFolder(other, `Features never import each other: move shared code down (ADR-0014).`)),
      notZod,
      notTransport,
      approvedAngularUiOnly,
      notStateLibrary,
    ];
    return [
      restrict([`${path}/**/*.ts`], [...base, notClient], [`${path}/**/*.spec.ts`]),
      restrict([`${path}/**/*.spec.ts`], [...base, ...answerTypesOnly]),
    ];
  }),
  // Temporary screens follow the feature rules and import no feature.
  restrict(
    [`${APP}/tmp/**/*.ts`],
    [
      layer('layout', 'A temporary screen depends on pattern, ui, domain and core'),
      publicUiOnly,
      ...features.map((name) => viaFolder(name, 'tmp/ never imports a feature: it is deleted when done.')),
      notClient,
      notZod,
      notTransport,
      approvedAngularUiOnly,
      notStateLibrary,
    ],
  ),
  ...coreSlices.flatMap((name) => {
    const path = `${APP}/core/${name}`;
    const base = [
      ...noPresentation,
      layer('domain', 'Core is independent of domain modules'),
      ...coreSlices.filter((other) => other !== name).map(publicCoreSliceOnly),
      ...(requestSlices.includes(name) ? [notChannels] : []),
      notClient,
      notZod,
      notThirdPartyUi,
    ];
    return [
      restrict([`${path}/state/**/*.ts`], [...base, notTransport]),
      restrict(
        [`${path}/**/*.ts`],
        [...base, notTransport, notStateLibrary],
        [`${path}/state/**`, ...(name === 'channels' ? [`${path}/signalr/**`] : [])],
      ),
      ...(name === 'channels' ? [restrict([`${path}/signalr/**/*.ts`], [...base, notStateLibrary])] : []),
    ];
  }),
  ...domains.flatMap((name) => {
    const path = `${APP}/domain/${name}`;
    const base = [
      ...noPresentation,
      ...domains
        .filter((other) => other !== name)
        .map((other) => viaFolder(other, 'Compose independent domains in feature or pattern.')),
      notTransport,
      notConnectionStore,
      notThirdPartyUi,
    ];
    return [
      restrict([`${path}/api/**/*.ts`], [...base, ownClientOnly(name), notStateLibrary, layer('state', 'API cannot import state')]),
      restrict([`${path}/state/**/*.ts`], [...base, notClient, notZod]),
      restrict([`${path}/**/*.ts`], [...base, notClient, notZod, notStateLibrary], [`${path}/{api,state,model}/**`]),
    ];
  }),
  // The diagram engine (ADR-0036): svg/ → scheme/ → topology/, and nothing of the app. The graph and the layout are
  // plain TypeScript.
  restrict(
    ['libs/mimic/src/topology/**/*.ts'],
    [{ regex: '^(?!\\./)', message: 'The topology knows nothing but itself (ADR-0036).' }],
  ),
  restrict(
    ['libs/mimic/src/scheme/**/*.ts'],
    [{ regex: '^(?!\\./|\\.\\./topology/)', message: 'The scheme knows only the topology (ADR-0036).' }],
  ),
  // Model files use only local imports. Parent traversal would allow dependencies on adapters or state.
  restrict(
    [`${APP}/domain/*/model/**/*.ts`],
    [{ regex: '^(?!\\./)|/\\.\\.(?:/|$)', message: 'Only local model imports are allowed.' }],
    [`${APP}/domain/*/model/**/*.spec.ts`],
  ),
  restrict(
    [`${APP}/domain/*/model/**/*.spec.ts`],
    [{ regex: '^(?!\\./|vitest$)|/\\.\\.(?:/|$)', message: 'Model tests may also import Vitest.' }],
  ),
  {
    basePath: import.meta.dirname,
    files: [`${APP}/domain/*/model/**/*.ts`],
    rules: {
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'localStorage',
        'sessionStorage',
        'fetch',
        'navigator',
        'XMLHttpRequest',
        'WebSocket',
      ],
      'no-restricted-syntax': ['error', notOwnClock, ...readonlyData, 'ImportExpression', 'TSImportType', 'TSImportEqualsDeclaration'],
    },
  },
];

export default defineConfig([
  {
    // Generated code (ADR-0015, ADR-0019) and build output are never linted.
    ignores: ['**/dist', '**/out-tsc', '**/.angular', 'libs/api/**'],
  },
  {
    files: ['**/*.ts'],
    plugins: { '@nx': nx, '@stylistic': stylistic },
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
      // No recommended set has it.
      'no-console': ['error', { allow: ['error'] }],
      '@stylistic/lines-between-class-members': [
        'error',
        { enforce: [
          { blankLine: 'always', prev: '*', next: 'method' },
          { blankLine: 'always', prev: 'method', next: 'field' },
        ] },
      ],
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: 'return' },
        { blankLine: 'always', prev: ['const', 'let'], next: ['if', 'switch', 'for'] },
      ],
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'hmi', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'hmi', style: 'kebab-case' }],
      '@angular-eslint/prefer-signals': 'error',
      '@angular-eslint/prefer-output-readonly': 'error',
      // `as` means "trust me"; a parser trusts nothing and narrows with checks. `as const` stays allowed.
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      // An Angular component or directive is a class even when its decorator holds all of it.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      // Like access modifiers in C#: every member says who may use it.
      '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'explicit' }],
      // A switch over a union (DataQuality, QualityReason, ChannelState) names every member: a new member added on the
      // server fails the lint where it is not handled. No `default` in such a switch, it would hide the new member;
      // a switch over an open type (string, number) must have one.
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { allowDefaultCaseForExhaustiveSwitch: false, requireDefaultForNonUnion: true },
      ],
      // Boundaries between projects (ADR-0020, ADR-0021): tags in each project.json.
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          // The api alias points into dist/ (ADR-0019), which Nx maps to the root project and reports as
          // "imports of apps". Who may import the client is checked by no-restricted-imports above.
          allow: ['^.*/eslint\\.config\\.mjs$', '^@scadalab/api(/.*)?$'],
          depConstraints: [
            {
              // Which layers may import Angular Aria is checked by no-restricted-imports above (ADR-0033).
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: ['type:api', 'type:mimic'],
              bannedExternalImports: ['@siemens/ix*'],
            },
            { sourceTag: 'type:api', onlyDependOnLibsWithTags: [] },
            {
              sourceTag: 'type:mimic',
              onlyDependOnLibsWithTags: [],
              bannedExternalImports: ['@microsoft/signalr', '@ngrx/*', 'zod'],
            },
          ],
        },
      ],
    },
  },
  {
    // SVG allows no custom elements: a symbol of a diagram is an attribute on <g> (ADR-0008).
    basePath: import.meta.dirname,
    files: [`${APP}/**/*.symbol.ts`],
    rules: {
      '@angular-eslint/component-selector': ['error', { type: 'attribute', prefix: 'hmi', style: 'kebab-case' }],
    },
  },
  ...appBoundaries.flatMap((config) => {
    const glob = config.files[0];
    if (!/\/(core|pattern|feature)\//.test(glob) || /\/(state|signalr)\//.test(glob)) return [config];
    const model = glob.replace('/**/*.ts', '/**/model/**/*.ts');
    const [, { patterns }] = config.rules['@typescript-eslint/no-restricted-imports'];
    return [
      { ...config, ignores: [...config.ignores, model] },
      {
        ...config,
        files: [model],
        rules: {
          '@typescript-eslint/no-restricted-imports': ['error', { patterns: [...patterns, noModelState] }],
        },
      },
    ];
  }),
  // The schema of a form stands beside the form and may use Zod; the other rules of its layer stay. After them: the last one wins.
  ...appBoundaries
    .filter(({ files: [glob] }) => /\/(layout|feature)\//.test(glob))
    .map((config) => {
      const [, { patterns }] = config.rules['@typescript-eslint/no-restricted-imports'];
      return {
        ...config,
        files: [config.files[0].replace('/**/*.ts', '/**/*-form.schema.ts')],
        rules: {
          '@typescript-eslint/no-restricted-imports': [
            'error',
            { patterns: [...patterns.filter((pattern) => pattern !== notZod), notWholeZod] },
          ],
        },
      };
    }),
  {
    basePath: import.meta.dirname,
    files: [`${APP}/app.routes.ts`],
    rules: { 'no-restricted-syntax': ['error', notOwnClock, ...readonlyData] },
  },
  {
    basePath: import.meta.dirname,
    files: ['libs/mimic/src/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: { 'no-restricted-syntax': ['error', ...readonlyData] },
  },
  presentationSyntax('feature', noEffect, ...noOwnStreams, notOwnUrl),
  presentationSyntax('layout', noEffect, ...noOwnStreams),
  presentationSyntax('pattern', ...noOwnStreams, notOwnUrl),
  {
    // model/ needs no such rule: it imports only itself.
    basePath: import.meta.dirname,
    files: [`${APP}/domain/**/*.ts`],
    ignores: [`${APP}/domain/*/model/**`, '**/*.spec.ts'],
    rules: { 'no-restricted-syntax': ['error', notOwnClock, lazyOnlyInRoutes, ...readonlyData, notOwnUrl] },
  },
  {
    // A type parameter says what it stands for: TData, TParams, not T and P.
    basePath: import.meta.dirname,
    files: [`${APP}/**/*.ts`, 'libs/mimic/src/**/*.ts'],
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'typeParameter',
          format: ['PascalCase'],
          custom: { regex: '^T[A-Z][a-z]', match: true },
        },
      ],
    },
  },
  {
    // Data from the server say their state themselves, `Loadable` in core/loadable (ADR-0041). A flag beside the data
    // brings back the guess: "empty" and "not here yet" look the same to whoever forgets to ask it.
    basePath: import.meta.dirname,
    files: [`${APP}/**/*.ts`],
    rules: {
      'id-denylist': ['error', 'hasData', 'isLoading', 'isStale', 'isLive', 'isLoaded', 'hasLoaded'],
    },
  },
  {
    basePath: import.meta.dirname,
    files: [`${APP}/{core,domain}/*/state/**/*.ts`],
    rules: {
      'no-restricted-syntax': [
        'error',
        notOwnClock,
        lazyOnlyInRoutes,
        notOwnUrl,
        ...readonlyData,
        {
          selector: 'Property[key.name="protectedState"][value.value=false]',
          message: 'Only the store may update its state (ADR-0028).',
        },
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: [`${APP}/feature/**/api/**/*.ts`],
    rules: {
      'no-restricted-syntax': ['error', { selector: 'Program', message: 'Keep API adapters in domain/ (ADR-0028).' }],
    },
  },
  {
    files: ['**/*.spec.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...['it', 'test', 'describe', 'suite'].flatMap((object) =>
          ['only', 'skip'].map((property) => ({
            object,
            property,
            message: 'Run the full suite. Remove focused or skipped tests.',
          })),
        ),
      ],
    },
  },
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
