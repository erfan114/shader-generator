# Library Architecture

## Overview

The main idea for this library is very simple: `Builder → Compiler → (Runtime | GLSL)`

We use colors to separate each step:

| Index | Name       | Color    |
| ----- | ---------- | -------- |
| `0`   | `Builder`  | `ORANGE` |
| `1`   | `Compiler` | `PURPLE` |
| `2`   | `Runtime`  | `BLUE`   |

```mermaid
%%{init: {"themeCSS": "* { font-family: monospace; }"}}%%

flowchart LR;
  subgraph Overview
    direction LR

    Builder:::orange
    Compiler:::purple
    Runtime:::blue

    Builder-->Compiler
    Compiler-->Runtime
    Compiler-->GLSL
  end

  classDef orange fill:#f43f20,stroke:#b82d18,stroke-width:2px,color:#fff;
  classDef purple fill:#874FFF,stroke:#5427B4,stroke-width:2px,color:#fff;
  classDef blue fill:#3DADFF,stroke:#007AD2,stroke-width:2px,color:#fff;

  style Overview fill:#ffffff,stroke:#afafaf,stroke-width:2px;
```

> **⚠️ Implementation Reality** (see [TODO.md](./TODO.md) for the full checklist):
> The diagram above describes the **target architecture**. The current state:
>
> - ✅ **Builder layer**: ~80% complete — generator wrapping, node system, all core nodes, operations, control flow, type promotion
> - ✅ **Compiler layer**: core implementation complete — parser registry, expression/statement emission, GLSL 1.00 and 3.00 compilers; advanced GLSL features (arrays, structs, qualifiers, built-ins) and snapshot tests remain
> - ❌ **Runtime layer**: Not started

---

## Project Structure (Actual On-Disk Layout)

```text
src/
├── builder/
│   ├── builder.ts           ← Builder class (from_generator, compile)
│   ├── node.ts              ← BuilderNode base, builderNode factory, isBuilderNode
│   ├── name.ts              ← createNameGenerator (hex-prefixed unique names)
│   ├── error.ts             ← Custom errors (InvalidNodeYieldError, InvalidGeneratorMainError)
│   ├── helpers/
│   │   └── node.helper.ts   ← Node utility helpers
│   └── nodes/
│       ├── common.ts        ← IONode base for input/output (shared)
│       ├── uniform.node.ts  ← UniformNode + uniform() factory ✅
│       ├── input.node.ts    ← InputNode + input() factory ✅
│       ├── output.node.ts   ← OutputNode + output() factory ✅
│       ├── main.node.ts     ← MainNode + main() factory ✅
│       ├── function.node.ts ← FunctionNode + fn(), FunctionDefinition fluent API ✅
│       ├── argument.node.ts ← ArgumentNode + argument() factory ✅
│       ├── scope.node.ts    ← ScopeNode + scope() factory ✅
│       ├── value.node.ts    ← ValueNode + value(), VALUE_DATATYPE ✅
│       ├── variable.node.ts ← VariableNode + variable() factory ✅
│       ├── assignment.node.ts ← AssignmentNode + assignment() factory ✅
│       ├── call.node.ts     ← CallNode + call() factory ✅
│       ├── expression-statement.node.ts ← ExpressionStatementNode + expressionStatement() factory ✅
│       ├── control-flow/    ← if_, for_, while_, do_, switch_ ✅
│       ├── jump/            ← break_, continue_, discard_, return_ ✅
│       ├── logical/         ← and, or, not ✅
│       ├── comparison/      ← eq, neq, lt, lte, gt, gte ✅
│       └── operations/
│           ├── common.ts      ← OperationNode base type
│           ├── addition.node.ts    ← add() ✅
│           ├── subtraction.node.ts ← subtract() ✅
│           ├── multiplication.node.ts ← multiply() ✅
│           ├── division.node.ts  ← divide() ✅
│           ├── modulus.node.ts   ← modulo() ✅
│           └── types/
│               ├── additive.type.ts       ← AdditiveDatatype + AdditiveCombination<L,R>
│               └── multiplicative.type.ts ← MultiplicativeDatatype + MultiplicativeCombination<L,R>
├── compiler/
│   ├── compiler.ts          ← createCompiler factory, parser registry, expression/statement codegen
│   ├── parser.ts            ← Parser type for statement nodes
│   ├── context.ts           ← CompilerContext type
│   ├── emitter.ts           ← SourceEmitter
│   ├── names.ts             ← CompilerNames (unique name generation/tracking)
│   ├── keyword.ts           ← KEYWORD type & compiler keyword map
│   ├── common.ts            ← DatatypeMap types
│   ├── dependency.ts        ← Dependency and Dependent types
│   ├── helpers/function.helper.ts ← function header and generator execution helpers
│   ├── GLSL100.compiler.ts  ← GLSL ES 1.00 compiler (attribute/varying, 1.00 datatype map) ✅
│   └── GLSL300.compiler.ts  ← GLSL ES 3.00 compiler (in/out, 3.00 datatype map) ✅
├── structures/
│   ├── vec2.structure.ts    ← vec2, Vec2<T>, isVec2
│   ├── vec3.structure.ts    ← vec3, Vec3<T>, isVec3
│   ├── vec4.structure.ts    ← vec4, Vec4<T>, isVec4
│   ├── matrix2.structure.ts      ← matrix2, Matrix2<T>
│   ├── matrix2x3.structure.ts    ← matrix2x3, Matrix2x3<T>
│   ├── matrix2x4.structure.ts    ← matrix2x4, Matrix2x4<T>
│   ├── matrix3.structure.ts      ← matrix3, Matrix3<T>
│   ├── matrix3x2.structure.ts    ← matrix3x2, Matrix3x2<T>
│   ├── matrix3x4.structure.ts    ← matrix3x4, Matrix3x4<T>
│   ├── matrix4.structure.ts      ← matrix4, Matrix4<T>
│   ├── matrix4x2.structure.ts    ← matrix4x2, Matrix4x2<T>
│   └── matrix4x3.structure.ts    ← matrix4x3, Matrix4x3<T>
├── types.ts                 ← DATATYPE enum + all type groupings & mappings
└── index.ts                 ← Public API exports
```

