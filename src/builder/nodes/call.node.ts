import { type BuilderNode, builderNode } from "../node.js";
import type { ArgumentNode } from "./argument.node.js";
import type {
  FunctionNode,
  FunctionNodeReturnVariant,
} from "./function.node.js";

export const CALL_KIND = "call";

export type CallNodeOptions = {
  callee: BuilderNode | string;
  args: BuilderNode[];
};

export type CallNode = BuilderNode<typeof CALL_KIND, CallNodeOptions>;

export type CallArguments<Args extends ArgumentNode[]> = {
  [K in keyof Args]: BuilderNode;
};

/**
 * Creates a function call expression node.
 *
 * The first overload preserves the argument tuple of a user-defined
 * {@link FunctionNode}. The second overload accepts a raw function name,
 * allowing calls to functions that are not represented by a builder node
 * (for example built-in GLSL functions).
 */
export function call<
  Args extends ArgumentNode[],
  Returns extends FunctionNodeReturnVariant,
>(callee: FunctionNode<Args, Returns>, ...args: CallArguments<Args>): CallNode;
export function call(name: string, ...args: BuilderNode[]): CallNode;
export function call(
  callee: FunctionNode | string,
  ...args: BuilderNode[]
): CallNode {
  return builderNode({
    kind: CALL_KIND,
    data: {
      callee: callee as BuilderNode | string,
      args,
    },
  });
}
