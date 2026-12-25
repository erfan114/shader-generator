import { describe, expect, it } from "vitest";

import {
  assignment,
  break_,
  Builder,
  call,
  continue_,
  DATATYPE,
  discard_,
  expressionStatement,
  fn,
  GLSL100Compiler,
  GLSL300Compiler,
  if_,
  main,
  return_,
  value,
  variable,
  while_,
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

  it("should compile if / else-if / else chains", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          yield* if_({
            expression: value({ type: DATATYPE.BOOL, data: true }),
            body: function* () {
              yield* variable({ type: DATATYPE.FLOAT }).as("first");
            },
            elseIfs: [
              {
                expression: value({ type: DATATYPE.BOOL, data: false }),
                body: function* () {
                  yield* variable({ type: DATATYPE.FLOAT }).as("second");
                },
              },
              {
                expression: value({ type: DATATYPE.BOOL, data: true }),
                body: function* () {
                  yield* variable({ type: DATATYPE.FLOAT }).as("third");
                },
              },
            ],
            elseBody: function* () {
              yield* variable({ type: DATATYPE.FLOAT }).as("fallback");
            },
          });
        },
      );
    });

    const expected = [
      "void main() {",
      "    if (true) {",
      "        float first;",
      "    } else if (false) {",
      "        float second;",
      "    } else if (true) {",
      "        float third;",
      "    } else {",
      "        float fallback;",
      "    }",
      "}",
    ].join("\n");

    expect(builder.compile(GLSL300Compiler)).toBe(expected);
    expect(builder.compile(GLSL100Compiler)).toBe(expected);
  });

  it("should compile jump statements exported from the package entry point", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          yield* while_({
            expression: value({ type: DATATYPE.BOOL, data: true }),
            body: function* () {
              yield* break_();
            },
          });

          yield* while_({
            expression: value({ type: DATATYPE.BOOL, data: true }),
            body: function* () {
              yield* continue_();
            },
          });

          yield* if_({
            expression: value({ type: DATATYPE.BOOL, data: true }),
            body: function* () {
              yield* discard_();
            },
          });

          yield* return_();
        },
      );
    });

    const expected = [
      "void main() {",
      "    while (true) {",
      "        break;",
      "    }",
      "    while (true) {",
      "        continue;",
      "    }",
      "    if (true) {",
      "        discard;",
      "    }",
      "    return;",
      "}",
    ].join("\n");

    expect(builder.compile(GLSL300Compiler)).toBe(expected);
    expect(builder.compile(GLSL100Compiler)).toBe(expected);
  });
});