The `tests/` directory mirrors `src/builder/` and `src/` structure, runs on `vitest`.

---

## Type System

The entire DSL is backed by a numeric datatype registry in `src/types.ts`. Each GLSL type is a constant value, grouped into families, then merged into a single `DATATYPE` object.

```text
DATATYPE (merged registry)
├── SCALAR_DATATYPE        FLOAT(0x00), INT(0x01), UINT(0x02), BOOL(0x03)
├── FLOAT_VEC_DATATYPE     VEC2(0x04), VEC3(0x05), VEC4(0x06)
├── INT_VEC_DATATYPE       INT_VEC2(0x07), INT_VEC3(0x08), INT_VEC4(0x09)
├── UINT_VEC_DATATYPE      UINT_VEC2(0x0a), UINT_VEC3(0x0b), UINT_VEC4(0x0c)
├── BOOL_VEC_DATATYPE      BOOL_VEC2(0x0d), BOOL_VEC3(0x0e), BOOL_VEC4(0x0f)
├── MATRIX_DATATYPE        MATRIX2(0x10), MATRIX3(0x11), MATRIX4(0x12),
│                          MATRIX2x3(0x13), MATRIX2x4(0x14),
│                          MATRIX3x2(0x15), MATRIX3x4(0x16),
│                          MATRIX4x2(0x17), MATRIX4x3(0x18)
└── SAMPLER_DATATYPE       SAMPLER_2D(0x19), INT_SAMPLER_2D(0x1b), UINT_SAMPLER_2D(0x1c),
                           SAMPLER_3D(0x1d), INT_SAMPLER_3D(0x1f), UINT_SAMPLER_3D(0x20),
                           SAMPLER_CUBE(0x21), INT_SAMPLER_CUBE(0x23), UINT_SAMPLER_CUBE(0x24)
```

These values drive two systems:

1. **ValueNode Type Mapping** (`nodes/value.node.ts`): `VALUE_DATATYPE` (all non-sampler types) maps via `DatatypeValueType<T>` to TypeScript runtime shapes:
   - `FLOAT → number`, `INT → number`, `UINT → number`, `BOOL → boolean`
   - `VEC3 → Vec3<number>`, `MATRIX4 → Matrix4<number>` (nested tuples), etc.

