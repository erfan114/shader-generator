import {
  BOOL_VEC_DATATYPE,
  FLOAT_VEC_DATATYPE,
  INT_VEC_DATATYPE,
  MATRIX_DATATYPE,
  SCALAR_DATATYPE,
  UINT_VEC_DATATYPE,
} from "@/types.js";

import type { ObjectValues } from "@/helpers/object.helper.js";
import type { ValueNode } from "../value.node.js";
import type { VariableNode } from "../variable.node.js";
import type { BuilderNode } from "@/builder/node.js";

// ComparisonDatatype includes all scalar and vector types that can be compared in GLSL.
// Excludes matrices, which cannot be compared with relational operators (<, >, <=, >=).
// Includes BOOL for eq/neq operators.
export const ComparisonDatatype = {
  ...SCALAR_DATATYPE,
  ...FLOAT_VEC_DATATYPE,
  ...INT_VEC_DATATYPE,
  ...UINT_VEC_DATATYPE,
  ...BOOL_VEC_DATATYPE,
} as const;

export type ComparisonDatatype = ObjectValues<typeof ComparisonDatatype>;

// Matrices participate in equality comparisons (== / !=), even though they
// cannot be used with relational operators (<, <=, >, >=).
export const EqualityDatatype = {
  ...ComparisonDatatype,
  ...MATRIX_DATATYPE,
} as const;

export type EqualityDatatype = ObjectValues<typeof EqualityDatatype>;

export type ComparisonSide<Type extends EqualityDatatype> =
  ValueNode<Type> | VariableNode<Type>;

export const COMPARISON_KIND = "comparison";

export type ComparisonNodeOptions<
  Operator extends string = string,
  Type extends EqualityDatatype = EqualityDatatype,
> = {
  operator: Operator;
  left: ComparisonSide<Type>;
  right: ComparisonSide<Type>;
};

export type ComparisonNode<
  Operator extends string = string,
  Type extends EqualityDatatype = EqualityDatatype,
> = BuilderNode<typeof COMPARISON_KIND, ComparisonNodeOptions<Operator, Type>>;
