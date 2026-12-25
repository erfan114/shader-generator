import type { Datatype } from "@/types.js";
import { type BuilderNode, builderNode } from "../node.js";

export const ASSIGNMENT_KIND = "assignment";

/**
 * Options used to construct an assignment statement.
 */
export type AssignmentNodeOptions = {
  /**
   * The left-hand side of the assignment (variable or expression).
   */
  left: BuilderNode;

  /**
   * The right-hand side of the assignment (value or expression).
   */
  right: BuilderNode;
};

/**
 * A typed builder node representing an assignment statement.
 */
export type AssignmentNode = BuilderNode<
  typeof ASSIGNMENT_KIND,
  AssignmentNodeOptions
>;

/**
 * Creates a new assignment node.
 *
 * @param options - The options for the assignment node.
 * @returns A new assignment node.
 */
export function assignment(options: AssignmentNodeOptions): AssignmentNode {
  return builderNode<typeof ASSIGNMENT_KIND, AssignmentNodeOptions, unknown>({
    kind: ASSIGNMENT_KIND,
    data: options,
  });
}