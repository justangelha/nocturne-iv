export default [
  {ignores:['dist/**','node_modules/**','test-results/**','playwright-report/**']},
  {
    files:['**/*.mjs','scripts/*.js'],
    languageOptions:{ecmaVersion:2022,sourceType:'module'},
    rules:{
      'no-unreachable':'error',
      'no-unused-vars':['error',{args:'none',caughtErrors:'none',varsIgnorePattern:'^__'}],
      'no-constant-binary-expression':'error',
      'no-duplicate-case':'error',
      'no-unsafe-finally':'error',
      'no-dupe-keys':'error',
      'no-unexpected-multiline':'error'
    }
  }
];