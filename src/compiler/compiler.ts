import { DATATYPE } from "@/types.js";
import { isBuilderNode, type BuilderNode } from "@/builder/node.js";
import type { BuilderNodes } from "@/builder/builder.js";
import type { ArgumentNode } from "@/builder/nodes/argument.node.js";
import type { AssignmentNode } from "@/builder/nodes/assignment.node.js";
import type { CallNode } from "@/builder/nodes/call.node.js";
import type { BooleanExpression } from "@/builder/nodes/logical/common.js";
import type { LogicalNode } from "@/builder/nodes/logical/common.js";
import type { NotNode } from "@/builder/nodes/logical/not.node.js";
import type { ComparisonNode } from "@/builder/nodes/comparison/common.js";
import { VALUE_KIND, type ValueDatatype, type ValueNode } from "@/builder/nodes/value.node.js";
import { VARIABLE_KIND, variable, type VariableNode } from "@/builder/nodes/variable.node.js";
import { isMainNode } from "@/builder/nodes/main.node.js";
import type { ScopeBodyYield } from "@/builder/nodes/scope.node.js";
import type { ForNodeInit } from "@/builder/nodes/control-flow/for.node.js";
import type { OperationNode } from "@/builder/nodes/operations/common.js";

import type { CompilerContext, CompilerContextHandlers } from "./context.js";
import {
  flattenValue,
  formatDefaultScalar,
  getScalarKind,
  isScalarDatatype,
} from "./common.js";
import {
  emitAppend,
  emitBlock,
  emitLine,
  SourceEmitter,
  type SourceEmitterRequests,
} from "./emitter.js";
import { CompilerNames } from "./names.js";
import { DependencyCollector } from "./dependency.js";
import { KEYWORD } from "./keyword.js";
import type {
  Parser,
  ParserFunction,
  ParserFunctionReturn,
} from "./parser.js";
import {
  createFunctionHeader,
  runFunctionNode,
  runGenerator,
} from "./helpers/function.helper.js";

export type CompilerFactoryOptions = {
  handlers: CompilerContextHandlers;
  parser?: Partial<Parser>;
};

type CompileArgs = [nodes: BuilderNodes];

export type Compiler = {
  compile(...args: CompileArgs): string;
};

type BinaryOperationNode = BuilderNode<
  string,
  { left: BuilderNode; right: BuilderNode }
>;

type LoopVariable = VariableNode<typeof DATATYPE.INT, undefined>;

type ConcreteForData = {
  init: ForNodeInit;
  condition: (loopVariable?: LoopVariable) => BooleanExpression;
  update: (loopVariable?: LoopVariable) => OperationNode;
  body: (
    loopVariable?: LoopVariable,
  ) => Generator<ScopeBodyYield, void, unknown>;
};

// * EXPRESSION HELPERS
function formatDatatypeValue(
  context: CompilerContext,
  type: ValueDatatype,
  value: unknown,
): string {
  const kind = getScalarKind(type);

  if (isScalarDatatype(type)) {
    return context.formatScalar(kind, value);
  }

  const datatypeName = context.parseDatatype(type);
  const formatted = context.formatValue?.(type, value);

  if (formatted !== undefined) {
    return formatted;
  }

  const elements = flattenValue(value).map((entry) =>
    context.formatScalar(kind, entry),
  );

  return `${datatypeName}(${elements.join(", ")})`;
}

function parseValue(context: CompilerContext, node: ValueNode): string {
  return formatDatatypeValue(context, node.data.type, node.data.data);
}

type ArithmeticScalarKind = "float" | "int" | "uint";
type NumericVectorWidth = 0 | 2 | 3 | 4;

type NumericOperand = {
  kind: ArithmeticScalarKind;
  width: NumericVectorWidth;
};

function isMatrixDatatype(type: ValueDatatype): boolean {
  switch (type) {
    case DATATYPE.MATRIX2:
    case DATATYPE.MATRIX3:
    case DATATYPE.MATRIX4:
    case DATATYPE.MATRIX2x3:
    case DATATYPE.MATRIX2x4:
    case DATATYPE.MATRIX3x2:
    case DATATYPE.MATRIX3x4:
    case DATATYPE.MATRIX4x2:
    case DATATYPE.MATRIX4x3:
      return true;

    default:
      return false;
  }
}

