import type { SourceEmitterRequest } from "./emitter.js";

// * DEPENDENCY
export type Dependency = {
  requests: SourceEmitterRequest[];
};

export function createDependency(
  ...requests: SourceEmitterRequest[]
): Dependency {
  return {
    requests,
  };
}

// * UTILITY
export type Dependent<T> = T & {
  depends?: readonly Dependency[];
};

/**
 * Collects dependencies while a shader is being compiled.
 *
 * Dependencies are identified by object identity, so a dependency shared
 * between several parser results or datatype mappings is only emitted once.
 */
export class DependencyCollector {
  private readonly dependencies = new Set<Dependency>();

  public add(depends?: readonly Dependency[]): void {
    for (const dependency of depends ?? []) {
      this.dependencies.add(dependency);
    }
  }

  public clear(): void {
    this.dependencies.clear();
  }

  public collect(): Dependency[] {
    return [...this.dependencies];
  }
}
