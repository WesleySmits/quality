import path from 'node:path';
import type { AtRule, Declaration, Node } from 'postcss';
import stylelint from 'stylelint';

interface LayerOptions {
  allowedLayers: string[];
  imports?: string[];
  important?: { selector: string; property: string }[];
  orderFile: string;
  order: string;
}

const ruleName = 'wesley/css-layers';
const messages = stylelint.utils.ruleMessages(ruleName, {
  rejected: (reason: string) => reason,
});

function isAtRule(node: Node): node is AtRule {
  return node.type === 'atrule';
}

function enclosingLayer(node: Node): AtRule | undefined {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (isAtRule(parent) && parent.name.toLowerCase() === 'layer') {
      return parent;
    }
  }

  return undefined;
}

function layerNameIssue(name: string, options: LayerOptions): string | undefined {
  return options.allowedLayers.includes(name) ? undefined : 'Use a named layer assigned to this stylesheet.';
}

function layerIssue(node: AtRule, options: LayerOptions): string | undefined {
  if (node.parent?.type !== 'root') {
    return 'Declare layers at the stylesheet root; nested layers are not allowed.';
  }

  if (!node.nodes) {
    return 'Declare layer order only in the canonical order stylesheet.';
  }

  return layerNameIssue(node.params.trim(), options);
}

function importIssue(node: AtRule, options: LayerOptions): string | undefined {
  const source = /^(['"])([^'"]+)\1$/.exec(node.params)?.[2];
  if (source === undefined || !options.imports?.includes(source)) {
    return 'Import only explicitly approved, already-layered stylesheets.';
  }

  return undefined;
}

function atRuleIssue(node: AtRule, options: LayerOptions): string | undefined {
  const name = node.name.toLowerCase();
  if (name === 'layer') {
    return layerIssue(node, options);
  }

  if (name === 'import') {
    return importIssue(node, options);
  }

  if (!enclosingLayer(node)) {
    return 'Place at-rules, including keyframes and descriptors, inside their owning layer.';
  }

  return undefined;
}

function importantAllowed(node: Declaration, options: LayerOptions): boolean | undefined {
  return options.important?.some(
    ({ selector, property }) =>
      node.parent?.type === 'rule' && node.parent.selector === selector && node.prop === property,
  );
}

function reportIssue(node: Node, result: stylelint.PostcssResult, reason: string | undefined): void {
  if (reason) {
    stylelint.utils.report({ node, result, ruleName, message: messages.rejected(reason) });
  }
}

const rule: stylelint.Rule<LayerOptions, undefined, typeof messages> = (options) => (root, result) => {
  const isOrderFile = path.resolve(root.source?.input.file ?? '') === options.orderFile;
  if (isOrderFile) {
    reportIssue(
      root,
      result,
      root.toString().trim() === options.order ? undefined : 'Keep only the canonical layer order.',
    );

    return;
  }

  root.walkAtRules((node) => {
    reportIssue(node, result, atRuleIssue(node, options));
  });
  root.walkDecls((node) => {
    if (node.important && !importantAllowed(node, options)) {
      reportIssue(node, result, 'Use layer precedence instead of !important.');
    }
  });
};

rule.ruleName = ruleName;
rule.messages = messages;

export default stylelint.createPlugin(ruleName, rule);