function getNumericOperand(type: ValueDatatype): NumericOperand | undefined {
  switch (type) {
    case DATATYPE.FLOAT:
      return { kind: "float", width: 0 };
    case DATATYPE.VEC2:
      return { kind: "float", width: 2 };
    case DATATYPE.VEC3:
      return { kind: "float", width: 3 };
    case DATATYPE.VEC4:
      return { kind: "float", width: 4 };

    case DATATYPE.INT:
      return { kind: "int", width: 0 };
    case DATATYPE.INT_VEC2:
      return { kind: "int", width: 2 };
    case DATATYPE.INT_VEC3:
      return { kind: "int", width: 3 };
    case DATATYPE.INT_VEC4:
      return { kind: "int", width: 4 };

    case DATATYPE.UINT:
      return { kind: "uint", width: 0 };
    case DATATYPE.UINT_VEC2:
      return { kind: "uint", width: 2 };
    case DATATYPE.UINT_VEC3:
      return { kind: "uint", width: 3 };
    case DATATYPE.UINT_VEC4:
      return { kind: "uint", width: 4 };

    default:
      return undefined;
  }
}

function getArithmeticDatatype(
  kind: ArithmeticScalarKind,
  width: NumericVectorWidth,
): ValueDatatype {
  switch (width) {
    case 0:
      return kind === "float"
        ? DATATYPE.FLOAT
        : kind === "uint"
          ? DATATYPE.UINT
          : DATATYPE.INT;
    case 2:
      return kind === "float"
        ? DATATYPE.VEC2
        : kind === "uint"
          ? DATATYPE.UINT_VEC2
          : DATATYPE.INT_VEC2;
    case 3:
      return kind === "float"
        ? DATATYPE.VEC3
        : kind === "uint"
          ? DATATYPE.UINT_VEC3
          : DATATYPE.INT_VEC3;
    case 4:
      return kind === "float"
        ? DATATYPE.VEC4
        : kind === "uint"
          ? DATATYPE.UINT_VEC4
          : DATATYPE.INT_VEC4;
  }
}

function inferArithmeticDatatype(
  left: ValueDatatype,
  right: ValueDatatype,
): ValueDatatype | undefined {
  const leftMatrix = isMatrixDatatype(left);
  const rightMatrix = isMatrixDatatype(right);

  if (leftMatrix || rightMatrix) {
    if (leftMatrix && rightMatrix) {
      return left === right ? left : undefined;
    }

    const scalarOperand = getNumericOperand(leftMatrix ? right : left);

    return scalarOperand?.width === 0
      ? leftMatrix
        ? left
        : right
      : undefined;
  }

  const leftOperand = getNumericOperand(left);
  const rightOperand = getNumericOperand(right);

  if (!leftOperand || !rightOperand) {
    return undefined;
  }

  if (
    leftOperand.width !== 0 &&
    rightOperand.width !== 0 &&
    leftOperand.width !== rightOperand.width
  ) {
    return undefined;
  }

  const kind =
    leftOperand.kind === "float" || rightOperand.kind === "float"
      ? "float"
      : leftOperand.kind === "uint" || rightOperand.kind === "uint"
        ? "uint"
        : "int";
  const width =
    leftOperand.width === 0 ? rightOperand.width : leftOperand.width;

  return getArithmeticDatatype(kind, width);
}

function inferModulusDatatype(
  left: ValueDatatype,
  right: ValueDatatype,
): ValueDatatype | undefined {
  const leftOperand = getNumericOperand(left);
  const rightOperand = getNumericOperand(right);

  if (
    !leftOperand ||
    !rightOperand ||
    leftOperand.kind === "float" ||
    rightOperand.kind === "float"
  ) {
    return undefined;
  }

  if (
    leftOperand.width !== 0 &&
    rightOperand.width !== 0 &&
    leftOperand.width !== rightOperand.width
  ) {
    return undefined;
  }

  const kind =
    leftOperand.kind === "uint" || rightOperand.kind === "uint"
      ? "uint"
      : "int";
  const width =
    leftOperand.width === 0 ? rightOperand.width : leftOperand.width;

  return getArithmeticDatatype(kind, width);
}

