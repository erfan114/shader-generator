import { builderNode } from "../../node.js";
import type { ValueNode } from "../value.node.js";
import type { VariableNode } from "../variable.node.js";
import type { OperationNode } from "./common.js";
import type { AdditiveDatatype } from "./types/additive.type.js";

export const SUBTRACTION_KIND = "subtraction";

export type SubtractionSide<Type extends AdditiveDatatype> =
  ValueNode<Type> | VariableNode<Type>;

export type SubtractionNode<
  L extends AdditiveDatatype,
  R extends AdditiveDatatype,
> = OperationNode<
  typeof SUBTRACTION_KIND,
  SubtractionSide<L>,
  SubtractionSide<R>
>;

export function subtract<
  L extends AdditiveDatatype,
  R extends AdditiveDatatype,
>(
  left: SubtractionSide<L>,
  right: SubtractionSide<R>,
): SubtractionNode<L, R> {
  return builderNode({
    kind: SUBTRACTION_KIND,
    data: {
      left,
      right,
    },
  });
}
