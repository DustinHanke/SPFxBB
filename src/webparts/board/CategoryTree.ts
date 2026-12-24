import type { Forum } from "./model";

export interface CategoryNode {
  label: string;
  path: string;
  forums: Forum[];
  children: CategoryNode[];
}

// Existing labels are preserved unless the owner explicitly uses " / ".
// Four levels keep navigation usable in narrow SharePoint sections.
export function categoryPath(category: string): string[] {
  const segments = category.split(" / ").map(part => part.trim());
  return segments.length <= 4 && segments.every(Boolean) ? segments : [category];
}
export function categoryTree(forums: Forum[]): CategoryNode[] {
  const roots: CategoryNode[] = [];
  for (const forum of forums) {
    let siblings = roots, node: CategoryNode | undefined;
    const path: string[] = [];
    for (const segment of categoryPath(forum.category)) {
      path.push(segment);
      node = siblings.find(current => current.label === segment);
      if (!node) {
        node = { label: segment, path: path.join(" / "), forums: [], children: [] };
        siblings.push(node);
      }
      siblings = node.children;
    }
    node?.forums.push(forum);
  }
  return roots;
}
