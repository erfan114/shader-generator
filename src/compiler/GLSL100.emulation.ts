import type { ValueDatatype } from "@/builder/nodes/value.node.js";
import { DATATYPE } from "@/types.js";

import {
  flattenValue,
  formatDefaultScalar,
  type BinaryOperationInfo,
  type ScalarKind,
} from "./common.js";
import type { CompilerContext } from "./context.js";
import { createDependency, type Dependency } from "./dependency.js";
import { emitBlock, emitLine } from "./emitter.js";

type MatrixShape = {
  columns: number;
  rows: number;
};

export type NonSquareMatrixDatatype =
  | typeof DATATYPE.MATRIX2x3
  | typeof DATATYPE.MATRIX2x4
  | typeof DATATYPE.MATRIX3x2
  | typeof DATATYPE.MATRIX3x4
  | typeof DATATYPE.MATRIX4x2
  | typeof DATATYPE.MATRIX4x3;

// GLSL names matrices as mat<columns>x<rows>. Scalar constructors fill the
// matrix column by column, which also matches the nested row/column data shape
// used by the builder structures.
const MATRIX_SHAPES: Record<NonSquareMatrixDatatype, MatrixShape> = {
  [DATATYPE.MATRIX2x3]: { columns: 2, rows: 3 },
  [DATATYPE.MATRIX2x4]: { columns: 2, rows: 4 },
  [DATATYPE.MATRIX3x2]: { columns: 3, rows: 2 },
  [DATATYPE.MATRIX3x4]: { columns: 3, rows: 4 },
  [DATATYPE.MATRIX4x2]: { columns: 4, rows: 2 },
  [DATATYPE.MATRIX4x3]: { columns: 4, rows: 3 },
};

const DATATYPE_NAMES = new Map<number, string>(
  Object.entries(DATATYPE).map(([name, value]) => [value, name] as const),
);

function getDatatypeName(type: ValueDatatype): string {
  return DATATYPE_NAMES.get(type) ?? String(type);
}

export function isNonSquareMatrixDatatype(
  type: ValueDatatype,
): type is NonSquareMatrixDatatype {
  return type in MATRIX_SHAPES;
}

export function getGlsl100MatrixStructName(
  type: NonSquareMatrixDatatype,
): string {
  const { columns, rows } = MATRIX_SHAPES[type];

  return `sg_Mat${columns}x${rows}`;
}

// * DEPENDENCIES
const dependencyCache = new Map<string, Dependency>();

function getCachedDependency(
  key: string,
  create: () => Dependency,
): Dependency {
  const cached = dependencyCache.get(key);

  if (cached) {
    return cached;
  }

  const dependency = create();

  dependencyCache.set(key, dependency);

  return dependency;
}

export function getGlsl100MatrixStructDependency(
  type: NonSquareMatrixDatatype,
): Dependency {
  return getCachedDependency(`struct:${type}`, () => {
    const { columns, rows } = MATRIX_SHAPES[type];
    const structName = getGlsl100MatrixStructName(type);
    const fields = Array.from(
      { length: columns },
      (_, columnIndex) => `vec${rows} c${columnIndex};`,
    ).join(" ");

    return createDependency(
      emitLine({ content: `struct ${structName} { ${fields} };` }),
    );
  });
}

type MatrixArithmeticHelper = "add" | "sub" | "mul" | "div";
type MatrixEqualityHelper = "eq" | "neq";
type MatrixHelper = MatrixArithmeticHelper | MatrixEqualityHelper;
type MatrixHelperSide = "matrix_matrix" | "matrix_scalar" | "scalar_matrix";

