import { type BuilderNode, builderNode } from "../node.js";

export const EXPRESSION_STATEMENT_KIND = "expression_statement";

export type ExpressionStatementNodeOptions = {
  expression: BuilderNode;
};

export type ExpressionStatementNode = BuilderNode<
  typeof EXPRESSION_STATEMENT_KIND,
  ExpressionStatementNodeOptions
>;

/**
 * Wraps an expression node so it can be emitted as a statement.
 */
export function expressionStatement(
  expression: BuilderNode,
): ExpressionStatementNode {
  return builderNode({
    kind: EXPRESSION_STATEMENT_KIND,
    data: {
      expression,
    },
  });
}
