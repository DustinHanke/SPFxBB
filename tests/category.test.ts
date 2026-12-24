import { expect, it } from "vitest";
import { categoryPath, categoryTree } from "../src/webparts/board/CategoryTree";
const forum = (id: number, category: string) => ({id,category,title:"Forum "+id,description:""});
it("preserves existing categories and splits explicit paths only",()=>{
  expect(categoryPath("IT/Support")).toEqual(["IT/Support"]);
  expect(categoryPath("IT / Microsoft 365 / Teams")).toEqual(["IT","Microsoft 365","Teams"]);
  expect(categoryPath("A / B / C / D / E")).toEqual(["A / B / C / D / E"]);
});
it("groups nested folders while preserving roots and distinct same-name branches",()=>{
  const tree = categoryTree([forum(1,"IT"),forum(2,"IT / Support"),forum(3,"HR / Support"),forum(4,"IT / Support / Devices"),forum(5,"IT / Support")]);
  expect(tree.map(x=>x.label)).toEqual(["IT","HR"]);
  expect(tree[0].forums.map(x=>x.id)).toEqual([1]);
  expect(tree[0].children[0].forums.map(x=>x.id)).toEqual([2,5]);
  expect(tree[0].children[0].children[0].forums[0].id).toBe(4);
  expect(tree[1].children[0].forums[0].id).toBe(3);
});
it("filtered folders contain only matched forums, not hidden siblings",()=>{
  expect(categoryTree([forum(2,"IT / Support")])[0].children[0].forums).toEqual([forum(2,"IT / Support")]);
});
