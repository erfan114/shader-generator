import { describe, expect, it } from "vitest";

import { isBuilderNode } from "@/builder/node.js";
import { assignment, ASSIGNMENT_KIND } from "@/builder/nodes/assignment.node.js";
import {
  call,
  CALL_KIND,
} from "@/builder/nodes/call.node.js";
import {
  expressionStatement,
  EXPRESSION_STATEMENT_KIND,
} from "@/builder/nodes/expression-statement.node.js";
import {
  fn,
  isFunctionNode,
} from "@/builder/nodes/function.node.js";
import { isMainNode } from "@/builder/nodes/main.node.js";
import { value } from "@/builder/nodes/value.node.js";
import { variable } from "@/builder/nodes/variable.node.js";
import { DATATYPE } from "@/types.js";

describe("Call node", () => {
  it("should create a builder node with kind 'call'", () => {
    const helper = fn(
      (definition) =>
        definition
          .withArg({ name: "x", type: DATATYPE.FLOAT })
          .withReturn(DATATYPE.FLOAT),
      function* (x) {
        return x;
      },
    );

    const argument = value({ type: DATATYPE.FLOAT, data: 1 });
    const node = call(helper, argument);

    expect(node.kind).toBe(CALL_KIND);
    expect(node.data.callee).toBe(helper);
    expect(node.data.args).toEqual([argument]);
    expect(isBuilderNode(node)).toBe(true);
  });

  it("should accept a raw function name", () => {
    const argument = value({ type: DATATYPE.FLOAT, data: 1 });
    const node = call("sin", argument);

    expect(node.data.callee).toBe("sin");
    expect(node.data.args).toEqual([argument]);
  });

  it("should support zero-argument functions", () => {
    const helper = fn(
      (definition) => definition.withReturn(DATATYPE.FLOAT),
      function* () {
        return value({ type: DATATYPE.FLOAT, data: 1 });
      },
    );

    const node = call(helper);

    expect(node.data.args).toEqual([]);
  });
});

describe("Expression statement node", () => {
  it("should create a builder node with kind 'expression_statement'", () => {
    const expression = value({ type: DATATYPE.FLOAT, data: 1 });
    const node = expressionStatement(expression);

    expect(node.kind).toBe(EXPRESSION_STATEMENT_KIND);
    expect(node.data.expression).toBe(expression);
    expect(isBuilderNode(node)).toBe(true);
  });
});

describe("Assignment node", () => {
  it("should create a builder node with kind 'assignment'", () => {
    const target = variable({ type: DATATYPE.FLOAT }).as("target");
    const right = value({ type: DATATYPE.FLOAT, data: 1 });
    const node = assignment({ left: target, right });

    expect(node.kind).toBe(ASSIGNMENT_KIND);
    expect(node.data.left).toBe(target);
    expect(node.data.right).toBe(right);
    expect(isBuilderNode(node)).toBe(true);
  });
});

describe("Function naming", () => {
  it("should support .as() and not treat named zero-arg functions as main", () => {
    const helper = fn(
      (definition) => definition.withReturn(DATATYPE.FLOAT),
      function* () {
        return value({ type: DATATYPE.FLOAT, data: 1 });
      },
    ).as("helper");

    expect(helper.data.name).toBe("helper");
    expect(isFunctionNode(helper)).toBe(true);
    expect(isMainNode(helper)).toBe(false);
  });
});
