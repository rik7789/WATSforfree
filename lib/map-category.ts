export type MapCategory='food'|'merch'|'supplies'|'events';
export const MAP_CATEGORIES={
  food:{label:'Food & drink',path:'M4 3v6a3 3 0 0 0 6 0V3M7 3v18M20 21V3c-4 2-4 8 0 9'},
  merch:{label:'Merch',path:'m16 3 6 4-3 5-3-2v11H8V10l-3 2-3-5 6-4a4 4 0 0 0 8 0Z'},
  supplies:{label:'Supplies',path:'M4 3h14a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V3Zm0 14h16M8 3v10M11 7h5M11 10h5'},
  events:{label:'Free events',path:'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z'},
} as const;
export function mapCategory(category:string):MapCategory {
  return /food|drink/i.test(category)?'food':/merch/i.test(category)?'merch':/suppl/i.test(category)?'supplies':'events';
}
// Only static icon paths enter HTML; event names and locations use textContent.
export function categoryIcon(category:MapCategory) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${MAP_CATEGORIES[category].path}"/></svg>`;
}
