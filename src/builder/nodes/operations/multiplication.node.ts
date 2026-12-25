import { builderNode } from "../../node.js";
import type { ValueNode } from "../value.node.js";
import type { VariableNode } from "../variable.node.js";
import type { OperationNode } from "./common.js";
import type { MultiplicativeDatatype } from "./types/multiplicative.type.js";

export const MULTIPLICATION_KIND = "multiplication";

export type MultiplicationSide<Type extends MultiplicativeDatatype> =
  ValueNode<Type> | VariableNode<Type>;

export type MultiplicationNode<
  L extends MultiplicativeDatatype,
  R extends MultiplicativeDatatype,
> = OperationNode<
  typeof MULTIPLICATION_KIND,
  MultiplicationSide<L>,
  MultiplicationSide<R>
>;

export function multiply<
  L extends MultiplicativeDatatype,
  R extends MultiplicativeDatatype,
>(
  left: MultiplicationSide<L>,
  right: MultiplicationSide<R>,
): MultiplicationNode<L, R> {
  return builderNode({
    kind: MULTIPLICATION_KIND,
    data: { left, right },
  });
}
