import { describe, expect, it } from "vitest";

import {
  Builder,
  DATATYPE,
  if_,
  main,
  value,
  variable,
} from "@/index.js";
import { createCompiler } from "@/compiler/compiler.js";
import { createDependency } from "@/compiler/dependency.js";
import { emitBlock, emitLine } from "@/compiler/emitter.js";
import { GLSL300_DATATYPE_MAP } from "@/compiler/GLSL300.compiler.js";

describe("Compiler dependencies", () => {
  it("should emit datatype dependencies before the code and dedupe them", () => {
    const datatypeDependency = createDependency(
      emitLine({ content: "// datatype dependency" }),
    );

    const compiler = createCompiler({
      handlers: {
        keywordParser: (keyword) => keyword,
        datatypeParser: (datatype) => ({
          ...GLSL300_DATATYPE_MAP[datatype],
          depends: [datatypeDependency],
        }),
      },
    });

    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          yield* variable({ type: DATATYPE.FLOAT }).as("first");
          yield* variable({ type: DATATYPE.FLOAT }).as("second");
        },
      );
    });

    expect(builder.compile(compiler)).toBe(
      [
        "// datatype dependency",
        "void main() {",
        "    float first;",
        "    float second;",
        "}",
      ].join("\n"),
    );
  });

  it("should collect parser dependencies from nested statements", () => {
    const statementDependency = createDependency(
      emitBlock({
        header: emitLine({ content: "float helper()" }),
        body: [emitLine({ content: "return 1.0;" })],
      }),
    );

    const compiler = createCompiler({
      handlers: {
        keywordParser: (keyword) => keyword,
        datatypeParser: (datatype) => GLSL300_DATATYPE_MAP[datatype],
      },
      parser: {
        variable: (context, node) => {
          const type = context.parseDatatype(node.data.type);
          const name = context.names.getName(node);

          return {
            request: [emitLine({ content: `${type} ${name};` })],
            depends: [statementDependency],
          };
        },
      },
    });

    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          yield* if_({
            expression: value({ type: DATATYPE.BOOL, data: true }),
            body: function* () {
              yield* variable({ type: DATATYPE.FLOAT }).as("a");
              yield* variable({ type: DATATYPE.FLOAT }).as("b");
            },
          });
        },
      );
    });

    expect(builder.compile(compiler)).toBe(
      [
        "float helper() {",
        "    return 1.0;",
        "}",
        "void main() {",
        "    if (true) {",
        "        float a;",
        "        float b;",
        "    }",
        "}",
      ].join("\n"),
    );
  });

  it("should reset collected dependencies between compilations", () => {
    const datatypeDependency = createDependency(
      emitLine({ content: "// helper" }),
    );

    const compiler = createCompiler({
      handlers: {
        keywordParser: (keyword) => keyword,
        datatypeParser: (datatype) => ({
          ...GLSL300_DATATYPE_MAP[datatype],
          depends: [datatypeDependency],
        }),
      },
    });

    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          yield* variable({ type: DATATYPE.FLOAT }).as("value");
        },
      );
    });

    const expected = [
      "// helper",
      "void main() {",
      "    float value;",
      "}",
    ].join("\n");

    expect(builder.compile(compiler)).toBe(expected);
    expect(builder.compile(compiler)).toBe(expected);
  });
});
