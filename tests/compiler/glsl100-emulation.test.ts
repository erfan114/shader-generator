import { describe, expect, it } from "vitest";

import {
  add,
  assignment,
  Builder,
  call,
  DATATYPE,
  divide,
  eq,
  fn,
  GLSL100Compiler,
  GLSL300Compiler,
  lt,
  main,
  modulo,
  multiply,
  neq,
  subtract,
  uniform,
  value,
  variable,
} from "@/index.js";
import { GLSL100_DATATYPE_MAP } from "@/compiler/GLSL100.compiler.js";

describe("GLSL 1.00 emulation", () => {
  it("maps GLSL 3.00-only datatypes and samplers to valid GLSL 1.00 names", () => {
    expect(GLSL100_DATATYPE_MAP[DATATYPE.UINT]).toMatchObject({ value: "int" });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.UINT_VEC2]).toMatchObject({
      value: "ivec2",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.UINT_VEC3]).toMatchObject({
      value: "ivec3",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.UINT_VEC4]).toMatchObject({
      value: "ivec4",
    });

    expect(GLSL100_DATATYPE_MAP[DATATYPE.MATRIX2x3]).toMatchObject({
      value: "sg_Mat2x3",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.MATRIX2x4]).toMatchObject({
      value: "sg_Mat2x4",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.MATRIX3x2]).toMatchObject({
      value: "sg_Mat3x2",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.MATRIX3x4]).toMatchObject({
      value: "sg_Mat3x4",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.MATRIX4x2]).toMatchObject({
      value: "sg_Mat4x2",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.MATRIX4x3]).toMatchObject({
      value: "sg_Mat4x3",
    });

    expect(GLSL100_DATATYPE_MAP[DATATYPE.INT_SAMPLER_2D]).toMatchObject({
      value: "sampler2D",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.UINT_SAMPLER_2D]).toMatchObject({
      value: "sampler2D",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.SAMPLER_3D]).toMatchObject({
      value: "sampler2D",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.INT_SAMPLER_3D]).toMatchObject({
      value: "sampler2D",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.UINT_SAMPLER_3D]).toMatchObject({
      value: "sampler2D",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.INT_SAMPLER_CUBE]).toMatchObject({
      value: "samplerCube",
    });
    expect(GLSL100_DATATYPE_MAP[DATATYPE.UINT_SAMPLER_CUBE]).toMatchObject({
      value: "samplerCube",
    });
  });

  it("lowers unsigned scalars and vectors to signed types and strips literal suffixes", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const count = yield* variable({ type: DATATYPE.UINT })
            .assign(3)
            .as("count");
          const mask = yield* variable({ type: DATATYPE.UINT_VEC3 })
            .assign([1, 2, 3])
            .as("mask");
          const direction = yield* variable({ type: DATATYPE.VEC2 }).as(
            "direction",
          );

          yield* assignment({
            left: count,
            right: add(count, value({ type: DATATYPE.UINT, data: 2 })),
          });

          yield* assignment({
            left: direction,
            right: add(
              value({ type: DATATYPE.UINT_VEC2, data: [1, 2] }),
              value({ type: DATATYPE.VEC2, data: [0.5, 1.5] }),
            ),
          });
        },
      );
    });

    expect(builder.compile(GLSL100Compiler)).toBe(
      [
        "void main() {",
        "    int count = 3;",
        "    ivec3 mask = ivec3(1, 2, 3);",
        "    vec2 direction;",
        "    count = (count + 2);",
        "    direction = (vec2(ivec2(1, 2)) + vec2(0.5, 1.5));",
        "}",
      ].join("\n"),
    );
  });

  it("inserts explicit conversions where GLSL 3.00 relied on implicit int-to-float promotion", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const intValue = yield* variable({ type: DATATYPE.INT })
            .assign(2)
            .as("intValue");
          const result = yield* variable({ type: DATATYPE.FLOAT }).as("result");
          const vecResult = yield* variable({ type: DATATYPE.VEC2 }).as(
            "vecResult",
          );
          const flag = yield* variable({ type: DATATYPE.BOOL }).as("flag");

          yield* assignment({
            left: result,
            right: add(intValue, value({ type: DATATYPE.FLOAT, data: 1.5 })),
          });

          yield* assignment({
            left: vecResult,
            right: add(
              value({ type: DATATYPE.INT_VEC2, data: [1, 2] }),
              value({ type: DATATYPE.VEC2, data: [3.5, 4.5] }),
            ),
          });

          yield* assignment({
            left: flag,
            right: eq(
              value({ type: DATATYPE.INT, data: 2 }),
              value({ type: DATATYPE.FLOAT, data: 2 }),
            ),
          });
        },
      );
    });

    expect(builder.compile(GLSL100Compiler)).toBe(
      [
        "void main() {",
        "    int intValue = 2;",
        "    float result;",
        "    vec2 vecResult;",
        "    bool flag;",
        "    result = (float(intValue) + 1.5);",
        "    vecResult = (vec2(ivec2(1, 2)) + vec2(3.5, 4.5));",
        "    flag = (float(2) == 2.0);",
        "}",
      ].join("\n"),
    );
  });

  it.each([
    {
      type: DATATYPE.MATRIX2x3,
      data: [
        [1, 2, 3],
        [4, 5, 6],
      ],
      struct: "struct sg_Mat2x3 { vec3 c0; vec3 c1; };",
      initializer: "sg_Mat2x3(vec3(1.0, 2.0, 3.0), vec3(4.0, 5.0, 6.0))",
    },
    {
      type: DATATYPE.MATRIX2x4,
      data: [
        [1, 2, 3, 4],
        [5, 6, 7, 8],
      ],
      struct: "struct sg_Mat2x4 { vec4 c0; vec4 c1; };",
      initializer:
        "sg_Mat2x4(vec4(1.0, 2.0, 3.0, 4.0), vec4(5.0, 6.0, 7.0, 8.0))",
    },
    {
      type: DATATYPE.MATRIX3x2,
      data: [
        [1, 2],
        [3, 4],
        [5, 6],
      ],
      struct: "struct sg_Mat3x2 { vec2 c0; vec2 c1; vec2 c2; };",
      initializer: "sg_Mat3x2(vec2(1.0, 2.0), vec2(3.0, 4.0), vec2(5.0, 6.0))",
    },
    {
      type: DATATYPE.MATRIX3x4,
      data: [
        [1, 2, 3, 4],
        [5, 6, 7, 8],
        [9, 10, 11, 12],
      ],
      struct: "struct sg_Mat3x4 { vec4 c0; vec4 c1; vec4 c2; };",
      initializer:
        "sg_Mat3x4(vec4(1.0, 2.0, 3.0, 4.0), vec4(5.0, 6.0, 7.0, 8.0), vec4(9.0, 10.0, 11.0, 12.0))",
    },
    {
      type: DATATYPE.MATRIX4x2,
      data: [
        [1, 2],
        [3, 4],
        [5, 6],
        [7, 8],
      ],
      struct: "struct sg_Mat4x2 { vec2 c0; vec2 c1; vec2 c2; vec2 c3; };",
      initializer:
        "sg_Mat4x2(vec2(1.0, 2.0), vec2(3.0, 4.0), vec2(5.0, 6.0), vec2(7.0, 8.0))",
    },
    {
      type: DATATYPE.MATRIX4x3,
      data: [
        [1, 2, 3],
        [4, 5, 6],
        [7, 8, 9],
        [10, 11, 12],
      ],
      struct: "struct sg_Mat4x3 { vec3 c0; vec3 c1; vec3 c2; vec3 c3; };",
      initializer:
        "sg_Mat4x3(vec3(1.0, 2.0, 3.0), vec3(4.0, 5.0, 6.0), vec3(7.0, 8.0, 9.0), vec3(10.0, 11.0, 12.0))",
    },
  ])(
    "emits a struct and column-major constructor for non-square matrix type $type",
    ({ type, data, struct, initializer }) => {
      const builder = Builder.from_generator(function* () {
        return main(
          (definition) => definition,
          function* () {
            yield* variable({ type })
              .assign(data as never)
              .as("matrix");
          },
        );
      });

      expect(builder.compile(GLSL100Compiler)).toBe(
        [
          struct,
          "void main() {",
          `    ${GLSL100_DATATYPE_MAP[type].value} matrix = ${initializer};`,
          "}",
        ].join("\n"),
      );
    },
  );

  it("injects arithmetic helpers for scalar and matching matrix operands", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const a = yield* variable({ type: DATATYPE.MATRIX3x2 }).as("a");
          const b = yield* variable({ type: DATATYPE.MATRIX3x2 }).as("b");
          const sum = yield* variable({ type: DATATYPE.MATRIX3x2 }).as("sum");
          const scaled = yield* variable({ type: DATATYPE.MATRIX3x2 }).as(
            "scaled",
          );

          yield* assignment({ left: sum, right: add(a, b) });
          yield* assignment({
            left: scaled,
            right: subtract(a, value({ type: DATATYPE.INT, data: 2 })),
          });
          yield* assignment({
            left: scaled,
            right: multiply(value({ type: DATATYPE.UINT, data: 3 }), a),
          });
          yield* assignment({
            left: scaled,
            right: divide(a, value({ type: DATATYPE.FLOAT, data: 2 })),
          });
          yield* assignment({ left: scaled, right: multiply(a, b) });
        },
      );
    });

    expect(builder.compile(GLSL100Compiler)).toBe(
      [
        "struct sg_Mat3x2 { vec2 c0; vec2 c1; vec2 c2; };",
        "sg_Mat3x2 sg_Mat3x2_add(sg_Mat3x2 a, sg_Mat3x2 b) {",
        "    return sg_Mat3x2(a.c0 + b.c0, a.c1 + b.c1, a.c2 + b.c2);",
        "}",
        "sg_Mat3x2 sg_Mat3x2_sub(sg_Mat3x2 a, float b) {",
        "    return sg_Mat3x2(a.c0 - b, a.c1 - b, a.c2 - b);",
        "}",
        "sg_Mat3x2 sg_Mat3x2_mul(float a, sg_Mat3x2 b) {",
        "    return sg_Mat3x2(a * b.c0, a * b.c1, a * b.c2);",
        "}",
        "sg_Mat3x2 sg_Mat3x2_div(sg_Mat3x2 a, float b) {",
        "    return sg_Mat3x2(a.c0 / b, a.c1 / b, a.c2 / b);",
        "}",
        "sg_Mat3x2 sg_Mat3x2_mul(sg_Mat3x2 a, sg_Mat3x2 b) {",
        "    return sg_Mat3x2(a.c0 * b.c0, a.c1 * b.c1, a.c2 * b.c2);",
        "}",
        "void main() {",
        "    sg_Mat3x2 a;",
        "    sg_Mat3x2 b;",
        "    sg_Mat3x2 sum;",
        "    sg_Mat3x2 scaled;",
        "    sum = sg_Mat3x2_add(a, b);",
        "    scaled = sg_Mat3x2_sub(a, float(2));",
        "    scaled = sg_Mat3x2_mul(float(3), a);",
        "    scaled = sg_Mat3x2_div(a, 2.0);",
        "    scaled = sg_Mat3x2_mul(a, b);",
        "}",
      ].join("\n"),
    );
  });

  it("lowers nested non-square matrix operations using inferred expression types", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const a = yield* variable({ type: DATATYPE.MATRIX2x3 }).as("a");
          const b = yield* variable({ type: DATATYPE.MATRIX2x3 }).as("b");
          const result = yield* variable({ type: DATATYPE.MATRIX2x3 }).as(
            "result",
          );

          yield* assignment({
            left: result,
            right: add(
              multiply(a, value({ type: DATATYPE.FLOAT, data: 2 })) as never,
              subtract(b, a) as never,
            ),
          });
        },
      );
    });

    expect(builder.compile(GLSL100Compiler)).toBe(
      [
        "struct sg_Mat2x3 { vec3 c0; vec3 c1; };",
        "sg_Mat2x3 sg_Mat2x3_mul(sg_Mat2x3 a, float b) {",
        "    return sg_Mat2x3(a.c0 * b, a.c1 * b);",
        "}",
        "sg_Mat2x3 sg_Mat2x3_sub(sg_Mat2x3 a, sg_Mat2x3 b) {",
        "    return sg_Mat2x3(a.c0 - b.c0, a.c1 - b.c1);",
        "}",
        "sg_Mat2x3 sg_Mat2x3_add(sg_Mat2x3 a, sg_Mat2x3 b) {",
        "    return sg_Mat2x3(a.c0 + b.c0, a.c1 + b.c1);",
        "}",
        "void main() {",
        "    sg_Mat2x3 a;",
        "    sg_Mat2x3 b;",
        "    sg_Mat2x3 result;",
        "    result = sg_Mat2x3_add(sg_Mat2x3_mul(a, 2.0), sg_Mat2x3_sub(b, a));",
        "}",
      ].join("\n"),
    );
  });

  it("lowers non-square matrix equality comparisons through helper functions", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const a = yield* variable({ type: DATATYPE.MATRIX2x4 }).as("a");
          const b = yield* variable({ type: DATATYPE.MATRIX2x4 }).as("b");
          const same = yield* variable({ type: DATATYPE.BOOL }).as("same");
          const different = yield* variable({ type: DATATYPE.BOOL }).as(
            "different",
          );

          yield* assignment({ left: same, right: eq(a, b) });
          yield* assignment({ left: different, right: neq(a, b) });
        },
      );
    });

    expect(builder.compile(GLSL100Compiler)).toBe(
      [
        "struct sg_Mat2x4 { vec4 c0; vec4 c1; };",
        "bool sg_Mat2x4_eq(sg_Mat2x4 a, sg_Mat2x4 b) {",
        "    return a.c0 == b.c0 && a.c1 == b.c1;",
        "}",
        "bool sg_Mat2x4_neq(sg_Mat2x4 a, sg_Mat2x4 b) {",
        "    return a.c0 != b.c0 || a.c1 != b.c1;",
        "}",
        "void main() {",
        "    sg_Mat2x4 a;",
        "    sg_Mat2x4 b;",
        "    bool same;",
        "    bool different;",
        "    same = sg_Mat2x4_eq(a, b);",
        "    different = sg_Mat2x4_neq(a, b);",
        "}",
      ].join("\n"),
    );
  });

  it("supports non-square matrices in function signatures, returns, and calls", () => {
    const builder = Builder.from_generator(function* () {
      const helper = yield* fn(
        (definition) =>
          definition
            .withArg({ name: "m", type: DATATYPE.MATRIX2x3 })
            .withReturn(DATATYPE.MATRIX2x3),
        function* (m) {
          return m;
        },
      ).as("helper");

      return main(
        (definition) => definition,
        function* () {
          const input = yield* variable({ type: DATATYPE.MATRIX2x3 })
            .assign([
              [1, 2, 3],
              [4, 5, 6],
            ])
            .as("input");
          const output = yield* variable({ type: DATATYPE.MATRIX2x3 }).as(
            "output",
          );

          yield* assignment({ left: output, right: call(helper, input) });
        },
      );
    });

    expect(builder.compile(GLSL100Compiler)).toBe(
      [
        "struct sg_Mat2x3 { vec3 c0; vec3 c1; };",
        "sg_Mat2x3 helper(sg_Mat2x3 m) {",
        "    return m;",
        "}",
        "void main() {",
        "    sg_Mat2x3 input = sg_Mat2x3(vec3(1.0, 2.0, 3.0), vec3(4.0, 5.0, 6.0));",
        "    sg_Mat2x3 output;",
        "    output = helper(input);",
        "}",
      ].join("\n"),
    );
  });

  it("uses the closest supported sampler types for sampler declarations", () => {
    const builder = Builder.from_generator(function* () {
      yield* uniform({ type: DATATYPE.SAMPLER_2D }).as("s2d");
      yield* uniform({ type: DATATYPE.INT_SAMPLER_2D }).as("is2d");
      yield* uniform({ type: DATATYPE.UINT_SAMPLER_2D }).as("us2d");
      yield* uniform({ type: DATATYPE.SAMPLER_3D }).as("s3d");
      yield* uniform({ type: DATATYPE.INT_SAMPLER_3D }).as("is3d");
      yield* uniform({ type: DATATYPE.UINT_SAMPLER_3D }).as("us3d");
      yield* uniform({ type: DATATYPE.SAMPLER_CUBE }).as("scube");
      yield* uniform({ type: DATATYPE.INT_SAMPLER_CUBE }).as("iscube");
      yield* uniform({ type: DATATYPE.UINT_SAMPLER_CUBE }).as("uscube");

      return main(
        (definition) => definition,
        function* () {},
      );
    });

    expect(builder.compile(GLSL100Compiler)).toBe(
      [
        "uniform sampler2D s2d;",
        "uniform sampler2D is2d;",
        "uniform sampler2D us2d;",
        "uniform sampler2D s3d;",
        "uniform sampler2D is3d;",
        "uniform sampler2D us3d;",
        "uniform samplerCube scube;",
        "uniform samplerCube iscube;",
        "uniform samplerCube uscube;",
        "void main() {",
        "}",
      ].join("\n"),
    );
  });

  it("lowers integer modulo to a GLSL 1.00 helper function", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const a = yield* variable({ type: DATATYPE.UINT }).assign(7).as("a");
          const b = yield* variable({ type: DATATYPE.UINT }).assign(3).as("b");
          const rem = yield* variable({ type: DATATYPE.UINT }).as("rem");
          const v1 = yield* variable({ type: DATATYPE.UINT_VEC2 }).as("v1");
          const v2 = yield* variable({ type: DATATYPE.UINT_VEC2 }).as("v2");
          const vrem = yield* variable({ type: DATATYPE.UINT_VEC2 }).as("vrem");

          yield* assignment({ left: rem, right: modulo(a, b) });
          yield* assignment({ left: vrem, right: modulo(v1, v2) });
        },
      );
    });

    expect(builder.compile(GLSL100Compiler)).toBe(
      [
        "int sg_mod_int_int(int a, int b) {",
        "    return a - b * (a / b);",
        "}",
        "ivec2 sg_mod_ivec2_ivec2(ivec2 a, ivec2 b) {",
        "    return a - b * (a / b);",
        "}",
        "void main() {",
        "    int a = 7;",
        "    int b = 3;",
        "    int rem;",
        "    ivec2 v1;",
        "    ivec2 v2;",
        "    ivec2 vrem;",
        "    rem = sg_mod_int_int(a, b);",
        "    vrem = sg_mod_ivec2_ivec2(v1, v2);",
        "}",
      ].join("\n"),
    );
  });

  it("lowers modulo between mixed scalar and vector integer operands", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const scalar = yield* variable({ type: DATATYPE.UINT })
            .assign(7)
            .as("scalar");
          const vec = yield* variable({ type: DATATYPE.UINT_VEC2 })
            .assign([7, 5])
            .as("vec");
          const result = yield* variable({ type: DATATYPE.UINT_VEC2 }).as(
            "result",
          );
          const other = yield* variable({ type: DATATYPE.UINT_VEC2 }).as(
            "other",
          );

          yield* assignment({
            left: result,
            right: modulo(scalar, vec),
          });
          yield* assignment({
            left: other,
            right: modulo(vec, scalar),
          });
        },
      );
    });

    expect(builder.compile(GLSL100Compiler)).toBe(
      [
        "ivec2 sg_mod_int_ivec2(int a, ivec2 b) {",
        "    return ivec2(a) - b * (ivec2(a) / b);",
        "}",
        "ivec2 sg_mod_ivec2_int(ivec2 a, int b) {",
        "    return a - b * (a / b);",
        "}",
        "void main() {",
        "    int scalar = 7;",
        "    ivec2 vec = ivec2(7, 5);",
        "    ivec2 result;",
        "    ivec2 other;",
        "    result = sg_mod_int_ivec2(scalar, vec);",
        "    other = sg_mod_ivec2_int(vec, scalar);",
        "}",
      ].join("\n"),
    );
  });

  it("throws a clear error for mismatched modulo vector sizes", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const vec2 = yield* variable({ type: DATATYPE.UINT_VEC2 }).as("v2");
          const vec3 = yield* variable({ type: DATATYPE.UINT_VEC3 }).as("v3");
          const result = yield* variable({ type: DATATYPE.UINT_VEC2 }).as(
            "result",
          );

          yield* assignment({
            left: result,
            right: modulo(vec2, vec3),
          });
        },
      );
    });

    expect(() => builder.compile(GLSL100Compiler)).toThrow(
      /"%" requires matching integer vector sizes, received UINT_VEC2 and UINT_VEC3/,
    );
  });

  it("keeps GLSL 3.00 output unchanged for emulated types", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const count = yield* variable({ type: DATATYPE.UINT })
            .assign(3)
            .as("count");
          const matrix = yield* variable({ type: DATATYPE.MATRIX2x3 })
            .assign([
              [1, 2, 3],
              [4, 5, 6],
            ])
            .as("matrix");
          const sum = yield* variable({ type: DATATYPE.MATRIX2x3 }).as("sum");

          yield* assignment({
            left: count,
            right: add(count, value({ type: DATATYPE.UINT, data: 2 })),
          });
          yield* assignment({ left: sum, right: add(matrix, matrix) });
        },
      );
    });

    expect(builder.compile(GLSL300Compiler)).toBe(
      [
        "void main() {",
        "    uint count = 3u;",
        "    mat2x3 matrix = mat2x3(1.0, 2.0, 3.0, 4.0, 5.0, 6.0);",
        "    mat2x3 sum;",
        "    count = (count + 2u);",
        "    sum = (matrix + matrix);",
        "}",
      ].join("\n"),
    );
  });

  it("throws a clear error when a matrix value has the wrong element count", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          yield* variable({ type: DATATYPE.MATRIX2x3 })
            .assign([
              [1, 2, 3],
              [4, 5],
            ] as never)
            .as("broken");
        },
      );
    });

    expect(() => builder.compile(GLSL100Compiler)).toThrow(
      /MATRIX2x3 expects 6 elements, received 5/,
    );
  });

  it("throws a clear error for operations with mismatched matrix operands", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const a = yield* variable({ type: DATATYPE.MATRIX2x3 }).as("a");
          const b = yield* variable({ type: DATATYPE.MATRIX2x4 }).as("b");
          const target = yield* variable({ type: DATATYPE.MATRIX2x3 }).as(
            "target",
          );

          yield* assignment({ left: target, right: add(a, b) });
        },
      );
    });

    expect(() => builder.compile(GLSL100Compiler)).toThrow(
      /between different non-square matrix types \(MATRIX2x3 and MATRIX2x4\)/,
    );
  });

  it("throws a clear error for operators unsupported on non-square matrices", () => {
    const builder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const a = yield* variable({ type: DATATYPE.MATRIX2x3 }).as("a");
          const b = yield* variable({ type: DATATYPE.MATRIX2x3 }).as("b");

          yield* assignment({ left: a, right: modulo(a, b) });
        },
      );
    });

    expect(() => builder.compile(GLSL100Compiler)).toThrow(
      /operator "%" is not supported for non-square matrix type MATRIX2x3/,
    );

    const relationalBuilder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const a = yield* variable({ type: DATATYPE.MATRIX2x3 }).as("a");
          const b = yield* variable({ type: DATATYPE.MATRIX2x3 }).as("b");
          const flag = yield* variable({ type: DATATYPE.BOOL }).as("flag");

          yield* assignment({
            left: flag,
            right: lt(a as never, b as never),
          });
        },
      );
    });

    expect(() => relationalBuilder.compile(GLSL100Compiler)).toThrow(
      /operator "<" is not supported for non-square matrix type MATRIX2x3/,
    );
  });

  it("throws a clear error for float modulo and untyped matrix operands", () => {
    const floatModuloBuilder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const result = yield* variable({ type: DATATYPE.FLOAT }).as("result");

          yield* assignment({
            left: result,
            right: modulo(
              value({ type: DATATYPE.FLOAT, data: 1.5 }),
              value({ type: DATATYPE.FLOAT, data: 2 }),
            ),
          });
        },
      );
    });

    expect(() => floatModuloBuilder.compile(GLSL100Compiler)).toThrow(
      /"%" requires integer operands, received FLOAT and FLOAT/,
    );

    const untypedOperandBuilder = Builder.from_generator(function* () {
      return main(
        (definition) => definition,
        function* () {
          const a = yield* variable({ type: DATATYPE.MATRIX2x3 }).as("a");
          const result = yield* variable({ type: DATATYPE.MATRIX2x3 }).as(
            "result",
          );

          yield* assignment({
            left: result,
            right: add(a, call("makeMatrix") as never),
          });
        },
      );
    });

    expect(() => untypedOperandBuilder.compile(GLSL100Compiler)).toThrow(
      /cannot lower "\+" on a non-square matrix because the other operand type could not be determined/,
    );
  });
});
