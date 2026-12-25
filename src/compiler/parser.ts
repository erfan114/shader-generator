import type { InputNode } from "@/builder/nodes/input.node.js";
import type { CompilerContext } from "./context.js";
import type { OutputNode } from "@/builder/nodes/output.node.js";
import type { UniformNode } from "@/builder/nodes/uniform.node.js";
import type { FunctionNode } from "@/builder/nodes/function.node.js";
import type { VariableNode } from "@/builder/nodes/variable.node.js";
import type { DoNode } from "@/builder/nodes/control-flow/do.node.js";
import type { ForNode } from "@/builder/nodes/control-flow/for.node.js";
import type { IfNode } from "@/builder/nodes/control-flow/if.node.js";
import type { SwitchNode } from "@/builder/nodes/control-flow/switch.node.js";
import type { WhileNode } from "@/builder/nodes/control-flow/while.node.js";
import type { BreakNode } from "@/builder/nodes/jump/break.node.js";
import type { ContinueNode } from "@/builder/nodes/jump/continue.node.js";
import type { DiscardNode } from "@/builder/nodes/jump/discard.node.js";
import type { ReturnNode } from "@/builder/nodes/jump/return.node.js";
import type { ScopeNode } from "@/builder/nodes/scope.node.js";
import type { BuilderNode } from "@/builder/node.js";
import type { SourceEmitterRequests } from "./emitter.js";
import type { Dependent } from "./dependency.js";
import type { AdditionNode } from "@/builder/nodes/operations/addition.node.js";
import type { SubtractionNode } from "@/builder/nodes/operations/subtraction.node.js";
import type { MultiplicationNode } from "@/builder/nodes/operations/multiplication.node.js";
import type { DivisionNode } from "@/builder/nodes/operations/division.node.js";
import type { ModulusNode } from "@/builder/nodes/operations/modulus.node.js";
import type { AndNode } from "@/builder/nodes/logical/and.node.js";
import type { OrNode } from "@/builder/nodes/logical/or.node.js";
import type { NotNode } from "@/builder/nodes/logical/not.node.js";
import type { EqNode } from "@/builder/nodes/comparison/eq.node.js";
import type { NeqNode } from "@/builder/nodes/comparison/neq.node.js";
import type { LtNode } from "@/builder/nodes/comparison/lt.node.js";
import type { LteNode } from "@/builder/nodes/comparison/lte.node.js";
import type { GtNode } from "@/builder/nodes/comparison/gt.node.js";
import type { GteNode } from "@/builder/nodes/comparison/gte.node.js";
import type { ValueNode } from "@/builder/nodes/value.node.js";
import type { AssignmentNode } from "@/builder/nodes/assignment.node.js";

type ParserFieldsMap = {
  input: InputNode;
  output: OutputNode;
  uniform: UniformNode;
  function: FunctionNode;
  variable: VariableNode;
  do: DoNode;
  for: ForNode;
  if: IfNode;
  switch: SwitchNode;
  while: WhileNode;
  break: BreakNode;
  continue: ContinueNode;
  discard: DiscardNode;
  return: ReturnNode;
  scope: ScopeNode;
  addition: AdditionNode;
  subtraction: SubtractionNode;
  multiplication: MultiplicationNode;
  division: DivisionNode;
  modulus: ModulusNode;
  and: AndNode;
  or: OrNode;
  not: NotNode;
  eq: EqNode;
  neq: NeqNode;
  lt: LtNode;
  lte: LteNode;
  gt: GtNode;
  gte: GteNode;
  value: ValueNode;
  assignment: AssignmentNode;
};

export type ParserFunctionReturn = Dependent<{
  request: SourceEmitterRequests;
}>;

export type ParserFunction<T extends BuilderNode> = (
  context: CompilerContext,
  node: T,
) => ParserFunctionReturn;

export type Parser = {
  [key in keyof ParserFieldsMap]: ParserFunction<ParserFieldsMap[key]>;
};
