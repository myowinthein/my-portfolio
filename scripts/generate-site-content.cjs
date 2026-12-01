const fs = require('node:fs');
const path = require('node:path');
const MarkdownIt = require('markdown-it');
const profile = require('../src/config/profile.cjs');

const root = path.resolve(__dirname, '..');
const templates = path.join(root, 'src/content/templates');
const legalPages = ['privacy-policy', 'cookie-policy', 'terms'];
const artifacts = [
  ['README.md', 'markdown'],
  ['public/favicon.svg', 'html'],
  ...legalPages.map(slug => [`public/legal/${slug}/index.html`, 'legal', slug]),
  ['.github/ISSUE_TEMPLATE/01-bug.yml', 'text'],
];
const markdown = new MarkdownIt();
const externalRel = 'noopener noreferrer nofollow';
const externalIcon = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 3h7v7M10 14 21 3M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5" /></svg>';

markdown.renderer.rules.link_open = (tokens, index, options, _env, renderer) => {
  const link = tokens[index];
  if (/^https?:\/\//i.test(link.attrGet('href') ?? '')) link.attrSet('rel', externalRel);
  return renderer.renderToken(tokens, index, options);
};
markdown.renderer.rules.link_close = (tokens, index, options, _env, renderer) => {
  const link = tokens.slice(0, index).findLast(token => token.type === 'link_open');
  const icon = link?.attrGet('rel') === externalRel ? ` ${externalIcon}` : '';
  return icon + renderer.renderToken(tokens, index, options);
};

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

function renderLegalPage(layout, slug, values) {
  const source = `legal/${slug}.md`;
  const template = fs.readFileSync(path.join(templates, source), 'utf8');
  const document = renderTemplate(template, values, 'markdown');
  const title = /^# ([^\r\n]+)/.exec(document)?.[1];
  if (!title) throw new Error(`Expected a top-level heading in ${source}`);

  const tokens = markdown.parse(document, {});
  const sections = [];
  const ids = new Set();
  tokens.forEach((token, index) => {
    if (token.type !== 'heading_open' || token.tag !== 'h2') return;
    const label = (tokens[index + 1].children ?? [])
      .map(child => child.type === 'softbreak' ? ' ' : child.content).join('');
    const base = label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';
    let id = base;
    for (let suffix = 2; ids.has(id); suffix++) id = `${base}-${suffix}`;
    ids.add(id);
    token.attrSet('id', id);
    token.attrSet('tabindex', '-1');
    sections.push({ id, label });
  });
  const links = sections.map(({ id, label }) => (
    `<a href="#${id}">${markdown.utils.escapeHtml(label)}</a>`
  )).join('\n');
  const firstSection = tokens.findIndex(token => token.type === 'heading_open' && token.tag === 'h2');
  const mobileContents = `<details class="legal-mobile-contents"><summary>On this page</summary><nav aria-label="Document sections">${links}</nav></details>`;
  const renderTokens = list => markdown.renderer.render(list, markdown.options, {}).trimEnd();

  return renderTemplate(layout, {
    source: `src/content/templates/${source}`,
    title: markdown.utils.escapeHtml(title),
    contents: `<aside class="legal-contents" aria-label="On this page"><p>On this page</p><nav aria-label="Document sections">${links}</nav></aside>`,
    body: firstSection < 0 ? renderTokens(tokens)
      : `${renderTokens(tokens.slice(0, firstSection))}\n${mobileContents}\n${renderTokens(tokens.slice(firstSection))}`,
  }, 'text');
}

function renderArtifacts(values = profile) {
  const legalLayout = fs.readFileSync(path.join(templates, 'legal/page.html'), 'utf8');
  return artifacts.map(([file, format, slug]) => {
    if (format === 'legal') return { file, content: renderLegalPage(legalLayout, slug, values) };
    const template = fs.readFileSync(path.join(templates, file), 'utf8');
    return { file, content: renderTemplate(template, values, format) };
  });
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
