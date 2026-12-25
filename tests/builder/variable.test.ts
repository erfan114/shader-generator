import { describe, expect, it } from "vitest";

import { variable } from "@/builder/nodes/variable.node.js";
import {
  type DatatypeValueType,
  VALUE_DATATYPE,
  type ValueDatatype,
} from "@/builder/nodes/value.node.js";
import { DATATYPE } from "@/types.js";

type VariableValueCase = {
  name: string;
  type: ValueDatatype;
  value: DatatypeValueType<ValueDatatype>;
};

const VARIABLE_VALUE_CASES: VariableValueCase[] = [
  { name: "FLOAT", type: DATATYPE.FLOAT, value: 1.5 },
  { name: "INT", type: DATATYPE.INT, value: -2 },
  { name: "UINT", type: DATATYPE.UINT, value: 3 },
  { name: "BOOL", type: DATATYPE.BOOL, value: true },

  { name: "VEC2", type: DATATYPE.VEC2, value: [1.5, 2.5] },
  { name: "VEC3", type: DATATYPE.VEC3, value: [1.5, 2.5, 3.5] },
  { name: "VEC4", type: DATATYPE.VEC4, value: [1.5, 2.5, 3.5, 4.5] },

  { name: "INT_VEC2", type: DATATYPE.INT_VEC2, value: [1, 2] },
  { name: "INT_VEC3", type: DATATYPE.INT_VEC3, value: [1, 2, 3] },
  { name: "INT_VEC4", type: DATATYPE.INT_VEC4, value: [1, 2, 3, 4] },

  { name: "UINT_VEC2", type: DATATYPE.UINT_VEC2, value: [1, 2] },
  { name: "UINT_VEC3", type: DATATYPE.UINT_VEC3, value: [1, 2, 3] },
  { name: "UINT_VEC4", type: DATATYPE.UINT_VEC4, value: [1, 2, 3, 4] },

  { name: "BOOL_VEC2", type: DATATYPE.BOOL_VEC2, value: [true, false] },
  { name: "BOOL_VEC3", type: DATATYPE.BOOL_VEC3, value: [true, false, true] },
  {
    name: "BOOL_VEC4",
    type: DATATYPE.BOOL_VEC4,
    value: [true, false, true, false],
  },

  {
    name: "MATRIX2",
    type: DATATYPE.MATRIX2,
    value: [
      [1, 2],
      [3, 4],
    ],
  },
  {
    name: "MATRIX3",
    type: DATATYPE.MATRIX3,
    value: [
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
    ],
  },
  {
    name: "MATRIX4",
    type: DATATYPE.MATRIX4,
    value: [
      [1, 2, 3, 4],
      [5, 6, 7, 8],
      [9, 10, 11, 12],
      [13, 14, 15, 16],
    ],
  },
  {
    name: "MATRIX2x3",
    type: DATATYPE.MATRIX2x3,
    value: [
      [1, 2, 3],
      [4, 5, 6],
    ],
  },
  {
    name: "MATRIX2x4",
    type: DATATYPE.MATRIX2x4,
    value: [
      [1, 2, 3, 4],
      [5, 6, 7, 8],
    ],
  },
  {
    name: "MATRIX3x2",
    type: DATATYPE.MATRIX3x2,
    value: [
      [1, 2],
      [3, 4],
      [5, 6],
    ],
  },
  {
    name: "MATRIX3x4",
    type: DATATYPE.MATRIX3x4,
    value: [
      [1, 2, 3, 4],
      [5, 6, 7, 8],
      [9, 10, 11, 12],
    ],
  },
  {
    name: "MATRIX4x2",
    type: DATATYPE.MATRIX4x2,
    value: [
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ],
  },
  {
    name: "MATRIX4x3",
    type: DATATYPE.MATRIX4x3,
    value: [
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
      [10, 11, 12],
    ],
  },
];

describe("Variable", () => {
  const TEST_NAME = "value1";
  const TEST_VALUE = 1;
  const TEST_TYPE = DATATYPE.FLOAT;

  it("should have no alias and value within current type", () => {
    const target = variable({ type: DATATYPE.FLOAT });

    expect(target.data.type).toBe(TEST_TYPE);
    expect(target.data.name).toBeUndefined();
    expect(target.data.value).toBeUndefined();
  });

  it("should have a value within current type", () => {
    const target = variable({ type: TEST_TYPE }).assign(TEST_VALUE);

    expect(target.data.type).toBe(TEST_TYPE);
    expect(target.data.name).toBeUndefined();
    expect(target.data.value).toBe(TEST_VALUE);
  });

  it("should have an alias within current type", () => {
    const target = variable({ type: TEST_TYPE }).as(TEST_NAME);

    expect(target.data.type).toBe(TEST_TYPE);
    expect(target.data.name).toBe(TEST_NAME);
    expect(target.data.value).toBeUndefined();
  });

  it("should have a name and an alias within current type", () => {
    const target = variable({ type: TEST_TYPE })
      .assign(TEST_VALUE)
      .as(TEST_NAME);

    expect(target.data.type).toBe(TEST_TYPE);
    expect(target.data.name).toBe(TEST_NAME);
    expect(target.data.value).toBe(TEST_VALUE);
  });

  it("should cover every compatible value datatype", () => {
    const testedTypes = new Set(VARIABLE_VALUE_CASES.map(({ type }) => type));
    const supportedTypes = new Set(Object.values(VALUE_DATATYPE));

    expect(testedTypes).toEqual(supportedTypes);
    expect(VARIABLE_VALUE_CASES).toHaveLength(supportedTypes.size);
  });

  it.each(VARIABLE_VALUE_CASES)(
    "should assign a compatible $name value",
    ({ type, value }) => {
      const target = variable({ type }).assign(value);

      expect(target.data.type).toBe(type);
      expect(target.data.name).toBeUndefined();
      expect(target.data.value).toBe(value);
    },
  );
});