function getExpressionDatatype(node: BuilderNode): ValueDatatype | undefined {
  switch (node.kind) {
    case "value":
      return (node as ValueNode).data.type;

    case "variable":
      return (node as VariableNode).data.type;

    case "argument":
      return (node as ArgumentNode).data.type as ValueDatatype;

    case "addition":
    case "subtraction":
    case "multiplication":
    case "division":
    case "modulus": {
      const operation = node as BinaryOperationNode;
      const left = getExpressionDatatype(operation.data.left);
      const right = getExpressionDatatype(operation.data.right);

      if (left === undefined || right === undefined) {
        return undefined;
      }

      return node.kind === "modulus"
        ? inferModulusDatatype(left, right)
        : inferArithmeticDatatype(left, right);
    }

    case "comparison":
    case "logical":
    case "not":
      return DATATYPE.BOOL;

    case "assignment":
      return getExpressionDatatype((node as AssignmentNode).data.left);

    case "call": {
      const callNode = node as CallNode;
      const callee = callNode.data.callee;

      if (typeof callee === "string" || callee.kind !== "function") {
        return undefined;
      }

      const returns = (callee.data as { returns?: ValueDatatype | null })
        .returns;

      return returns ?? undefined;
    }

    default:
      return undefined;
  }
}

function parseBinaryOperation(
  context: CompilerContext,
  node: BinaryOperationNode,
  operator: string,
): string {
  const left = parseExpression(context, node.data.left);
  const right = parseExpression(context, node.data.right);
  const formatted = context.formatBinaryOperation?.({
    operator,
    left,
    right,
    leftType: getExpressionDatatype(node.data.left),
    rightType: getExpressionDatatype(node.data.right),
  });

  return formatted ?? `(${left} ${operator} ${right})`;
}

function parseExpression(context: CompilerContext, node: BuilderNode): string {
  switch (node.kind) {
    case "value": {
      return parseValue(context, node as ValueNode);
    }

    case "variable": {
      return context.names.getName(node as VariableNode);
    }

    case "argument": {
      return context.names.getName(node as ArgumentNode);
    }

    case "addition": {
      return parseBinaryOperation(context, node as BinaryOperationNode, "+");
    }

    case "subtraction": {
      return parseBinaryOperation(context, node as BinaryOperationNode, "-");
    }

    case "multiplication": {
      return parseBinaryOperation(context, node as BinaryOperationNode, "*");
    }

    case "division": {
      return parseBinaryOperation(context, node as BinaryOperationNode, "/");
    }

    case "modulus": {
      return parseBinaryOperation(context, node as BinaryOperationNode, "%");
    }

    case "logical": {
      const logical = node as LogicalNode;
      const left = parseExpression(context, logical.data.left);
      const right = parseExpression(context, logical.data.right);

      return `(${left} ${logical.data.operator} ${right})`;
    }

    case "not": {
      const negation = node as NotNode;

      return `!(${parseExpression(context, negation.data.value)})`;
    }

    case "comparison": {
      const comparison = node as ComparisonNode;

      return parseBinaryOperation(
        context,
        comparison as unknown as BinaryOperationNode,
        comparison.data.operator,
      );
    }

    case "assignment": {
      const assignment = node as AssignmentNode;
      const left = parseExpression(context, assignment.data.left);
      const right = parseExpression(context, assignment.data.right);

      return `(${left} = ${right})`;
    }

    case "call": {
      const callNode = node as CallNode;
      const callee =
        typeof callNode.data.callee === "string"
          ? callNode.data.callee
          : context.names.getName(callNode.data.callee);
      const args = callNode.data.args
        .map((arg) => parseExpression(context, arg))
        .join(", ");

      return `${callee}(${args})`;
    }

    default: {
      throw new Error(`Unsupported expression node: ${node.kind}`);
    }
  }
}

// * STATEMENT HELPERS
function runParser(
  context: CompilerContext,
  node: BuilderNode,
): ParserFunctionReturn {
  const parsers = context.parser as unknown as Record<
    string,
    ParserFunction<BuilderNode> | undefined
  >;
  const parser = parsers[node.kind];

  if (!parser) {
    throw new Error(`Unhandled node: ${node.kind}`);
  }

  const result = parser(context, node);

  context.dependencies.add(result.depends);

  return result;
}

function compileStatement(
  context: CompilerContext,
  node: BuilderNode,
): SourceEmitterRequests {
  return runParser(context, node).request;
}

