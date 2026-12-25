import { DATATYPE } from "@/types.js";
import { createCompiler } from "./compiler.js";
import { GLSL300_DATATYPE_MAP } from "./GLSL300.compiler.js";
import { type DatatypeMap } from "./common.js";
import {
  formatGlsl100BinaryOperation,
  formatGlsl100Scalar,
  formatGlsl100Value,
  getGlsl100MatrixStructDependency,
} from "./GLSL100.emulation.js";
import { KEYWORD, type CompilerKeywordMap } from "./keyword.js";

export const GLSL100_DATATYPE_MAP = {
  ...GLSL300_DATATYPE_MAP,

  // GLSL ES 1.00 has no unsigned integer types. Unsigned scalars/vectors are
  // lowered to their signed counterparts; unsigned literals are emitted as
  // plain signed integer literals.
  [DATATYPE.UINT]: { value: "int" },
  [DATATYPE.UINT_VEC2]: { value: "ivec2" },
  [DATATYPE.UINT_VEC3]: { value: "ivec3" },
  [DATATYPE.UINT_VEC4]: { value: "ivec4" },

  // Non-square matrices do not exist in GLSL ES 1.00. Each is represented by
  // a generated struct with vecN fields (one per matrix column).
  [DATATYPE.MATRIX2x3]: {
    value: "sg_Mat2x3",
    depends: [getGlsl100MatrixStructDependency(DATATYPE.MATRIX2x3)],
  },
  [DATATYPE.MATRIX2x4]: {
    value: "sg_Mat2x4",
    depends: [getGlsl100MatrixStructDependency(DATATYPE.MATRIX2x4)],
  },
  [DATATYPE.MATRIX3x2]: {
    value: "sg_Mat3x2",
    depends: [getGlsl100MatrixStructDependency(DATATYPE.MATRIX3x2)],
  },
  [DATATYPE.MATRIX3x4]: {
    value: "sg_Mat3x4",
    depends: [getGlsl100MatrixStructDependency(DATATYPE.MATRIX3x4)],
  },
  [DATATYPE.MATRIX4x2]: {
    value: "sg_Mat4x2",
    depends: [getGlsl100MatrixStructDependency(DATATYPE.MATRIX4x2)],
  },
  [DATATYPE.MATRIX4x3]: {
    value: "sg_Mat4x3",
    depends: [getGlsl100MatrixStructDependency(DATATYPE.MATRIX4x3)],
  },

  // Closest available sampler types for 3D and integer samplers.
  [DATATYPE.INT_SAMPLER_2D]: { value: "sampler2D" },
  [DATATYPE.UINT_SAMPLER_2D]: { value: "sampler2D" },

  [DATATYPE.SAMPLER_3D]: { value: "sampler2D" },
  [DATATYPE.INT_SAMPLER_3D]: { value: "sampler2D" },
  [DATATYPE.UINT_SAMPLER_3D]: { value: "sampler2D" },

  [DATATYPE.INT_SAMPLER_CUBE]: { value: "samplerCube" },
  [DATATYPE.UINT_SAMPLER_CUBE]: { value: "samplerCube" },
} as const satisfies DatatypeMap;

const GLSL100_KEYWORD_MAP = {
  [KEYWORD.INPUT]: "attribute",
  [KEYWORD.OUTPUT]: "varying",
} as const satisfies CompilerKeywordMap;

export const GLSL100Compiler = createCompiler({
  handlers: {
    keywordParser: (keyword) => GLSL100_KEYWORD_MAP[keyword],
    datatypeParser: (datatype) => GLSL100_DATATYPE_MAP[datatype],
    scalarFormatter: formatGlsl100Scalar,
    valueFormatter: formatGlsl100Value,
    binaryOperationFormatter: formatGlsl100BinaryOperation,
  },
});
