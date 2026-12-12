import type { AlgorithmTemplate } from "../types";
import { binarySearchTemplate } from "./binarySearch";
import { fibonacciTemplate } from "./fibonacci";
import { permutationsTemplate } from "./permutations";
import { subsetsTemplate } from "./subsets";

export const TEMPLATES: AlgorithmTemplate[] = [
  subsetsTemplate,
  fibonacciTemplate,
  binarySearchTemplate,
  permutationsTemplate,
];

export function getTemplate(id: string): AlgorithmTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export {
  subsetsTemplate,
  fibonacciTemplate,
  binarySearchTemplate,
  permutationsTemplate,
};
