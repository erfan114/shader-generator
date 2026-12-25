import { describe, expect, it } from "vitest";

import { scope, SCOPE_KIND } from "@/builder/nodes/scope.node.js";
import { isBuilderNode } from "@/builder/node.js";
import type { ValueDatatype } from "@/builder/nodes/value.node.js";
import { value } from "@/builder/nodes/value.node.js";
import { DATATYPE } from "@/types.js";

describe("Scope", () => {
  it("should create a builder node with kind 'scope'", () => {
    const myScope = scope(function* () {});

    expect(myScope.kind).toBe(SCOPE_KIND);
  });

  it("should be recognized by isBuilderNode", () => {
    const myScope = scope(function* () {});

    expect(isBuilderNode(myScope)).toBe(true);
  });

  it("should store the provided body function", () => {
    const body = function* () {};
    const myScope = scope(body);

    expect(myScope.data.body).toBe(body);
  });

  it("should have a body that returns a generator when called", () => {
    const myScope = scope(function* () {});
    const generator = myScope.data.body();

    expect(generator[Symbol.iterator]).toBeTypeOf("function");
  });

  it("should support a null return type", () => {
    const myScope = scope<null>(function* () {});

    expect(myScope.data.body).toBeTypeOf("function");
  });

  it("should support a value return type", () => {
    const myScope = scope<ValueDatatype>(function* () {
      return value({ type: DATATYPE.FLOAT, data: 1 });
    });

    expect(myScope.data.body).toBeTypeOf("function");
  });
});
