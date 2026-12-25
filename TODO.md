# Builder Implementation Checklist

Legend:

- ✅ = Fully implemented
- 🚧 = Placeholder (exists but throws `NotImplementedError`)
- ❌ = Not started (no code yet)

---

## Core Builder (`src/builder/builder.ts`)

- ✅ `BuilderGenerator` type — `() => Generator<BuilderNode>`
- ✅ `Builder.from_generator(generator)` static method
- ✅ `Builder` private constructor (takes `BuilderGenerator`)
- ✅ `compile(compiler: Compiler): string` — delegates to compiler; full IR traversal wired through compiler parser/emitter

## Node Base (`src/builder/node.ts`)

- ✅ `BuilderNodeOptions<Kind, Data>` type
- ✅ `BuilderNode<Kind, Data>` type (with `Symbol.iterator`)
- ✅ `builderNode<Kind, Data>()` factory function
- ✅ `[Symbol.iterator]()` on nodes for generator traversal

## Uniform Node (`src/builder/nodes/uniform.node.ts`)

- ✅ `UniformNodeOptions<Type>` type
- ✅ `UniformNodeData<Type>` type (options + states)
- ✅ `UniformNodeStates` type (name)
- ✅ `UniformNodeMethods<Type>` type (`.as(alias)`)
- ✅ `UniformNode<Type>` type
- ✅ `uniform()` factory function
- ✅ `.as(alias)` method on uniform node

## Input / Output Nodes (`src/builder/nodes/input.node.ts`, `output.node.ts`)

- ✅ `IONodeOptions<Type>` type (in `common.ts`)
- ✅ `IONodeStates` type (name, flatten)
- ✅ `IONodeData<Type>` type
- ✅ `IONodeMethods<Kind, Type>` type (`.as()`, `.flat()`)
- ✅ `IONode<Kind, Type>` type
- ✅ `io()` higher-order factory (in `common.ts`)
- ✅ `InputNode<Type>` / `OutputNode<Type>` types
- ✅ `input()` / `output()` factory functions
- ✅ `.as(alias)` method on input/output nodes
- ✅ `.flat()` method on input/output nodes

## Function Node (`src/builder/nodes/function.node.ts`)

- ✅ `FunctionDefinitionGenerator<Args, Return>` type
- ✅ `FunctionBody<Args, Returns>` type
- ✅ `FunctionNodeOptions<Args, Returns>` type (args, returns, body)
- ✅ `FunctionNodeStates` type (name)
- ✅ `FunctionNode<Args, Returns>` type
- ✅ `fn()` factory function (takes `definitionGenerator` + `body`)
- ✅ `FunctionDefinition` type with fluent builder
- ✅ `generateFunctionDefinition()` factory function (was `createFunctionDefinition`)
- ✅ `FunctionDefinition.withArg()` — adds typed argument
- ✅ `FunctionDefinition.withReturn()` — sets return type

## Function Definition API (key feature)

```ts
// Define args at creation time with full type safety
const fn = generateFunctionDefinition()
  .withArg({ name: "time", type: DATATYPE.FLOAT })
  .withArg({ name: "color", type: DATATYPE.VEC3 })
  .withReturn(DATATYPE.VEC4);

// fn.args is typed: [ArgumentNodeOptions<'time', FLOAT>, ArgumentNodeOptions<'color', VEC3>]
// fn.returns is typed: VEC4
```

## Argument Node (`src/builder/nodes/argument.node.ts`)

- ✅ `ArgumentNodeOptions<Name, Type>` type
- ✅ `ArgumentNode<Name, Type>` type
- ✅ `argument()` factory function (was `createArgumentNode`)

## Scope API (`src/builder/nodes/scope.node.ts`)

- ✅ `ScopeBody<Returns>` type (generator function)
- ✅ `ScopeNodeOptions<Returns>` type
- ✅ `ScopeNode<Returns>` type
- ✅ `scope()` factory function (replaces `createScopeNode`; takes a `body` generator)

## Value API (`src/builder/nodes/value.node.ts`)

- ✅ `VALUE_DATATYPE` constant (all non-sampler data types)
- ✅ `ValueDataType` type
- ✅ `DatatypeValueType<T>` mapping
- ✅ `ValueNode<Type>` type
- ✅ `value()` factory function

## Variable API (`src/builder/nodes/variable.node.ts`)

- ✅ `VariableNode<Type>` type
- ✅ `variable()` factory function
- ✅ `.as(alias)` method on variable node
- ✅ `.assign(value)` method on variable node

## Operation APIs (`src/builder/nodes/operations/`)

- ✅ `add(left, right)` — creates `AdditionNode` via `builderNode()`
- ✅ `subtract(left, right)` — creates `SubtractionNode` via `builderNode()`
- ✅ `multiply(left, right)` — creates `MultiplicationNode` via `builderNode()`
- ✅ `divide(left, right)` — creates `DivisionNode` via `builderNode()`
- ✅ `modulo(left, right)` — creates `ModulusNode` via `builderNode()`
- ✅ All use `builderNode()` factory
- ✅ Type-level combination maps (`AdditiveCombination`, `MultiplicativeCombination`)
- ✅ `AdditiveDatatype` / `MultiplicativeDatatype` types + runtime guards (`isAdditiveDatatype`, `isMultiplicativeDatatype`)
- ✅ `OperationNode` base type
- ❌ Runtime type-check operands inside operation functions against `AdditiveDatatype` / `MultiplicativeDatatype`