2. **Compile-Time Type Promotion** for operations (see [Operation Type Promotion](#operation-type-promotion)).

---

## Builder

### Entry Point & Flow

The `Builder` (`src/builder/builder.ts`) wraps a generator function that yields `BuilderNode` values:

```ts
import { Builder, uniform, DATATYPE } from "shader-generator";

const builder = Builder.from_generator(function* () {
  yield* uniform({ type: DATATYPE.FLOAT });
  // ... more nodes: uniforms, inputs, outputs, operations, etc.
  yield* main(
    (def) => def,
    function* () {
      /* body */
    },
  );
});

const source = builder.compile(GLSL100Compiler); // Compiles the shader to GLSL ES 1.00 source
```

`Builder.from_generator()`:

1. Iterates the generator, collecting yielded nodes
2. Validates each yield is a `BuilderNode` (via `isBuilderNode`)
3. Requires the final return value to be a `MainNode` (via `isMainNode`)
4. Stores the collected nodes as `BuilderNodes` tuple

`Builder.compile(compiler)` delegates to the compiler's `compile(nodes)` method.

### BuilderNode — Core Traversal Mechanism

Every DSL construct is a `BuilderNode` — a plain object with:

- `kind` — string discriminator (`"uniform"`, `"addition"`, `"if"`, etc.)
- `data` — typed payload (type info, operands, child nodes, etc.)
- `[Symbol.iterator]()` — enables `yield*` delegation

```ts
// src/builder/node.ts
export type BuilderNodeOptions<Kind, Data> = { kind: Kind; data: Data };

export type BuilderNode<Kind = string, Data = unknown> = BuilderNodeOptions<
  Kind,
  Data
> & {
  [Symbol.iterator](): Generator<BuilderNode<Kind, Data>, Data, Data>;
};

export function builderNode<Kind, Data>(
  options: BuilderNodeOptions<Kind, Data>,
): BuilderNode<Kind, Data> {
  return {
    ...options,
    *[Symbol.iterator]() {
      return yield this; // yields itself, then returns its own data
    },
  };
}
```

Factory functions (`uniform()`, `add()`, `if_()`, etc.) call `builderNode({ kind, data })` to construct typed nodes.

### Builder Architecture (Conceptual Model)

```mermaid
%%{init: {"themeCSS": "* { font-family: monospace; }"}}%%

flowchart LR
    subgraph Builder
        direction LR

        Construction
        GlobalScope["Global scope"]

        Defines
        Uniforms
        Inputs
        Outputs
        Functions

        LocalScope["Local scope"]
        Variables
        Arguments
        Values

        Addition
        Subtraction
        Multiplication
        Division
        Modulo
        Logical
        Comparison
        ControlFlow

        Construction --> GlobalScope

        GlobalScope -->|Owns| Defines
        GlobalScope -->|Owns| Uniforms
        GlobalScope -->|Owns| Inputs
        GlobalScope -->|Owns| Outputs
        GlobalScope -->|Owns| Functions

        Functions -->|Owns| LocalScope
        LocalScope -->|Owns| Variables
        LocalScope -->|Owns| Arguments

        Variables -->|Owns| Values

        Values -->|Operation| Addition
        Values -->|Operation| Subtraction
        Values -->|Operation| Multiplication
        Values -->|Operation| Division
        Values -->|Operation| Modulo
        Values -->|Operation| Logical
        Values -->|Operation| Comparison
        Values -->|Statement| ControlFlow
    end

    classDef orange fill:#f43f20,stroke:#b82d18,stroke-width:2px,color:#fff;
    class Construction,GlobalScope,Defines,Uniforms,Inputs,Outputs,Functions,LocalScope,Variables,Arguments,Values,Addition,Subtraction,Multiplication,Division,Modulo,Logical,Comparison,ControlFlow orange;
    style Builder fill:#ffe1df,stroke:#f43f20,stroke-width:2px;
```

### Implementation Status (Per Node Type)

| Concept                 | File                               | Status  | Notes                                                        |
| ----------------------- | ---------------------------------- | ------- | ------------------------------------------------------------ |
| `uniform()`             | `uniform.node.ts`                  | ✅ done | `{ type }`, `.as(name)` aliasing                             |
| `input()` / `output()`  | `input.node.ts` / `output.node.ts` | ✅ done | `.as(name)`, `.flat()` flattening                            |
| `main()`                | `main.node.ts`                     | ✅ done | Shader entry point, requires `FunctionDefinition`            |
| `fn()`                  | `function.node.ts`                 | ✅ done | Fluent `FunctionDefinition` with `withArg()`, `withReturn()`, `.as(name)` |
| `argument()`            | `argument.node.ts`                 | ✅ done | Used by `FunctionDefinition.withArg`                         |
| `scope()`               | `scope.node.ts`                    | ✅ done | Tracks `nodes`, `args: Set`, `variables: Set`                |
| `value()`               | `value.node.ts`                    | ✅ done | Literal values for all `VALUE_DATATYPE`                      |
| `variable()`            | `variable.node.ts`                 | ✅ done | `.as(name)`, `.assign(value)`                                |
| `assignment()`          | `assignment.node.ts`               | ✅ done | Assignment statements (`left = right`)                       |
| `expressionStatement()` | `expression-statement.node.ts`     | ✅ done | Wraps any expression as a statement                          |
| `call()`                | `call.node.ts`                     | ✅ done | Function calls with typed arguments or raw function names    |
| Arithmetic ops          | `operations/*.ts`                  | ✅ done | `add`, `subtract`, `multiply`, `divide`, `modulo`            |
| Logical ops             | `logical/*.ts`                     | ✅ done | `and`, `or`, `not`                                           |
| Comparison ops          | `comparison/*.ts`                  | ✅ done | `eq`, `neq`, `lt`, `lte`, `gt`, `gte`                        |
| Control flow            | `control-flow/*.ts`                | ✅ done | `if_`, `for_`, `while_`, `do_`, `switch_`                    |
| Jump statements         | `jump/*.ts`                        | ✅ done | `break_`, `continue_`, `discard_`, `return_`                 |
| `createNameGenerator()` | `name.ts`                          | ✅ done | Hex `g_` prefixed names; tested                              |
| `createCounter()`       | `counter.ts`                       | ✅ done | Clamped counter; tested                                      |

**Not yet implemented**: `define()` (preprocessor defines), struct types, array types, precision/interpolation qualifiers, built-in function wrappers (`texture()`, `dot()`, `normalize()`, etc.).

### Operation Type Promotion

Binary operations encode GLSL's type-promotion rules via **type-level lookup maps**:

- `operations/types/additive.type.ts` — `AdditiveCombination<L, R>` map + `AdditiveDatatype` guard
- `operations/types/multiplicative.type.ts` — `MultiplicativeCombination<L, R>` map + `MultiplicativeDatatype` guard

Example: `AdditiveCombination<FLOAT, VEC3>` resolves to `VEC3` at compile time. Runtime guards `isAdditiveDatatype` / `isMultiplicativeDatatype` (backed by `ADDITIVE_DATATYPE` / `MULTIPLICATIVE_DATATYPE` sets) are available for narrowing.

---

## Compiler

### Compiler Factory

`createCompiler()` (`src/compiler/compiler.ts`) builds a compiler from keyword and datatype handlers, with optional parser overrides. A single `CompilerContext` holds the parser registry, name tracker, dependency collector and handler wrappers:

```ts
export type CompilerFactoryOptions = {
  handlers: CompilerContextHandlers;
  parser?: Partial<Parser>;
};

export function createCompiler(options: CompilerFactoryOptions): Compiler {
  const dependencies = new DependencyCollector();
  const context: CompilerContext = {
    parser: { ...PARSER, ...(options.parser ?? {}) },
    parseKeyword: options.handlers.keywordParser,
    parseDatatype: (datatype) => {
      const parsed = options.handlers.datatypeParser(datatype);
      dependencies.add(parsed.depends);
      return parsed.value;
    },
    names: new CompilerNames(),
    dependencies,
  };

  return {
    compile: (nodes) => {
      const emitter = new SourceEmitter();
      const requests = [];
      dependencies.clear();
      for (const node of nodes) {
        requests.push(...runParser(context, node).request);
      }
      for (const dependency of dependencies.collect()) {
        emitter.process(dependency.requests);
      }
      emitter.process(requests);
      return emitter.toString();
    },
  };
}
```

`compile()` walks the top-level `BuilderNodes`, parses each node into `SourceEmitterRequest`s (`line`, `block`, `append`), feeds them to the indentation-aware `SourceEmitter`, and returns the final GLSL string.

Parser functions and datatype mappings may return `depends` (see `src/compiler/dependency.ts`). Dependencies returned anywhere while parsing — including nested statements inside functions and control flow — are collected by object identity, deduplicated and emitted before the generated code that uses them. The collector is reset for each `compile()` call. The shared `PARSER` implementation in `compiler.ts` handles:

- declarations: `input`, `output`, `uniform`, `function` (including `main`; named via `.as(name)`)
- statements: variable declarations/initializers, `scope`, `assignment`, `expression_statement`, direct `call` statements
- expressions: literals for scalars/vectors/matrices, variable/argument references, arithmetic (`+ - * / %`), logical (`&& || !`), comparisons (`== != < <= > >=`), assignment expressions, function calls
- control flow: `if / else if / else` (fluent `.elseIf_()` / `.else_()`), `for` (with loop-variable injection), `while`, `do ... while`, `switch/case/default`
- jumps: `break`, `continue`, `discard`, `return` (plus value returns from generator finalizers)

### GLSL 1.00 Compiler (`GLSL100Compiler`)

Fully wired to the shared parser with the GLSL 1.00 keyword and datatype maps:

```ts
export const GLSL100Compiler = createCompiler({
  handlers: {
    keywordParser: (keyword) => GLSL100_KEYWORD_MAP[keyword],
    datatypeParser: (datatype) => GLSL100_DATATYPE_MAP[datatype],
    scalarFormatter: formatGlsl100Scalar,
    valueFormatter: formatGlsl100Value,
    binaryOperationFormatter: formatGlsl100BinaryOperation,
  },
});
```

- `input` → `attribute`, `output` → `varying`
- datatype names use the GLSL 1.00 map (`float`, `vec2`, `mat4`, `sampler2D`, …)
- `src/compiler/GLSL100.emulation.ts` provides the GLSL 1.00 lowering helpers:
  - `uint` / `uvec2-4` → `int` / `ivec2-4`, stripping unsigned literal suffixes (unsigned overflow and bit semantics are lost)
  - non-square matrices → generated `sg_MatCxR` structs with `vecR` column fields and dependency-collected helpers for `+ - * /` with scalars and matching matrices plus `==` / `!=`
  - `sampler3D` / integer 2D samplers → `sampler2D`; integer cube samplers → `samplerCube`
  - integer `%` → generated remainder helpers; mixed `int`/`float` expressions gain explicit conversions because GLSL 1.00 has no implicit int-to-float promotion
- generated helper/struct dependencies are deduplicated and emitted once before shader code

### GLSL 3.00 Compiler (`GLSL300Compiler`)

Uses the same parser and emitter with the GLSL ES 3.00 maps:

- `input` → `in`, `output` → `out`
- datatype names use the 3.00 map (`uint`, `uvec2`, `mat2x3`, `sampler3D`, `isampler2D`, …)

### What's Missing in Compiler Layer

- `#version` / shader preamble emission
- Precision and interpolation qualifiers (`highp`, `mediump`, `lowp`, `flat`, `smooth`, `centroid`)
- Array types, user-defined `struct` definitions, `const` declarations and uniform blocks / `layout(std140)` (non-square matrix emulation emits internal generated structs)
- Built-in function wrappers (`texture()` / `texture2D()`, `normalize()`, `dot()`, `sin()`, …)
- Runtime operand validation for operations
- GLSL 1.00 lowering for remaining GLSL 3.00-only syntax such as `switch`
- Compiler output/snapshot tests and full builder integration tests

---

## Runtime

The `Runtime` (blue) slot represents a future WebGL binding layer (uniform buffers, vertex arrays, draw calls). **Does not exist in the codebase** — listed only for forward planning.

---

## Vector/Matrix Structures

`src/structures/` provides typed constructors matching GLSL semantics:

| Function                                                         | Signature Highlights                                                                                                            |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `vec2<T>(x, y?)`, `vec2<T>([x, y])`                              | Single value replicated, or two scalars                                                                                         |
| `vec3<T>(x, y?, z?)`, `vec3<T>(x, [y, z])`, `vec3<T>([x, y], z)` | Flexible: scalar, scalar+Vec2, Vec2+scalar, three scalars                                                                       |
| `vec4<T>(...)`                                                   | 8 overloads: scalar, scalar+Vec3, Vec3+scalar, 2×Vec2, scalar+scalar+Vec2, scalar+Vec2+scalar, Vec2+scalar+scalar, four scalars |
| `matrix2`...`matrix4x3`                                          | Column-major from row vectors (matching GLSL constructor semantics)                                                             |

All include type guards (`isVec2`, `isVec3`, `isVec4`).

---

## Testing

Project uses `vitest` (`npm test`). Tests under `tests/`:

| File                                   | Covers                                    | Status                          |
| -------------------------------------- | ----------------------------------------- | ------------------------------- |
| `tests/counter.test.ts`                | `createCounter()`                         | ✅ passing (clamping, skipping) |
| `tests/builder/name.test.ts`           | `createNameGenerator()`                   | ✅ uniqueness + skip offsets    |
| `tests/builder/node.test.ts`           | `builderNode` `Symbol.iterator`           | ✅ minimal                      |
| `tests/builder/uniform.test.ts`        | `uniform().as()`                          | ✅                              |
| `tests/builder/input.test.ts`          | `input().as()`, `.flat()`                 | ✅                              |
| `tests/builder/output.test.ts`         | `output().as()`, `.flat()`                | ✅                              |
| `tests/builder/function.test.ts`       | `FunctionDefinition` fluent API           | ✅                              |
| `tests/builder/variable.test.ts`       | `variable().as()`, `.assign()`            | ✅                              |
| `tests/builder/addition.test.ts`       | `add()` operation                         | ✅                              |
| `tests/builder/scope.test.ts`          | `scope()` node                            | ✅                              |
| `tests/builder/main.test.ts`           | `main()` node                             | ✅                              |
| `tests/builder/control-flow/*.test.ts` | `if_`, `for_`, `while_`, `do_`, `switch_` | ✅ (4-5 tests each)             |
| `tests/structures/*.test.ts`           | `matrix2`...`matrix4x3` factories         | ✅                              |
| `tests/compiler/glsl100-emulation.test.ts` | GLSL 1.00 datatype lowering and generated helpers | ✅                         |

**Gaps**: No compiler output/snapshot tests, no builder integration tests (full shader → GLSL), no type-promotion unit tests.

---

## Configuration

| Tool           | Config             | Purpose                                                                                                                     |
| -------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| **tsup**       | `tsup.config.ts`   | ESM + CJS bundles with declarations from `src/index.ts`                                                                     |
| **TypeScript** | `tsconfig.json`    | `strict`, `verbatimModuleSyntax`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `module: nodenext`, `types: []` |
| **Prettier**   | `.prettierrc`      | + `@trivago/prettier-plugin-sort-imports`, `prettier-plugin-sort-re-exports`                                                |
| **Vitest**     | `vitest.config.ts` | Test runner                                                                                                                 |

---

## Key Design Principles

1. **Describe once, compile for target** — Builder describes _what_ the shader needs; Compiler decides _how_ to express it in target GLSL version.

2. **Nodes as values** — Every construct is a `BuilderNode` (plain object + `Symbol.iterator`), enabling composition via `yield*`.

3. **Type-level GLSL semantics** — Type promotion maps (`AdditiveCombination`, `MultiplicativeCombination`) encode GLSL rules in TypeScript types.

4. **Generator-based IR collection** — Builder uses generator iteration (not AST transformation) to collect the intermediate representation.

5. **Separation of concerns** — Builder knows nothing about GLSL syntax; Compiler knows nothing about API ergonomics.