function compileNodes(
  context: CompilerContext,
  nodes: readonly BuilderNode[],
): SourceEmitterRequests {
  const requests: SourceEmitterRequests = [];

  for (const node of nodes) {
    requests.push(...compileStatement(context, node));
  }

  return requests;
}

function compileBody(
  context: CompilerContext,
  body: () => Generator<ScopeBodyYield, void, unknown>,
): SourceEmitterRequests {
  const result = runGenerator(body());

  return compileNodes(context, result.nodes);
}

const PARSER: Parser = {
  input: (context, node) => {
    const keyword = context.parseKeyword(KEYWORD.INPUT);
    const type = context.parseDatatype(node.data.type);
    const name = context.names.getName(node);

    return {
      request: [
        emitLine({
          content: `${keyword} ${type} ${name};`,
        }),
      ],
    };
  },
  output: (context, node) => {
    const keyword = context.parseKeyword(KEYWORD.OUTPUT);
    const type = context.parseDatatype(node.data.type);
    const name = context.names.getName(node);

    return {
      request: [
        emitLine({
          content: `${keyword} ${type} ${name};`,
        }),
      ],
    };
  },
  uniform: (context, node) => {
    const type = context.parseDatatype(node.data.type);
    const name = context.names.getName(node);

    return {
      request: [
        emitLine({
          content: `uniform ${type} ${name};`,
        }),
      ],
    };
  },
  function: (context, node) => {
    const args = node.data.args.map((arg) => {
      const type = context.parseDatatype(arg.data.type);
      const name = context.names.getName(arg);

      return `${type} ${name}`;
    });

    const returnType =
      node.data.returns === null
        ? "void"
        : context.parseDatatype(node.data.returns);
    const name = isMainNode(node) ? "main" : context.names.getName(node);
    const header = `${returnType} ${name}${createFunctionHeader(args)}`;

    const result = runFunctionNode(node);
    const body = compileNodes(context, result.nodes);

    if (isBuilderNode(result.value) && node.data.returns !== null) {
      body.push(
        emitLine({
          content: `return ${parseExpression(context, result.value)};`,
        }),
      );
    }

    return {
      request: [
        emitBlock({
          header: emitLine({ content: header }),
          body,
        }),
      ],
    };
  },
  variable: (context, node) => {
    const type = context.parseDatatype(node.data.type);
    const name = context.names.getName(node);
    const value = node.data.value;

    if (value === undefined) {
      return {
        request: [
          emitLine({
            content: `${type} ${name};`,
          }),
        ],
      };
    }

    const initializer = isBuilderNode(value)
      ? parseExpression(context, value)
      : formatDatatypeValue(context, node.data.type, value);

    return {
      request: [
        emitLine({
          content: `${type} ${name} = ${initializer};`,
        }),
      ],
    };
  },
  do: (context, node) => {
    const condition = parseExpression(context, node.data.expression);
    const body = compileBody(context, node.data.body);

    return {
      request: [
        emitBlock({
          header: emitLine({ content: "do" }),
          body,
        }),
        emitAppend({ content: ` while (${condition});` }),
      ],
    };
  },
  for: (context, node) => {
    const data = node.data as unknown as ConcreteForData;
    const loopVariable = data.init
      ? variable({ type: data.init.data.type })
      : undefined;

    const callArgs: [LoopVariable?] = loopVariable ? [loopVariable] : [];

    let init = "";

    if (data.init && loopVariable) {
      const type = context.parseDatatype(data.init.data.type);
      const name = context.names.getName(loopVariable);
      const initial = parseExpression(context, data.init);

      init = `${type} ${name} = ${initial}`;
    }

    const condition = parseExpression(context, data.condition(...callArgs));
    const update = parseExpression(context, data.update(...callArgs));
    const body = compileBody(context, () => data.body(...callArgs));

    return {
      request: [
        emitBlock({
          header: emitLine({
            content: `for (${init}; ${condition}; ${update})`,
          }),
          body,
        }),
      ],
    };
  },
  if: (context, node) => {
    const condition = parseExpression(context, node.data.expression);
    const body = compileBody(context, node.data.body);
    const request: SourceEmitterRequests = [
      emitBlock({
        header: emitLine({ content: `if (${condition})` }),
        body,
      }),
    ];

    for (const branch of node.data.elseIfs ?? []) {
      const branchCondition = parseExpression(context, branch.expression);
      const branchBody = compileBody(context, branch.body);

      request.push(
        emitBlock({
          header: emitLine({ content: `else if (${branchCondition})` }),
          body: branchBody,
          continuation: true,
        }),
      );
    }

    if (node.data.elseBody) {
      request.push(
        emitBlock({
          header: emitLine({ content: "else" }),
          body: compileBody(context, node.data.elseBody),
          continuation: true,
        }),
      );
    }

    return {
      request,
    };
  },
  switch: (context, node) => {
    const expression = parseExpression(context, node.data.expression);
    const body: SourceEmitterRequests = [];

    for (const switchCase of node.data.cases) {
      const caseValue = parseExpression(context, switchCase.value);

      body.push(emitLine({ content: `case ${caseValue}:` }));
      body.push(...compileBody(context, switchCase.body));
    }

    if (node.data.defaultCase) {
      body.push(emitLine({ content: "default:" }));
      body.push(...compileBody(context, node.data.defaultCase));
    }

    return {
      request: [
        emitBlock({
          header: emitLine({ content: `switch (${expression})` }),
          body,
        }),
      ],
    };
  },
  while: (context, node) => {
    const condition = parseExpression(context, node.data.expression);
    const body = compileBody(context, node.data.body);

    return {
      request: [
        emitBlock({
          header: emitLine({ content: `while (${condition})` }),
          body,
        }),
      ],
    };
  },
  break: () => {
    return {
      request: [emitLine({ content: "break;" })],
    };
  },
  continue: () => {
    return {
      request: [emitLine({ content: "continue;" })],
    };
  },
  discard: () => {
    return {
      request: [emitLine({ content: "discard;" })],
    };
  },
  return: () => {
    return {
      request: [emitLine({ content: "return;" })],
    };
  },
  scope: (context, node) => {
    const result = runGenerator(node.data.body());
    const body = compileNodes(context, result.nodes);

    if (isBuilderNode(result.value)) {
      body.push(
        emitLine({
          content: `return ${parseExpression(context, result.value)};`,
        }),
      );
    }

    return {
      request: [
        emitBlock({
          body,
        }),
      ],
    };
  },
  assignment: (context, node) => {
    const left = parseExpression(context, node.data.left);
    const right = parseExpression(context, node.data.right);

    return {
      request: [
        emitLine({
          content: `${left} = ${right};`,
        }),
      ],
    };
  },
  call: (context, node) => {
    return {
      request: [
        emitLine({
          content: `${parseExpression(context, node)};`,
        }),
      ],
    };
  },
  expression_statement: (context, node) => {
    return {
      request: [
        emitLine({
          content: `${parseExpression(context, node.data.expression)};`,
        }),
      ],
    };
  },
};