## Compiler (`src/compiler/`)

- ✅ `createCompiler()` factory (context + parser registry + emitter)
- ✅ `Compiler` type with `compile(nodes): string`
- ✅ GLSL 1.00 compiler (`GLSL100Compiler`) — full core codegen with `attribute`/`varying` keywords
- ✅ GLSL 3.00 compiler (`GLSL300Compiler`) — full core codegen with `in`/`out` keywords
- ✅ Parser functions — declarations, variables, expressions, assignments, expression statements, function calls, control flow, jumps, scopes, functions
- ✅ Dependency collection — parser and datatype dependencies are collected per compile, deduplicated and emitted before generated code
- ✅ GLSL type name mapping for all `DATATYPE` values in both 1.00 and 3.00 compilers
- ✅ Emit source code for: function bodies, variable declarations with assignments, operations, expression statements, assignments, function calls, control flow (if/else-if/else, for/while/do/switch), jump statements, return statements

## Additional GLSL Features

- ❌ `#version` directive / shader preamble emission
- ✅ GLSL 1.00 behavioral emulation for GLSL 3.00-only datatypes
  - `uint` / `uvec2-4` lowered to `int` / `ivec2-4` with unsigned literal suffixes stripped (unsigned overflow/bit semantics are not preserved)
  - non-square matrices emitted as generated `sg_MatCxR` structs with constructor/dependency helpers for `+ - * /` with scalars and matching matrices, plus `==` / `!=`
  - unsupported samplers lowered to the closest GLSL 1.00 sampler (`sampler2D` / `samplerCube`)
  - integer `%` lowered to a generated helper function; floating-point `%` remains rejected
- ❌ GLSL 1.00 lowering for remaining GLSL 3.00-only syntax/features such as `switch`
- ❌ Precision qualifiers (`highp`, `mediump`, `lowp`)
- ❌ Interpolation qualifiers (`flat`, `smooth`, `centroid`)
- ❌ Array types (`float[4]`)
- ❌ User-defined struct definitions (non-square matrix emulation generates internal structs only)
- ❌ `const` declarations
- ❌ Built-in function wrappers
  - ❌ `texture2D()` / `texture()`
  - ❌ `normalize()`, `dot()`, `cross()`, `length()`
  - ❌ `mix()`, `clamp()`, `smoothstep()`
  - ❌ `sin()`, `cos()`, `pow()`, `exp()`, `log()`
  - ❌ `min()`, `max()`, `abs()`, `sign()`
  - ❌ `floor()`, `ceil()`, `fract()`, `mod()`
  - ❌ `reflect()`, `refract()`, `distance()`, `faceforward()`
- ❌ Uniform blocks / `layout(std140)`
- ✅ Assignment statements (`a = b`) — `assignment()` node exported from `index.ts` and supported by the compiler
- ✅ Return statements (jump `return_` and value return from generator finalization)
- ✅ Conditional statements (chainable `if_().elseIf_().else_()` API)
- ✅ Loop statements (`for`, `while`, `do-while`)
- ✅ `break`, `continue`, `discard`

## Statement Nodes (for shader body)

- ✅ Statement node types (variables, scopes, control flow, jumps)
- ✅ Expression statements (`expressionStatement(expression)`)
- ✅ Assignment statements (`assignment({ left, right })` exported from `index.ts`)
- ✅ Return statements
- ✅ Function calls (`call(fn, ...args)` / `call("name", ...args)`) — usable as expressions or statements; function definitions support `.as(name)` and typed argument lists

## Tests (`tests/`)

- ✅ `tests/counter.test.ts` — counter generator
- ✅ `tests/builder/name.test.ts` — unique name generation + skip offsets
- ✅ `tests/builder/node.test.ts` — `Symbol.iterator` on `builderNode`
- ✅ `tests/builder/uniform.test.ts` — `.as()` on uniform
- ✅ `tests/builder/input.test.ts` — `.as()` and `.flat()` on input
- ✅ `tests/builder/output.test.ts` — `.as()` and `.flat()` on output
- ✅ `tests/builder/function.test.ts` — `generateFunctionDefinition()` fluent API
- ✅ `tests/builder/variable.test.ts` — `variable()` factory + `.as()` and `.assign()`
- ✅ `tests/builder/addition.test.ts` — `add()` operation
- ✅ `tests/structures/matrix4.test.ts` — `matrix4()` factory from `vec4` rows and scalars
- ✅ `tests/structures/matrix4x2.test.ts` — `matrix4x2()` factory from `vec2` rows and scalars
- ✅ `tests/structures/matrix4x3.test.ts` — `matrix4x3()` factory from `vec3` rows and scalars
- ✅ `tests/builder/scope.test.ts` — scope node tests
- ✅ `tests/builder/control-flow/if.test.ts` — conditional node with else-if branches and else body
- ✅ `tests/builder/assignment.test.ts` — call, expression statement, assignment nodes and function naming
- ✅ `tests/compiler/statements.test.ts` — compiled GLSL output for assignments, expression statements, and function calls (GLSL 1.00 & 3.00)
- ✅ `tests/compiler/dependencies.test.ts` — parser/datatype dependency emission, deduplication and per-compile reset
- ✅ `tests/compiler/glsl100-emulation.test.ts` — GLSL 1.00 datatype lowering, generated matrix/sampler/modulo dependencies and error paths
- ❌ Add comprehensive compiler output tests (snapshot tests for generated GLSL)
- ❌ Add comprehensive builder integration tests (full shader generation)
