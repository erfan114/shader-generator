import type { ValueDatatype } from "@/builder/nodes/value.node.js";
import type { Datatype } from "@/types.js";

import type {
  BinaryOperationFormatter,
  BinaryOperationInfo,
  DatatypeMapValue,
  ScalarFormatter,
  ScalarKind,
  ValueFormatter,
} from "./common.js";
import type { DependencyCollector } from "./dependency.js";
import type { CompilerKeywords } from "./keyword.js";
import type { CompilerNames } from "./names.js";
import type { Parser } from "./parser.js";

export type CompilerContextHandlers = {
  datatypeParser: (datatype: Datatype) => DatatypeMapValue;
  keywordParser: (keyword: CompilerKeywords) => string;

  /**
   * Optional target-specific override for formatting scalar literals.
   */
  scalarFormatter?: ScalarFormatter;

  /**
   * Optional target-specific override for formatting composite values
   * (vectors and matrices).
   */
  valueFormatter?: ValueFormatter;

  /**
   * Optional target-specific override for formatting binary operations.
   */
  binaryOperationFormatter?: BinaryOperationFormatter;
};

export type CompilerContextOptions = {
  parser: Parser;
};

export type CompilerContext = CompilerContextOptions & {
  names: CompilerNames;
  dependencies: DependencyCollector;
  parseDatatype: (datatype: Datatype) => DatatypeMapValue["value"];
  parseKeyword: (keyword: CompilerKeywords) => string;
  formatScalar: (kind: ScalarKind, value: unknown) => string;
  formatValue: ((type: ValueDatatype, value: unknown) => string | undefined) | undefined;
  formatBinaryOperation:
    | ((info: BinaryOperationInfo) => string | undefined)
    | undefined;
};
