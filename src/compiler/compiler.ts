import type { CompilerContext, CompilerContextHandlers } from "./context.js";
import { emitBlock, emitLine, SourceEmitter } from "./emitter.js";
import type { BuilderNodes } from "@/builder/builder.js";
import { CompilerNames } from "./names.js";
import { KEYWORD } from "./keyword.js";
import type { Parser } from "./parser.js";
import { createFunctionHeader, runFunctionNode } from "./helpers/function.helper.js";
import { scope } from "@/builder/nodes/scope.node.js";
import type { FunctionNodeReturnVariant } from "@/builder/nodes/function.node.js";
import { NotImplementedError } from "@/errors.js";

export type CompilerFactoryOptions = {
  handlers: CompilerContextHandlers;
};

type CompileArgs = [nodes: BuilderNodes];

export type Compiler = {
  compile(...args: CompileArgs): string;
};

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
    return {
      request: [
        emitLine({
          content: `uniform ${context.parseDatatype(node.data.type)} ${context.names.getName(node)};`,
        }),
      ],
    };
  },
  function: (context, node) => {
    const args = node.data.args.map((arg) => {
      const name = context.names.getName(arg);
      const type = context.parseDatatype(arg.data.type);

      return `${type} ${name}`;
    });

    const header = createFunctionHeader(args);

    // Process the function body
    const functionBodyNodes = runFunctionNode(node);
    const bodyRequests: any[] = [];
    
    for (const bodyNode of functionBodyNodes) {
      const { request } = context.parser[bodyNode.kind](context, bodyNode);
      bodyRequests.push(...request);
    }

    return {
      request: [
        emitBlock({
          header: emitLine({ content: header }),
          body: bodyRequests,
        }),
      ],
    };
  },
  variable: (context, node) => {
    const name = context.names.getName(node);
    const type = context.parseDatatype(node.data.type);
    const declaration = `${type} ${name}`;

    if (node.data.value) {
      // Handle assigned values
      const { request } = context.parser[node.data.value.kind](context, node.data.value);
      return {
        request: [
          emitLine({
            content: `${declaration} = ${request[0].content};`,
          }),
        ],
      };
    }

    return {
      request: [
        emitLine({
          content: `${declaration};`,
        }),
      ],
    };
  },
  do: (context, node) => {
    const { request: conditionRequest } = context.parser[node.data.condition.kind](context, node.data.condition);
    const condition = conditionRequest[0].content;
    
    const bodyNodes = runFunctionNode({
      kind: "function",
      data: {
        args: [],
        body: node.data.body,
      },
    });
    
    const bodyRequests: any[] = [];
    for (const bodyNode of bodyNodes) {
      const { request } = context.parser[bodyNode.kind](context, bodyNode);
      bodyRequests.push(...request);
    }
    
    return {
      request: [
        emitLine({ content: "do {" }),
        ...bodyRequests,
        emitLine({ content: `} while (${condition});` }),
      ],
    };
  },
  for: (context, node) => {
    const init = node.data.init ? context.parser[node.data.init.kind](context, node.data.init).request[0].content : "";
    const condition = node.data.condition ? context.parser[node.data.condition.kind](context, node.data.condition).request[0].content : "";
    const update = node.data.update ? context.parser[node.data.update.kind](context, node.data.update).request[0].content : "";
    
    const bodyNodes = runFunctionNode({
      kind: "function",
      data: {
        args: [],
        body: node.data.body,
      },
    });
    
    const bodyRequests: any[] = [];
    for (const bodyNode of bodyNodes) {
      const { request } = context.parser[bodyNode.kind](context, bodyNode);
      bodyRequests.push(...request);
    }
    
    return {
      request: [
        emitLine({ content: `for (${init}; ${condition}; ${update}) {` }),
        ...bodyRequests,
        emitLine({ content: "}" }),
      ],
    };
  },
  if: (context, node) => {
    const { request: conditionRequest } = context.parser[node.data.expression.kind](context, node.data.expression);
    const condition = conditionRequest[0].content;
    
    const bodyNodes = runFunctionNode({
      kind: "function",
      data: {
        args: [],
        body: node.data.body,
      },
    });
    
    const bodyRequests: any[] = [];
    for (const bodyNode of bodyNodes) {
      const { request } = context.parser[bodyNode.kind](context, bodyNode);
      bodyRequests.push(...request);
    }
    
    return {
      request: [
        emitLine({ content: `if (${condition}) {` }),
        ...bodyRequests,
        emitLine({ content: "}" }),
      ],
    };
  },
  switch: (context, node) => {
    const { request: expressionRequest } = context.parser[node.data.expression.kind](context, node.data.expression);
    const expression = expressionRequest[0].content;
    
    // For simplicity, we'll just handle the case statements
    return {
      request: [
        emitLine({ content: `switch (${expression}) {` }),
        emitLine({ content: "}" }),
      ],
    };
  },
  while: (context, node) => {
    const { request: conditionRequest } = context.parser[node.data.condition.kind](context, node.data.condition);
    const condition = conditionRequest[0].content;
    
    const bodyNodes = runFunctionNode({
      kind: "function",
      data: {
        args: [],
        body: node.data.body,
      },
    });
    
    const bodyRequests: any[] = [];
    for (const bodyNode of bodyNodes) {
      const { request } = context.parser[bodyNode.kind](context, bodyNode);
      bodyRequests.push(...request);
    }
    
    return {
      request: [
        emitLine({ content: `while (${condition}) {` }),
        ...bodyRequests,
        emitLine({ content: "}" }),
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
  return: (context, node) => {
    if (node.data.value) {
      const { request } = context.parser[node.data.value.kind](context, node.data.value);
      return {
        request: [emitLine({ content: `return ${request[0].content};` })],
      };
    }
    
    return {
      request: [emitLine({ content: "return;" })],
    };
  },
  scope: (context, node) => {
    const bodyNodes = runFunctionNode({
      kind: "function",
      data: {
        args: [],
        body: node.data.body,
      },
    });
    
    const bodyRequests: any[] = [];
    for (const bodyNode of bodyNodes) {
      const { request } = context.parser[bodyNode.kind](context, bodyNode);
      bodyRequests.push(...request);
    }
    
    return {
      request: [
        emitBlock({
          header: emitLine({ content: "{" }),
          body: bodyRequests,
        }),
      ],
    };
  },
  addition: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} + ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  subtraction: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} - ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  multiplication: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} * ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  division: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} / ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  modulus: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} % ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  and: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} && ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  or: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} || ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  not: (context, node) => {
    const { request: expressionRequest } = context.parser[node.data.expression.kind](context, node.data.expression);
    
    return {
      request: [
        emitLine({
          content: `!${expressionRequest[0].content}`,
        }),
      ],
    };
  },
  eq: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} == ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  neq: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} != ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  lt: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} < ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  lte: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} <= ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  gt: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} > ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  gte: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} >= ${rightRequest[0].content}`,
        }),
      ],
    };
  },
  value: (context, node) => {
    // Handle different data types for values
    if (typeof node.data.data === 'number') {
      return {
        request: [emitLine({ content: node.data.data.toString() })],
      };
    } else if (typeof node.data.data === 'boolean') {
      return {
        request: [emitLine({ content: node.data.data.toString() })],
      };
    } else if (Array.isArray(node.data.data)) {
      // Handle vector/matrix values
      const values = node.data.data.map(v => v.toString());
      return {
        request: [emitLine({ content: `${context.parseDatatype(node.data.type)}(${values.join(', ')})` })],
      };
    }
    
    return {
      request: [emitLine({ content: node.data.data.toString() })],
    };
  },
  assignment: (context, node) => {
    const { request: leftRequest } = context.parser[node.data.left.kind](context, node.data.left);
    const { request: rightRequest } = context.parser[node.data.right.kind](context, node.data.right);
    
    return {
      request: [
        emitLine({
          content: `${leftRequest[0].content} = ${rightRequest[0].content};`,
        }),
      ],
    };
  },
};

export function createCompiler(options: CompilerFactoryOptions): Compiler {
  const context: CompilerContext = {
    parser: PARSER,
    parseKeyword: options.handlers.keywordParser,
    parseDatatype: (datatype) => {
      // TODO: Handle dependencies
      const { value } = options.handlers.datatypeParser(datatype);

      return value;
    },
    names: new CompilerNames(),
  };

  const generateEmitterRequest = (node: BuilderNodes[number]) => {
    switch (node.kind) {
      case "input": {
        return context.parser.input(context, node);
      }

      case "output": {
        return context.parser.output(context, node);
      }

      case "uniform": {
        return context.parser.uniform(context, node);
      }

      case "function": {
        return context.parser.function(context, node);
      }

      case "variable": {
        return context.parser.variable(context, node);
      }

      case "do": {
        return context.parser.do(context, node);
      }

      case "for": {
        return context.parser.for(context, node);
      }

      case "if": {
        return context.parser.if(context, node);
      }

      case "switch": {
        return context.parser.switch(context, node);
      }

      case "while": {
        return context.parser.while(context, node);
      }

      case "break": {
        return context.parser.break(context, node);
      }

      case "continue": {
        return context.parser.continue(context, node);
      }

      case "discard": {
        return context.parser.discard(context, node);
      }

      case "return": {
        return context.parser.return(context, node);
      }

      case "scope": {
        return context.parser.scope(context, node);
      }

      case "addition": {
        return context.parser.addition(context, node);
      }

      case "subtraction": {
        return context.parser.subtraction(context, node);
      }

      case "multiplication": {
        return context.parser.multiplication(context, node);
      }

      case "division": {
        return context.parser.division(context, node);
      }

      case "modulus": {
        return context.parser.modulus(context, node);
      }

      case "and": {
        return context.parser.and(context, node);
      }

      case "or": {
        return context.parser.or(context, node);
      }

      case "not": {
        return context.parser.not(context, node);
      }

      case "eq": {
        return context.parser.eq(context, node);
      }

      case "neq": {
        return context.parser.neq(context, node);
      }

      case "lt": {
        return context.parser.lt(context, node);
      }

      case "lte": {
        return context.parser.lte(context, node);
      }

      case "gt": {
        return context.parser.gt(context, node);
      }

      case "gte": {
        return context.parser.gte(context, node);
      }

      case "value": {
        return context.parser.value(context, node);
      }

      case "assignment": {
        return context.parser.assignment(context, node);
      }

      default:
        throw new Error(`Unhandled node: ${node satisfies never}`);
    }
  };

  return {
    compile: (nodes) => {
      const emitter = new SourceEmitter();

      for (const node of nodes) {
        // TODO: Handle dependencies
        const { request } = generateEmitterRequest(node);

        emitter.process(request);
      }

      return emitter.toString();
    },
  };
}
