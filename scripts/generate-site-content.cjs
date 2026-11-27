const fs = require('node:fs');
const path = require('node:path');
const profile = require('../src/config/profile.cjs');

const root = path.resolve(__dirname, '..');
const artifacts = [
  ['README.md', 'markdown'],
  ['public/favicon.svg', 'html'],
  ['public/legal/privacy-policy/index.html', 'html'],
  ['public/legal/terms/index.html', 'html'],
  ['public/legal/cookie-policy/index.html', 'html'],
  ['.github/ISSUE_TEMPLATE/01-bug.yml', 'text'],
];

function renderTemplate(template, values, format) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(values, key) || typeof values[key] !== 'string') {
      throw new Error(`Unknown or non-text template value: ${key}`);
    }
    const value = values[key];
    if (format === 'html') {
      return value.replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      })[character]);
    }
    if (format === 'markdown' && !/^https?:\/\//.test(value)) {
      return value.replace(/[\\`*_{}\[\]<>|]/g, '\\$&');
    }
    return value;
  });
}

function renderArtifacts(values = profile) {
  return artifacts.map(([file, format]) => ({
    file,
    content: renderTemplate(
      fs.readFileSync(path.join(root, 'src/content/templates', file), 'utf8'),
      values,
      format,
    ),
  }));
}

function generate({ check = false } = {}) {
  // Render every input before writing; a bad placeholder cannot cause a partial update.
  const outputs = renderArtifacts();
  const stale = outputs.filter(({ file, content }) => (
    !fs.existsSync(path.join(root, file)) || fs.readFileSync(path.join(root, file), 'utf8') !== content
  ));
  if (check) {
    if (stale.length) throw new Error(`Stale generated content: ${stale.map(({ file }) => file).join(', ')}. Run npm run generate:content.`);
    return;
  }
  for (const { file, content } of stale) {
    fs.writeFileSync(path.join(root, file), content);
    process.stdout.write(`Generated ${file}\n`);
  }
}

if (require.main === module) {
  try {
    generate({ check: process.argv.includes('--check') });
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { renderTemplate, renderArtifacts, generate };
