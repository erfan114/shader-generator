import type { ArgumentNode } from "@/builder/nodes/argument.node.js";
import type {
  FunctionNode,
  FunctionNodeReturnVariant,
} from "@/builder/nodes/function.node.js";
import type {
  ScopeBodyYield,
  ScopeGenerator,
} from "@/builder/nodes/scope.node.js";

export function createFunctionHeader(args: string[]) {
  return `(${args.join(", ")})`;
}

export type GeneratorRunResult<Yield, Return> = {
  nodes: Yield[];
  value: Return | undefined;
};

/**
 * Exhausts a generator, collecting every yielded node and returning the final
 * return value (if any) once the generator is done.
 */
export function runGenerator<Yield, Return>(
  generator: Generator<Yield, Return>,
): GeneratorRunResult<Yield, Return> {
  const nodes: Yield[] = [];

  let current = generator.next();

  while (!current.done) {
    nodes.push(current.value);

    current = generator.next();
  }

  return {
    nodes,
    value: current.value as Return | undefined,
  };
}

export type FunctionRunResult<Returns extends FunctionNodeReturnVariant> = {
  nodes: ScopeBodyYield[];
  value:
    | (ScopeGenerator<Returns> extends Generator<
        ScopeBodyYield,
        infer R,
        unknown
      >
        ? R
        : never)
    | undefined;
};

export function runFunctionNode<Returns extends FunctionNodeReturnVariant>(
  node: FunctionNode<ArgumentNode[], Returns>,
): FunctionRunResult<Returns> {
  const result = runGenerator(node.data.body(...node.data.args));

  return {
    nodes: result.nodes,
    value: result.value as FunctionRunResult<Returns>["value"],
  };
}
