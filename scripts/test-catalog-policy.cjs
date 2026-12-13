// Run: node scripts/test-catalog-policy.cjs /path/to/arasaac-snapshots
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
// Compile only the two pure policy modules, without React Native or Expo.
const modules = new Map();
function load(name) {
  if (modules.has(name)) return modules.get(name).exports;
  const file = path.join(__dirname, '..', 'src', name + '.ts');
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  modules.set(name, module);
  new Function('require', 'module', 'exports', js)(s => load(s.replace('./', '')), module, module.exports);
  return module.exports;
}
const { isAllowedEntry, isAllowedLabel } = load('catalogPolicy');
const { approvedId, reviewedThrough } = load('catalogApproved');
assert.equal(approvedId(38819), false);
assert.equal(approvedId(2330), false);
assert.equal(approvedId(2617), true);
assert.equal(approvedId(99999999), false);
assert.equal(isAllowedLabel('take a shit', 'en'), false);
assert.equal(isAllowedLabel('defecate', 'en'), true);
assert.equal(isAllowedLabel('wipe my ass', 'en'), false);
assert.equal(isAllowedLabel('wipe your bottom', 'en'), true);
assert.equal(isAllowedLabel('dumb', 'en'), false);
assert.equal(isAllowedLabel('donkey', 'en'), true);
assert.equal(isAllowedLabel('prick the finger', 'en'), true);
assert.equal(isAllowedLabel('chier', 'fr'), false);
assert.equal(isAllowedLabel('limpar o cu', 'pt'), false);
assert.equal(isAllowedLabel('computadora', 'es'), true);
assert.equal(isAllowedLabel('ayuda', 'es'), true);
const entry = {_id: 2617, sex: false, violence: false, tags: ['communication'], lastUpdated: reviewedThrough};
assert.equal(isAllowedEntry(entry), true);
for (const patch of [{ sex: true }, { violence: true }, { sex: undefined }, { tags: ['drugs'] },
  { categories: ['gambling'] }, { lastUpdated: '2099-01-01' }, { tags: [] }, { lastUpdated: undefined },
  { _id: 38819 }, { _id: 2330 }, { _id: 99999999 }]) {
  assert.equal(isAllowedEntry({ ...entry, ...patch }), false);
}
const directory = process.argv[2];
if (directory) for (const language of ['es','en','fr','pt']) {
  const entries = JSON.parse(fs.readFileSync(path.join(directory, 'arasaac-' + language + '.json')));
  const approved = entries.filter(isAllowedEntry);
  const withLabels = approved.filter(e => e.keywords.some(k => isAllowedLabel(k.keyword, language)));
  assert.equal(approved.length, 13675);
  assert(withLabels.length > 13000);
  assert(!withLabels.some(e => e._id === 38819 || e._id === 2330));
  for (const id of [2617, 5526, 12252, 2248, 2349]) assert(withLabels.some(e => e._id === id));
  console.log(language, 'allowed', approved.length, 'with appropriate labels', withLabels.length,
    'removed aliases', approved.flatMap(e => e.keywords).filter(k => !isAllowedLabel(k.keyword, language)).length);
}
console.log('Catalog policy tests passed.');
