#!/usr/bin/env node
// 站点经验匹配 - 根据用户输入匹配已知的站点模式

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PATTERNS_DIR = path.join(ROOT, 'references', 'site-patterns');

function loadSitePatterns() {
  const patterns = [];
  try {
    const files = fs.readdirSync(PATTERNS_DIR).filter(f => f.endsWith('.md'));
    for (const file of files) {
      const content = fs.readFileSync(path.join(PATTERNS_DIR, file), 'utf-8');
      const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
      if (match) {
        const frontmatter = match[1];
        const domain = frontmatter.match(/domain:\s*(.+)/)?.[1]?.trim();
        const aliases = frontmatter.match(/aliases:\s*\[([^\]]+)\]/)?.[1]
          ?.split(',')
          ?.map(s => s.trim().replace(/['"]/g, ''));
        if (domain) {
          patterns.push({
            domain,
            aliases: aliases || [],
            file: file.replace(/\.md$/, '')
          });
        }
      }
    }
  } catch {}
  return patterns;
}

function matchSite(input, patterns) {
  const lower = input.toLowerCase();
  for (const p of patterns) {
    if (lower.includes(p.domain.toLowerCase())) return p;
    for (const alias of p.aliases) {
      if (lower.includes(alias.toLowerCase())) return p;
    }
  }
  return null;
}

// --- CLI ---
const input = process.argv.slice(2).join(' ');
if (!input) {
  console.log('用法: node match-site.mjs <关键词>');
  console.log('示例: node match-site.mjs 小红书');
  process.exit(1);
}

const patterns = loadSitePatterns();
const match = matchSite(input, patterns);
if (match) {
  console.log(JSON.stringify({ matched: true, domain: match.domain, file: match.file }));
} else {
  console.log(JSON.stringify({ matched: false, patterns: patterns.length }));
}
