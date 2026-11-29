import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';

import type { TypedRule } from './rule.types.ts';
/**
 * The JSX and expression node fields this rule reads.
 */

// A root-relative (not protocol-relative) or ./ ../ path whose last segment has
// no file extension, so `/files/report.pdf` remains a plain anchor.
const internalRoute = /^(?:\/(?!\/)|\.\.?\/)(?:[^?#]*\/)?[^/?#.]*(?:[?#].*)?$/;

function templateHref(value: TSESTree.TemplateLiteral): string | undefined {
  return value.expressions.length === 0 ? (value.quasis[0]?.value.cooked ?? undefined) : undefined;
}

/**
 * The string an `href` value holds when it is static: a literal, an expression
 * container around one, or a template literal without expressions.
 */
function staticHref(
  value: TSESTree.JSXAttribute['value'] | TSESTree.Expression | TSESTree.JSXEmptyExpression | undefined,
): string | undefined {
  if (value?.type === AST_NODE_TYPES.JSXExpressionContainer) {
    return staticHref(value.expression);
  }

  if (value?.type === AST_NODE_TYPES.TemplateLiteral) {
    return templateHref(value);
  }

  return value?.type === AST_NODE_TYPES.Literal && typeof value.value === 'string' ? value.value : undefined;
}

/**
 * Application code navigates within the app through TanStack Router's typed
 * `<Link to>`. A raw `<a>` remains valid for external, hash, file and
 * `download` targets, and for dynamic values that lint cannot classify.
 */
export const internalAnchor: TypedRule<'route'> = {
  meta: {
    type: 'problem',
    docs: { description: 'Use typed router links for literal internal routes' },
    messages: {
      route: 'Navigate to {{href}} with <Link to> from @tanstack/react-router so the route is type-checked.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== AST_NODE_TYPES.JSXIdentifier || node.name.name !== 'a') {
          return;
        }

        const attributes = node.attributes.filter(
          (attribute): attribute is TSESTree.JSXAttribute => attribute.type === AST_NODE_TYPES.JSXAttribute,
        );
        if (attributes.some(({ name }) => name.name === 'download')) {
          return;
        }

        const href = staticHref(attributes.find(({ name }) => name.name === 'href')?.value);
        if (href !== undefined && internalRoute.test(href)) {
          context.report({ node, messageId: 'route', data: { href } });
        }
      },
    };
  },
};
