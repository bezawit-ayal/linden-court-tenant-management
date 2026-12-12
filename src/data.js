export const categories = ['Food & drink', 'Fitness', 'Retail', 'Workspace', 'Professional services', 'Health'];
export const floors = ['Ground floor', 'Level 1', 'Level 2'];
export const tenants = [
  ['bakery', 'Copper Kettle Bakery', 'Food & drink', 'Ground floor', 'G01', 'A neighbourhood bakery with a small counter for coffee and pastries.'],
  ['fitness', 'Northline Pilates', 'Fitness', 'Level 1', '104', 'A studio for group mat and reformer classes.'],
  ['retail', 'Paper Finch Stationery', 'Retail', 'Ground floor', 'G05', 'A shop for notebooks, cards and desk supplies.'],
  ['workspace', 'Mosaic Workspace', 'Workspace', 'Level 2', '202', 'Flexible desks and meeting rooms for small teams.'],
  ['services', 'Fieldstone Accounting', 'Professional services', 'Level 2', '206', 'Bookkeeping and payroll services for independent businesses.'],
  ['health', 'Willow Physiotherapy', 'Health', 'Level 1', '110', 'A physiotherapy practice with appointment-based consultations.'],
].map(([id, name, category, floor, unit, description]) => ({id, name, category, floor, unit, description}));

export function filterTenants(tenants, query, category, floor) {
  const search = query.trim().toLowerCase();
  return tenants.filter(tenant =>
    (!category || tenant.category === category) &&
    (!floor || tenant.floor === floor) &&
    [tenant.name, tenant.category, tenant.floor, tenant.unit, tenant.description]
      .some(value => value.toLowerCase().includes(search))
  );
}


