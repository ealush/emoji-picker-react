import ts from 'typescript';

// esbuild keeps one React import per source module in a shared chunk. A
// consumer bundling React's CommonJS build with esbuild copies the whole
// namespace once per import statement, and holds every copy in memory. Leave
// each file one import per form, and rename the other bindings to the ones
// that stay.
export function mergeReactImports(code: string): string {
  const source = ts.createSourceFile('chunk.mjs', code, ts.ScriptTarget.ESNext);
  const namespaces: string[] = [];
  const defaults: string[] = [];
  const named = new Map<string, string[]>();
  const imports: ts.Statement[] = [];
  for (const statement of source.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      (statement.moduleSpecifier as ts.StringLiteral).text !== 'react' ||
      !statement.importClause
    )
      continue;
    imports.push(statement);
    const { name, namedBindings } = statement.importClause;
    if (name) defaults.push(name.text);
    if (!namedBindings) continue;
    if (ts.isNamespaceImport(namedBindings))
      namespaces.push(namedBindings.name.text);
    else
      for (const element of namedBindings.elements) {
        const imported = (element.propertyName ?? element.name).text;
        named.set(imported, [
          ...(named.get(imported) ?? []),
          element.name.text,
        ]);
      }
  }
  if (!imports.length) return code;

  const renames = new Map<string, string>();
  const keep = ([first, ...others]: string[]) => {
    for (const other of others) renames.set(other, first);
    return first;
  };
  const lines: string[] = [];
  if (namespaces.length)
    lines.push(`import * as ${keep(namespaces)} from "react";`);
  if (defaults.length) lines.push(`import ${keep(defaults)} from "react";`);
  if (named.size) {
    const specifiers = [...named].map(([name, locals]) => {
      const local = keep(locals);
      return local === name ? name : `${name} as ${local}`;
    });
    lines.push(`import { ${specifiers.join(', ')} } from "react";`);
  }

  const edits = imports.map((statement, index) => ({
    start: statement.getStart(source),
    end: statement.end,
    text: index ? '' : lines.join('\n'),
  }));
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) return;
    const to = ts.isIdentifier(node) && renames.get(node.text);
    if (to) {
      const { parent } = node as ts.Node & { parent: ts.Node };
      const isKey =
        (ts.isPropertyAccessExpression(parent) ||
          ts.isPropertyAssignment(parent) ||
          ts.isMethodDeclaration(parent) ||
          ts.isPropertyDeclaration(parent)) &&
        parent.name === node;
      // esbuild gives each binding a name of its own, so any other use is
      // of the import. A form that would need both names is not expected.
      if (
        ts.isShorthandPropertyAssignment(parent) ||
        ts.isExportSpecifier(parent) ||
        ts.isBindingElement(parent)
      )
        throw new Error(`cannot rename the React import ${node.text}`);
      if (!isKey)
        edits.push({ start: node.getStart(source), end: node.end, text: to });
    }
    ts.forEachChild(node, visit);
  };
  const withParents = (node: ts.Node) => {
    ts.forEachChild(node, (child) => {
      (child as { parent: ts.Node }).parent = node;
      withParents(child);
    });
  };
  withParents(source);
  visit(source);

  return edits
    .sort((a, b) => b.start - a.start)
    .reduce(
      (out, { start, end, text }) =>
        out.slice(0, start) + text + out.slice(end),
      code,
    );
}
