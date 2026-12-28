import { createHash } from 'node:crypto';
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  existsSync,
  realpathSync,
  mkdirSync,
  copyFileSync,
  statSync,
} from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { loadAndVerifyLessonPackage } from '../src/lib/lessonLoader.ts';

const hash = (data: Buffer | string) =>
  createHash('sha256').update(data).digest('hex');
const json = (path: string) =>
  JSON.parse(readFileSync('lessons/reference/' + path + '.json', 'utf8'));
let packs = 0,
  expected = 0,
  found = 0;
if (existsSync('public/clips'))
  throw Error(
    'Keep recordings outside public. Only approved recordings are copied to dist/clips.',
  );
const root = resolve(process.env.AUDIO_ROOT || 'lessons/audio');
for (const id of [
  'reflex_arc',
  'human_blood_circulation',
  'position_time_graph',
]) {
  for (const lang of ['en', 'ta']) {
    const graph = json(id + '.graph'),
      pack = json(id + '.' + lang);
    if (
      graph.diagram_id !== id ||
      pack.language !== lang ||
      !(
        await loadAndVerifyLessonPackage(graph, pack, { allowDevDrafts: false })
      ).ok
    )
      continue;
    packs++;
    for (const item of [
      pack.overview,
      ...Object.values(pack.parts),
      ...Object.values(pack.links),
      ...pack.quiz,
    ]) {
      expected++;
      const file = item.audio_file;
      if (!file || !existsSync(resolve(root, file))) continue;
      const src = realpathSync(resolve(root, file));
      const realRoot = realpathSync(root);
      const rel = relative(realRoot, src);
      if (!rel || rel.startsWith('..') || isAbsolute(rel))
        throw Error('Invalid audio source');
      const stats = statSync(src);
      if (!stats.isFile() || !stats.size) continue;
      const dest = 'dist/clips/' + file;
      mkdirSync(dirname(dest), { recursive: true });
      copyFileSync(src, dest);
      found++;
    }
  }
}
const complete = packs === 6 && expected > 0 && expected === found;
const files = readdirSync('dist', { recursive: true, encoding: 'utf8' })
  .filter(
    (p) =>
      statSync('dist/' + p).isFile() &&
      !['sw.js', 'offline-manifest.json'].includes(p),
  )
  .sort()
  .map((p) => ({
    url: '/' + p.split(sep).join('/'),
    sha256: hash(readFileSync('dist/' + p)),
  }));
const manifest = JSON.stringify(
  { complete, packs, expected, found, files },
  null,
  2,
);
writeFileSync('dist/offline-manifest.json', manifest);
writeFileSync(
  'dist/sw.js',
  readFileSync('scripts/worker.js', 'utf8').replace(
    '__DIGEST__',
    hash(manifest),
  ),
);
console.log({ complete, packs, expected, found });
if (process.argv.includes('--release') && !complete)
  throw Error(
    'Student release requires six approved packs and every recording',
  );
