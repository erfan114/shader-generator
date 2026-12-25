import { builderNode } from "../../node.js";
import type { ValueNode } from "../value.node.js";
import type { VariableNode } from "../variable.node.js";
import type { OperationNode } from "./common.js";
import type { MultiplicativeDatatype } from "./types/multiplicative.type.js";

export const DIVISION_KIND = "division";

export type DivisionSide<Type extends MultiplicativeDatatype> =
  ValueNode<Type> | VariableNode<Type>;

export type DivisionNode<
  L extends MultiplicativeDatatype,
  R extends MultiplicativeDatatype,
> = OperationNode<typeof DIVISION_KIND, DivisionSide<L>, DivisionSide<R>>;

export function divide<
  L extends MultiplicativeDatatype,
  R extends MultiplicativeDatatype,
>(left: DivisionSide<L>, right: DivisionSide<R>): DivisionNode<L, R> {
  return builderNode({
    kind: DIVISION_KIND,
    data: {
      left,
      right,
    },
  });
}
