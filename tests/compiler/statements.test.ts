import { describe, expect, it } from "vitest";

import {
  assignment,
  Builder,
  call,
  DATATYPE,
  expressionStatement,
  fn,
  GLSL100Compiler,
  GLSL300Compiler,
  main,
  value,
  variable,
} from "@/index.js";

describe("Statement compilation", () => {
  it("should compile assignment and expression statements", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const color = yield* variable({ type: DATATYPE.FLOAT }).as("color");

          yield* assignment({
            left: color,
            right: value({ type: DATATYPE.FLOAT, data: 1 }),
          });

          yield* expressionStatement(value({ type: DATATYPE.FLOAT, data: 2 }));
        },
      );
    });

    expect(builder.compile(GLSL300Compiler)).toBe(
      [
        "void main() {",
        "    float color;",
        "    color = 1.0;",
        "    2.0;",
        "}",
      ].join("\n"),
    );
  });

  it("should compile function calls as statements and expressions", () => {
    const builder = Builder.from_generator(function* () {
      const helper = yield* fn(
        (definition) =>
          definition
            .withArg({ name: "x", type: DATATYPE.FLOAT })
            .withReturn(DATATYPE.FLOAT),
        function* (x) {
          return x;
        },
      ).as("helper");

      return main(
        (definition) => definition,
        function* () {
          const color = yield* variable({ type: DATATYPE.FLOAT }).as("color");

          yield* assignment({
            left: color,
            right: call(
              helper,
              value({ type: DATATYPE.FLOAT, data: 2 }),
            ),
          });

          yield* expressionStatement(call(helper, color));

          yield* call(helper, value({ type: DATATYPE.FLOAT, data: 3 }));
        },
      );
    });

    const expected = [
      "float helper(float x) {",
      "    return x;",
      "}",
      "void main() {",
      "    float color;",
      "    color = helper(2.0);",
      "    helper(color);",
      "    helper(3.0);",
      "}",
    ].join("\n");

    expect(builder.compile(GLSL300Compiler)).toBe(expected);
    expect(builder.compile(GLSL100Compiler)).toBe(expected);
  });

  it("should compile calls with raw function names", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          yield* call(
            "sin",
            value({ type: DATATYPE.FLOAT, data: 1 }),
          );
        },
      );
    });

    expect(builder.compile(GLSL300Compiler)).toBe(
      ["void main() {", "    sin(1.0);", "}"].join("\n"),
    );
  });
});