function getMatrixHelperDependency(
  type: NonSquareMatrixDatatype,
  helper: MatrixHelper,
  side: MatrixHelperSide,
): Dependency {
  return getCachedDependency(`helper:${type}:${helper}:${side}`, () => {
    const { columns } = MATRIX_SHAPES[type];
    const structName = getGlsl100MatrixStructName(type);
    const functionName = `${structName}_${helper}`;

    if (helper === "eq" || helper === "neq") {
      const comparison = helper === "eq" ? "==" : "!=";
      const conjunction = helper === "eq" ? " && " : " || ";
      const comparisons = Array.from(
        { length: columns },
        (_, columnIndex) => `a.c${columnIndex} ${comparison} b.c${columnIndex}`,
      ).join(conjunction);

      return createDependency(
        emitBlock({
          header: emitLine({
            content: `bool ${functionName}(${structName} a, ${structName} b)`,
          }),
          body: [emitLine({ content: `return ${comparisons};` })],
        }),
      );
    }

    const operator = {
      add: "+",
      sub: "-",
      mul: "*",
      div: "/",
    }[helper];
    const parameters =
      side === "matrix_matrix"
        ? `${structName} a, ${structName} b`
        : side === "matrix_scalar"
          ? `${structName} a, float b`
          : `float a, ${structName} b`;
    const terms = Array.from({ length: columns }, (_, columnIndex) => {
      if (side === "matrix_matrix") {
        return `a.c${columnIndex} ${operator} b.c${columnIndex}`;
      }

      if (side === "matrix_scalar") {
        return `a.c${columnIndex} ${operator} b`;
      }

      return `a ${operator} b.c${columnIndex}`;
    });

    return createDependency(
      emitBlock({
        header: emitLine({
          content: `${structName} ${functionName}(${parameters})`,
        }),
        body: [
          emitLine({
            content: `return ${structName}(${terms.join(", ")});`,
          }),
        ],
      }),
    );
  });
}

type IntegerVectorWidth = 0 | 2 | 3 | 4;

function getIntegerVectorWidth(
  type: ValueDatatype,
): IntegerVectorWidth | undefined {
  switch (type) {
    case DATATYPE.INT:
    case DATATYPE.UINT:
      return 0;

    case DATATYPE.INT_VEC2:
    case DATATYPE.UINT_VEC2:
      return 2;

    case DATATYPE.INT_VEC3:
    case DATATYPE.UINT_VEC3:
      return 3;

    case DATATYPE.INT_VEC4:
    case DATATYPE.UINT_VEC4:
      return 4;

    default:
      return undefined;
  }
}

function getIntegerTypeName(width: IntegerVectorWidth): string {
  return width === 0 ? "int" : `ivec${width}`;
}

function getModuloHelperDependency(
  leftName: string,
  rightName: string,
  resultWidth: IntegerVectorWidth,
): Dependency {
  return getCachedDependency(`modulo:${leftName}:${rightName}`, () => {
    const resultName = getIntegerTypeName(resultWidth);
    const body =
      leftName === "int" && rightName !== "int"
        ? `${resultName}(a) - b * (${resultName}(a) / b)`
        : "a - b * (a / b)";

    return createDependency(
      emitBlock({
        header: emitLine({
          content: `${resultName} sg_mod_${leftName}_${rightName}(${leftName} a, ${rightName} b)`,
        }),
        body: [emitLine({ content: `return ${body};` })],
      }),
    );
  });
}

// * FORMATTERS
export function formatGlsl100Scalar(
  kind: ScalarKind,
  value: unknown,
): string | undefined {
  if (kind !== "uint") {
    return undefined;
  }

  // GLSL ES 1.00 has no unsigned integer literals; lower to a signed int.
  return formatDefaultScalar("int", value);
}

export function formatGlsl100Value(
  context: CompilerContext,
  type: ValueDatatype,
  value: unknown,
): string | undefined {
  if (!isNonSquareMatrixDatatype(type)) {
    return undefined;
  }

  const { rows, columns } = MATRIX_SHAPES[type];
  const elements = flattenValue(value);

  if (elements.length !== rows * columns) {
    throw new Error(
      `GLSL ES 1.00 emulation: ${getDatatypeName(type)} expects ${
        rows * columns
      } elements, received ${elements.length}.`,
    );
  }

  // Match native GLSL matrix constructor ordering: scalar elements fill
  // columns consecutively.
  const columnVectors = Array.from({ length: columns }, (_, columnIndex) => {
    const columnElements = elements
      .slice(columnIndex * rows, (columnIndex + 1) * rows)
      .map((entry) => context.formatScalar("float", entry));

    return `vec${rows}(${columnElements.join(", ")})`;
  });

  return `${getGlsl100MatrixStructName(type)}(${columnVectors.join(", ")})`;
}

const MATRIX_ARITHMETIC_HELPERS: Record<string, MatrixArithmeticHelper> = {
  "+": "add",
  "-": "sub",
  "*": "mul",
  "/": "div",
};