export function createCompiler(options: CompilerFactoryOptions): Compiler {
  const dependencies = new DependencyCollector();
  const { handlers } = options;
  const valueFormatter = handlers.valueFormatter;
  const binaryOperationFormatter = handlers.binaryOperationFormatter;

  let context: CompilerContext;
  context = {
    parser: { ...PARSER, ...(options.parser ?? {}) },
    parseKeyword: handlers.keywordParser,
    parseDatatype: (datatype) => {
      const parsed = handlers.datatypeParser(datatype);

      dependencies.add(parsed.depends);

      return parsed.value;
    },
    formatScalar: (kind, value) =>
      handlers.scalarFormatter?.(kind, value) ??
      formatDefaultScalar(kind, value),
    formatValue: valueFormatter
      ? (type, value) => valueFormatter(context, type, value)
      : undefined,
    formatBinaryOperation: binaryOperationFormatter
      ? (info) => binaryOperationFormatter(context, info)
      : undefined,
    names: new CompilerNames(),
    dependencies,
  };

  const generateEmitterRequest = (node: BuilderNodes[number]) => {
    return runParser(context, node).request;
  };

  return {
    compile: (nodes) => {
      const emitter = new SourceEmitter();
      const requests: SourceEmitterRequests = [];

      dependencies.clear();

      // Generate every request first so dependencies discovered anywhere in
      // the shader can be emitted once before the code that relies on them.
      for (const node of nodes) {
        requests.push(...generateEmitterRequest(node));
      }

      for (const dependency of dependencies.collect()) {
        emitter.process(dependency.requests);
      }

      emitter.process(requests);

      return emitter.toString();
    },
  };
}
