import type { ValueDatatype } from "@/builder/nodes/value.node.js";
import { DATATYPE, type Datatype } from "@/types.js";

import type { CompilerContext } from "./context.js";
import type { Dependent } from "./dependency.js";

export type DatatypeMapValue = Dependent<{
  value: string;
}>;

export type DatatypeMap = Record<Datatype, DatatypeMapValue>;

export type ScalarKind = "float" | "int" | "uint" | "bool";

export function isScalarDatatype(type: ValueDatatype): boolean {
  return (
    type === DATATYPE.FLOAT ||
    type === DATATYPE.INT ||
    type === DATATYPE.UINT ||
    type === DATATYPE.BOOL
  );
}

export function getScalarKind(type: ValueDatatype): ScalarKind {
  switch (type) {
    case DATATYPE.BOOL:
    case DATATYPE.BOOL_VEC2:
    case DATATYPE.BOOL_VEC3:
    case DATATYPE.BOOL_VEC4:
      return "bool";

    case DATATYPE.INT:
    case DATATYPE.INT_VEC2:
    case DATATYPE.INT_VEC3:
    case DATATYPE.INT_VEC4:
      return "int";

    case DATATYPE.UINT:
    case DATATYPE.UINT_VEC2:
    case DATATYPE.UINT_VEC3:
    case DATATYPE.UINT_VEC4:
      return "uint";

    default:
      return "float";
  }
}

export function flattenValue(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => flattenValue(entry));
  }

  return [value];
}

export function formatDefaultScalar(
  kind: ScalarKind,
  value: unknown,
): string {
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  if (typeof value === "number") {
    if (kind === "float") {
      return Number.isInteger(value) ? value.toFixed(1) : String(value);
    }

    if (kind === "uint") {
      return `${value}u`;
    }

    return String(value);
  }

  return String(value);
}

/**
 * Description of a binary operation passed to target-specific operation
 * formatters. Operand types are provided when they can be inferred from the
 * operand nodes.
 */
export type BinaryOperationInfo = {
  operator: string;
  left: string;
  right: string;
  leftType: ValueDatatype | undefined;
  rightType: ValueDatatype | undefined;
};

export type ScalarFormatter = (
  kind: ScalarKind,
  value: unknown,
) => string | undefined;

export type ValueFormatter = (
  context: CompilerContext,
  type: ValueDatatype,
  value: unknown,
) => string | undefined;

export type BinaryOperationFormatter = (
  context: CompilerContext,
  info: BinaryOperationInfo,
) => string | undefined;