const MATRIX_EQUALITY_HELPERS: Record<string, MatrixEqualityHelper> = {
  "==": "eq",
  "!=": "neq",
};

const CONVERTED_OPERATORS = new Set([
  "+",
  "-",
  "*",
  "/",
  "==",
  "!=",
  "<",
  "<=",
  ">",
  ">=",
]);

type NumericCategory = "float" | "int" | "bool";

function getNumericCategory(type: ValueDatatype): NumericCategory {
  switch (type) {
    case DATATYPE.BOOL:
    case DATATYPE.BOOL_VEC2:
    case DATATYPE.BOOL_VEC3:
    case DATATYPE.BOOL_VEC4:
      return "bool";

    case DATATYPE.INT:
    case DATATYPE.UINT:
    case DATATYPE.INT_VEC2:
    case DATATYPE.INT_VEC3:
    case DATATYPE.INT_VEC4:
    case DATATYPE.UINT_VEC2:
    case DATATYPE.UINT_VEC3:
    case DATATYPE.UINT_VEC4:
      return "int";

    default:
      return "float";
  }
}

function isNumericScalarDatatype(type: ValueDatatype): boolean {
  return (
    type === DATATYPE.FLOAT || type === DATATYPE.INT || type === DATATYPE.UINT
  );
}

/**
 * GLSL ES 1.00 has no implicit int-to-float conversions, so integer-like
 * operands that participate in float arithmetic or comparisons must be
 * converted explicitly.
 */
function toFloatExpression(type: ValueDatatype, source: string): string {
  switch (type) {
    case DATATYPE.INT:
    case DATATYPE.UINT:
      return `float(${source})`;

    case DATATYPE.INT_VEC2:
    case DATATYPE.UINT_VEC2:
      return `vec2(${source})`;

    case DATATYPE.INT_VEC3:
    case DATATYPE.UINT_VEC3:
      return `vec3(${source})`;

    case DATATYPE.INT_VEC4:
    case DATATYPE.UINT_VEC4:
      return `vec4(${source})`;

    default:
      return source;
  }
}

function formatMatrixHelperCall(
  context: CompilerContext,
  matrixType: NonSquareMatrixDatatype,
  helper: MatrixHelper,
  side: MatrixHelperSide,
  left: string,
  right: string,
): string {
  // Register the struct dependency before the helper function so the struct
  // definition is always emitted first.
  context.parseDatatype(matrixType);
  context.dependencies.add([
    getMatrixHelperDependency(matrixType, helper, side),
  ]);

  const structName = getGlsl100MatrixStructName(matrixType);

  return `${structName}_${helper}(${left}, ${right})`;
}

function formatGlsl100Modulo(
  context: CompilerContext,
  info: BinaryOperationInfo,
  leftType: ValueDatatype,
  rightType: ValueDatatype,
): string {
  const leftWidth = getIntegerVectorWidth(leftType);
  const rightWidth = getIntegerVectorWidth(rightType);

  if (leftWidth === undefined || rightWidth === undefined) {
    throw new Error(
      `GLSL ES 1.00 emulation: "%" requires integer operands, received ${getDatatypeName(
        leftType,
      )} and ${getDatatypeName(rightType)}.`,
    );
  }

  if (leftWidth !== 0 && rightWidth !== 0 && leftWidth !== rightWidth) {
    throw new Error(
      `GLSL ES 1.00 emulation: "%" requires matching integer vector sizes, received ${getDatatypeName(
        leftType,
      )} and ${getDatatypeName(rightType)}.`,
    );
  }

  const resultWidth = leftWidth === 0 ? rightWidth : leftWidth;
  const leftName = getIntegerTypeName(leftWidth);
  const rightName = getIntegerTypeName(rightWidth);

  context.dependencies.add([
    getModuloHelperDependency(leftName, rightName, resultWidth),
  ]);

  return `sg_mod_${leftName}_${rightName}(${info.left}, ${info.right})`;
}

