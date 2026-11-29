import path from 'node:path';
import stylelint from 'stylelint';
const ruleName = 'wesley/css-layers';
const messages = stylelint.utils.ruleMessages(ruleName, {
    rejected: (reason) => reason,
});
function isAtRule(node) {
    return node.type === 'atrule';
}
function enclosingLayer(node) {
    for (let parent = node.parent; parent; parent = parent.parent) {
        if (isAtRule(parent) && parent.name.toLowerCase() === 'layer') {
            return parent;
        }
    }
    return undefined;
}
function layerNameIssue(name, options) {
    return options.allowedLayers.includes(name) ? undefined : 'Use a named layer assigned to this stylesheet.';
}
function layerIssue(node, options) {
    if (node.parent?.type !== 'root') {
        return 'Declare layers at the stylesheet root; nested layers are not allowed.';
    }
    if (!node.nodes) {
        return 'Declare layer order only in the canonical order stylesheet.';
    }
    return layerNameIssue(node.params.trim(), options);
}
function importIssue(node, options) {
    const source = /^(['"])([^'"]+)\1$/.exec(node.params)?.[2];
    if (source === undefined || !options.imports?.includes(source)) {
        return 'Import only explicitly approved, already-layered stylesheets.';
    }
    return undefined;
}
function atRuleIssue(node, options) {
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
function importantAllowed(node, options) {
    return options.important?.some(({ selector, property }) => node.parent?.type === 'rule' && node.parent.selector === selector && node.prop === property);
}
function reportIssue(node, result, reason) {
    if (reason) {
        stylelint.utils.report({ node, result, ruleName, message: messages.rejected(reason) });
    }
}
const rule = (options) => (root, result) => {
    const isOrderFile = path.resolve(root.source?.input.file ?? '') === options.orderFile;
    if (isOrderFile) {
        reportIssue(root, result, root.toString().trim() === options.order ? undefined : 'Keep only the canonical layer order.');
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
