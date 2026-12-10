import { readdirSync, readFileSync } from 'node:fs';
import { join, posix, relative, resolve } from 'node:path';
import ts from 'typescript';

/**
 * Layer rules: dependencies point inward, and only the composition root (app.config.ts) wires
 * infrastructure in. Checked on every non-test file under src/app.
 */

const LAYERS = ['domain', 'application', 'infrastructure', 'presentation'] as const;
type Layer = (typeof LAYERS)[number];

const isLayer = (folder: string): folder is Layer => (LAYERS as readonly string[]).includes(folder);
const TEST_ONLY = ['testing', 'contracts'];

interface LayerRule {
  layers: Layer[];
  allowsPackage: (name: string) => boolean;
}

const RULES: Record<Layer, LayerRule> = {
  domain: { layers: ['domain'], allowsPackage: (name) => name === 'rxjs' },
  application: {
    layers: ['application', 'domain'],
    allowsPackage: (name) => ['@angular/core', '@angular/core/rxjs-interop', 'rxjs'].includes(name),
  },
  infrastructure: {
    layers: ['infrastructure', 'domain'],
    allowsPackage: (name) => ['@angular/core', '@angular/common/http', 'rxjs'].includes(name),
  },
  presentation: {
    layers: ['presentation', 'application', 'domain'],
    allowsPackage: (name) =>
      name !== '@angular/common/http' &&
      (name.startsWith('@angular/') || name.startsWith('primeng/') || name.startsWith('rxjs')),
  },
};

interface SourceFile {
  /** Path relative to src/app, with forward slashes. */
  path: string;
  source: string;
}

type Target = { kind: 'folder'; folder: string } | { kind: 'package'; name: string };

/** Where an import points: a folder under src/app (by alias or relative path), or an npm package. */
function targetOf(fromPath: string, specifier: string): Target {
  const alias = /^@(domain|application|infrastructure|presentation|testing|contracts)\//.exec(
    specifier,
  );
  if (alias) {
    return { kind: 'folder', folder: alias[1] };
  }
  if (specifier.startsWith('.')) {
    const resolved = posix.normalize(posix.join(posix.dirname(fromPath), specifier));
    return {
      kind: 'folder',
      folder: resolved.startsWith('..') ? '(outside src/app)' : resolved.split('/')[0],
    };
  }
  return { kind: 'package', name: specifier };
}

function findViolations(files: SourceFile[]): string[] {
  const violations: string[] = [];
  for (const file of files) {
    if (file.path.endsWith('.spec.ts')) {
      continue; // tests are composition roots of their own
    }
    const folder = file.path.includes('/') ? file.path.split('/')[0] : '(root)';
    if (folder !== '(root)' && folder !== 'testing' && !isLayer(folder)) {
      violations.push(
        `${file.path} is in '${folder}', which is not a layer: move it into one, or add the layer here`,
      );
      continue;
    }
    const imports = ts.preProcessFile(file.source, true, true).importedFiles.map((i) => i.fileName);

    for (const specifier of imports) {
      const target = targetOf(file.path, specifier);
      const report = (why: string) =>
        violations.push(`${file.path} imports '${specifier}': ${why}`);

      if (target.kind === 'folder' && TEST_ONLY.includes(target.folder)) {
        report('test-only code, allowed in *.spec.ts only');
        continue;
      }
      if (folder === '(root)') {
        if (
          target.kind === 'folder' &&
          target.folder === 'infrastructure' &&
          file.path !== 'app.config.ts'
        ) {
          report('only app.config.ts (the composition root) may import infrastructure');
        }
        continue;
      }
      if (folder === 'testing') {
        continue;
      }

      const rule = RULES[folder];
      if (target.kind === 'package') {
        if (!rule.allowsPackage(target.name)) {
          report(`package not allowed in ${folder}`);
        }
      } else if (target.folder !== folder && specifier.startsWith('.')) {
        report(`a relative path into another layer; use the @${target.folder}/ alias`);
      } else if (!isLayer(target.folder) || !rule.layers.includes(target.folder)) {
        report(`${folder} must not depend on ${target.folder}`);
      }
    }
  }
  return violations;
}

function readAppFiles(): SourceFile[] {
  const appRoot = resolve(process.cwd(), 'src/app');
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? walk(join(dir, entry.name))
        : entry.name.endsWith('.ts')
          ? [join(dir, entry.name)]
          : [],
    );
  return walk(appRoot).map((file) => ({
    path: relative(appRoot, file).split('\\').join('/'),
    source: readFileSync(file, 'utf8'),
  }));
}

describe('architecture', () => {
  it('every file under src/app follows the layer rules', () => {
    const files = readAppFiles();
    expect(files.some((f) => f.path.startsWith('domain/'))).toBe(true);
    expect(findViolations(files)).toEqual([]);
  });

  describe('the rule checker itself', () => {
    const check = (path: string, source: string) => findViolations([{ path, source }]);

    it('reports Angular or another layer in the domain', () => {
      expect(check('domain/a.ts', "import { inject } from '@angular/core';")).toHaveLength(1);
      expect(check('domain/a.ts', "import { X } from '@application/x';")).toHaveLength(1);
      expect(check('domain/a.ts', "import { Observable } from 'rxjs';")).toEqual([]);
    });

    it('reports HttpClient or infrastructure in application and presentation, by alias or relative path', () => {
      expect(
        check('application/a.ts', "import { HttpClient } from '@angular/common/http';"),
      ).toHaveLength(1);
      expect(
        check('presentation/a/b.ts', "import { HttpClient } from '@angular/common/http';"),
      ).toHaveLength(1);
      expect(check('presentation/a/b.ts', "import { X } from '@infrastructure/x';")).toHaveLength(
        1,
      );
      expect(
        check('presentation/a/b.ts', "import { X } from '../../infrastructure/x';"),
      ).toHaveLength(1);
      expect(check('presentation/a/b.ts', "import { Button } from 'primeng/button';")).toEqual([]);
    });

    it('lets only app.config.ts import infrastructure, and only tests import test code', () => {
      expect(check('app.config.ts', "import { X } from '@infrastructure/x';")).toEqual([]);
      expect(check('app.ts', "import { X } from '@infrastructure/x';")).toHaveLength(1);
      expect(check('application/a.ts', "import { X } from '@testing/x';")).toHaveLength(1);
      expect(check('domain/a.ts', "import x from '@contracts/x.json';")).toHaveLength(1);
      expect(check('domain/a.spec.ts', "import x from '@contracts/x.json';")).toEqual([]);
    });

    it('reports a folder that is not a layer instead of crashing on it', () => {
      expect(check('shared/b.ts', 'export const two = 2;')).toHaveLength(1);
      expect(check('shared/a.ts', "import { X } from '@domain/x';")).toEqual([
        "shared/a.ts is in 'shared', which is not a layer: move it into one, or add the layer here",
      ]);
    });

    it('reports a layer reading files outside src/app, such as the environment', () => {
      expect(
        check(
          'infrastructure/a.ts',
          "import { environment } from '../../environments/environment';",
        ),
      ).toHaveLength(1);
    });
  });
});
