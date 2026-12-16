// Only insert whitespace at unambiguous boundaries. Leave comments and inline content alone.
function group(field) {
  if (field.type !== 'PropertyDefinition') return;
  const call = field.value?.type === 'CallExpression' ? field.value.callee : null;
  const name = call?.type === 'MemberExpression' ? call.object.name : call?.name;
  if (name === 'inject') return 'dependency';
  if (['input', 'output', 'model'].includes(name)) return 'binding';
  if (name === 'computed') return 'derived';
  return 'state';
}

export default {
  meta: {
    type: 'layout',
    fixable: 'whitespace',
    schema: [],
    messages: { separate: 'Separate logical groups with a blank line.' },
  },
  create(context) {
    const source = context.sourceCode;
    function separate(end, start) {
      if (!/^\r?\n[ \t]*$/.test(source.text.slice(end, start))) return;
      context.report({
        loc: source.getLocFromIndex(start),
        messageId: 'separate',
        fix: (fixer) => fixer.insertTextAfterRange([end, end], source.text[end] === '\r' ? '\r\n' : '\n'),
      });
    }
    function blocks(parent) {
      const nodes = parent.templateNodes ?? parent.children ?? [];
      for (let i = 1; i < nodes.length; i++) {
        const previous = nodes[i - 1];
        const current = nodes[i];
        if (previous.type === 'IfBlock' && current.type === 'IfBlock') {
          separate(previous.sourceSpan.end.offset, current.sourceSpan.start.offset);
        }
      }
    }
    return {
      ClassBody({ body }) {
        for (let i = 1; i < body.length; i++) {
          const previous = body[i - 1];
          const current = body[i];
          if (group(previous) && group(current) && group(previous) !== group(current)) {
            separate(previous.range[1], current.range[0]);
          }
        }
      },
      'Program, IfBlockBranch, ForLoopBlock, Element': blocks,
    };
  },
};