function formatGlsl100MatrixOperation(
  context: CompilerContext,
  info: BinaryOperationInfo,
  leftType: ValueDatatype,
  rightType: ValueDatatype,
): string | undefined {
  const { operator, left, right } = info;
  const leftMatrix = isNonSquareMatrixDatatype(leftType) ? leftType : undefined;
  const rightMatrix = isNonSquareMatrixDatatype(rightType)
    ? rightType
    : undefined;

  if (!leftMatrix && !rightMatrix) {
    return undefined;
  }

  const arithmeticHelper = MATRIX_ARITHMETIC_HELPERS[operator];
  const equalityHelper = MATRIX_EQUALITY_HELPERS[operator];

  if (arithmeticHelper) {
    if (leftMatrix && rightMatrix) {
      if (leftMatrix !== rightMatrix) {
        throw new Error(
          `GLSL ES 1.00 emulation: "${operator}" between different non-square matrix types (${getDatatypeName(
            leftMatrix,
          )} and ${getDatatypeName(rightMatrix)}) is not supported.`,
        );
      }

      return formatMatrixHelperCall(
        context,
        leftMatrix,
        arithmeticHelper,
        "matrix_matrix",
        left,
        right,
      );
    }

    const matrixType = leftMatrix ?? rightMatrix;

    if (!matrixType) {
      return undefined;
    }

    const scalarType = leftMatrix ? rightType : leftType;

    if (!isNumericScalarDatatype(scalarType)) {
      throw new Error(
        `GLSL ES 1.00 emulation: "${operator}" between non-square matrix ${getDatatypeName(
          matrixType,
        )} and ${getDatatypeName(scalarType)} is not supported.`,
      );
    }

    if (leftMatrix) {
      const scalar = toFloatExpression(scalarType, right);

      return formatMatrixHelperCall(
        context,
        matrixType,
        arithmeticHelper,
        "matrix_scalar",
        left,
        scalar,
      );
    }

    const scalar = toFloatExpression(scalarType, left);

    return formatMatrixHelperCall(
      context,
      matrixType,
      arithmeticHelper,
      "scalar_matrix",
      scalar,
      right,
    );
  }

  if (equalityHelper) {
    if (!leftMatrix || !rightMatrix || leftMatrix !== rightMatrix) {
      throw new Error(
        `GLSL ES 1.00 emulation: "${operator}" requires both operands to have the same non-square matrix type.`,
      );
    }

    return formatMatrixHelperCall(
      context,
      leftMatrix,
      equalityHelper,
      "matrix_matrix",
      left,
      right,
    );
  }

  const matrixType = leftMatrix ?? rightMatrix;

  throw new Error(
    `GLSL ES 1.00 emulation: operator "${operator}" is not supported for non-square matrix type ${
      matrixType ? getDatatypeName(matrixType) : "unknown"
    }.`,
  );
}

export function formatGlsl100BinaryOperation(
  context: CompilerContext,
  info: BinaryOperationInfo,
): string | undefined {
  const { operator, left, right, leftType, rightType } = info;
  const knownTypes = leftType !== undefined && rightType !== undefined;

  if (knownTypes) {
    const matrixOperation = formatGlsl100MatrixOperation(
      context,
      info,
      leftType,
      rightType,
    );

    if (matrixOperation !== undefined) {
      return matrixOperation;
    }

    if (operator === "%") {
      return formatGlsl100Modulo(context, info, leftType, rightType);
    }

    if (!CONVERTED_OPERATORS.has(operator)) {
      return undefined;
    }

    const leftCategory = getNumericCategory(leftType);
    const rightCategory = getNumericCategory(rightType);

    if (leftCategory === "int" && rightCategory === "float") {
      return `(${toFloatExpression(leftType, left)} ${operator} ${right})`;
    }

    if (leftCategory === "float" && rightCategory === "int") {
      return `(${left} ${operator} ${toFloatExpression(rightType, right)})`;
    }

    return undefined;
  }

  const hasNonSquareMatrix =
    (leftType !== undefined && isNonSquareMatrixDatatype(leftType)) ||
    (rightType !== undefined && isNonSquareMatrixDatatype(rightType));

  if (hasNonSquareMatrix) {
    throw new Error(
      `GLSL ES 1.00 emulation: cannot lower "${operator}" on a non-square matrix because the other operand type could not be determined.`,
    );
  }

  if (operator === "%") {
    throw new Error(
      'GLSL ES 1.00 emulation: cannot lower "%" because the operand types could not be determined.',
    );
  }

  return undefined;
}
