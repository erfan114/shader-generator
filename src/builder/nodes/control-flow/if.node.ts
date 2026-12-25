import type { BooleanExpression } from "../logical/common.js";
import type { ControlFlowBody } from "./common.js";
import { builderNode, type BuilderNode } from "@/builder/node.js";

export const IF_KIND = "if";

/**
 * A single `else if` branch of a conditional statement.
 */
export type ElseIfBranch = {
  /**
   * Boolean expression that determines whether this branch is executed.
   */
  expression: BooleanExpression;

  /**
   * Generator containing the statements executed when the expression
   * evaluates to `true`.
   */
  body: ControlFlowBody;
};

/**
 * Options used to construct a GLSL `if` statement.
 *
 * Additional branches can also be chained with `.elseIf_()` and `.else_()`.
 *
 * @example
 * ```ts
 * if_({
 *   expression: eq(left, right),
 *   body: function* () {
 *     // statements executed when the expression is true
 *   },
 * })
 *   .elseIf_(gt(left, right), function* () {
 *     // statements executed when the else-if expression is true
 *   })
 *   .else_(function* () {
 *     // statements executed when no condition is true
 *   });
 * ```
 */
export type IfNodeOptions = {
  /**
   * Boolean expression that determines whether the body is executed.
   *
   * The body is executed when the expression evaluates to `true`.
   */
  expression: BooleanExpression;

  /**
   * Generator containing the statements executed when the expression
   * evaluates to `true`.
   */
  body: ControlFlowBody;

  /**
   * Optional `else if` branches evaluated in order when the initial
   * condition is false.
   */
  elseIfs?: ElseIfBranch[];

  /**
   * Optional generator containing the statements executed when the initial
   * condition and all `else if` branches evaluate to `false`.
   */
  elseBody?: ControlFlowBody;
};

export type IfNodeMethods = {
  /**
   * Adds an `else if` branch to the conditional.
   *
   * Accepts either an `ElseIfBranch` object or a condition and body pair.
   */
  elseIf_: {
    (branch: ElseIfBranch): IfNode;
    (expression: BooleanExpression, body: ControlFlowBody): IfNode;
  };

  /**
   * Sets the `else` branch of the conditional.
   */
  else_: (body: ControlFlowBody) => IfNode;
};

/**
 * A typed builder node representing a GLSL `if` statement.
 *
 * The node itself does not produce a value. It represents conditional
 * control flow and can be yielded from a builder generator.
 *
 * @example
 * ```ts
 * yield* if_({
 *   expression: eq(left, right),
 *   body: function* () {
 *     // statements executed when the condition is true
 *   },
 * })
 *   .elseIf_(gt(left, right), function* () {
 *     // statements executed when the else-if condition is true
 *   })
 *   .else_(function* () {
 *     // statements executed when no condition is true
 *   });
 * ```
 */
export type IfNode = BuilderNode<
  typeof IF_KIND,
  IfNodeOptions,
  IfNodeMethods
>;

/**
 * Creates a typed builder node representing a GLSL `if` statement.
 *
 * Chain `.elseIf_()` to add `else if` branches and `.else_()` to add an
 * `else` branch.
 *
 * @param options - Configuration for the `if` statement.
 * @returns A typed `if` statement node that can be yielded from a
 * builder generator.
 *
 * @example
 * ```ts
 * const condition = eq(
 *   value({
 *     type: DATATYPE.INT,
 *     data: 1,
 *   }),
 *   value({
 *     type: DATATYPE.INT,
 *     data: 1,
 *   }),
 * );
 *
 * yield* if_({
 *   expression: condition,
 *   body: function* () {
 *     // statements executed when condition is true
 *   },
 * })
 *   .elseIf_(otherCondition, function* () {
 *     // statements executed when otherCondition is true
 *   })
 *   .else_(function* () {
 *     // statements executed when no condition is true
 *   });
 * ```
 */
export function if_(options: IfNodeOptions): IfNode {
  const create = (data: IfNodeOptions): IfNode => {
    return builderNode<typeof IF_KIND, IfNodeOptions, IfNodeMethods>({
      kind: IF_KIND,
      data,

      elseIf_: (
        expressionOrBranch: BooleanExpression | ElseIfBranch,
        body?: ControlFlowBody,
      ): IfNode => {
        const branch: ElseIfBranch =
          body === undefined
            ? (expressionOrBranch as ElseIfBranch)
            : {
                expression: expressionOrBranch as BooleanExpression,
                body,
              };

        return create({
          ...data,
          elseIfs: [...(data.elseIfs ?? []), branch],
        });
      },

      else_: (body) => {
        return create({
          ...data,
          elseBody: body,
        });
      },
    });
  };

  return create(options);
}
