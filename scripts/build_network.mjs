import fs from 'node:fs';
import path from 'node:path';

const srcPath = path.resolve('src/network/guardian.network.hocon');
const outPath = path.resolve('public/guardian.network.json');
const manifestPath = path.resolve('public/agent-manifest.json');

try {
  const raw = fs.readFileSync(srcPath, 'utf-8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(raw);

  const replacements = parsed.commondefs?.replacement_strings || {};
  let serialized = JSON.stringify(parsed, null, 2);

  for (const [key, val] of Object.entries(replacements)) {
    const token = `\${${key}}`;
    serialized = serialized.split(token).join(val);
  }

  const compiled = JSON.parse(serialized);
  const errors = [];
  const warnings = [];

  if (!compiled.agents || !Array.isArray(compiled.agents) || compiled.agents.length === 0) {
    errors.push('Missing or empty "agents" array.');
  }

  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8').replace(/^\uFEFF/, ''));
    const agentNames = new Set((compiled.agents || []).map((a) => a.name));
    if (manifest.front_man && !agentNames.has(manifest.front_man)) {
      errors.push(`front_man "${manifest.front_man}" not found in network agents.`);
    }
  }

  if (errors.length > 0) {
    console.error('Network validation failed:', errors);
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(compiled, null, 2), 'utf-8');
  console.log(`Network compiled successfully -> ${outPath} (0 errors, ${warnings.length} warnings)`);
} catch (err) {
  console.error('Failed to build network:', err.message);
  process.exit(1);
}

