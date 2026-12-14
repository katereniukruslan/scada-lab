// @ts-check
// The strictest sets of typescript-eslint and angular-eslint, plus the rules of docs/frontend-architecture.md,
// "Code style". No eslint-disable: if a rule is in the way, we discuss the rule.
// Dependency boundaries between folders (eslint-plugin-boundaries) come in a later step.
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = defineConfig([
    {
        files: ['**/*.ts'],
        extends: [
            eslint.configs.recommended,
            tseslint.configs.strictTypeChecked,
            tseslint.configs.stylisticTypeChecked,
            angular.configs.tsRecommended,
        ],
        languageOptions: {
            parserOptions: {
                project: ['./tsconfig.app.json', './tsconfig.spec.json'],
                tsconfigRootDir: __dirname,
            },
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
        },
    },
    {
        files: ['**/*.html'],
        extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
        rules: {
            '@angular-eslint/template/no-any': 'error',
            '@angular-eslint/template/prefer-control-flow': 'error',
        },
    },
]);
