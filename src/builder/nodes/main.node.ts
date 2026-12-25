import {
  fn,
  type FunctionBody,
  type FunctionDefinitionGenerator,
  type FunctionNode,
  isFunctionNode,
} from "./function.node.js";
import type { ValueDatatype } from "./value.node.js";
import { hasName } from "../helpers/node.helper.js";

export type MainNodeReturnVariant = ValueDatatype | null;

export type MainNode<Returns extends MainNodeReturnVariant = null> =
  FunctionNode<[], Returns>;

export function main<Returns extends MainNodeReturnVariant>(
  definitionGenerator: FunctionDefinitionGenerator<[], Returns>,
  body: FunctionBody<[], NoInfer<Returns>>,
): MainNode<Returns> {
  return fn<[], Returns>(definitionGenerator, body);
}

export function isMainNode(node: unknown): node is MainNode {
  return (
    isFunctionNode(node) &&
    node.data.args.length === 0 &&
    !hasName(node)
  );
}
