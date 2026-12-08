import { FormSectionConfig } from '../components/form';
import { IField } from '../models/form';

export function orderFields(fields: IField[], sectionOrder: string[][]): IField[] {
  const byName = Object.fromEntries(fields.map((field) => [field.name, field]));
  const orderedNames = sectionOrder.flat();
  const ordered = orderedNames
    .map((name) => byName[name])
    .filter(Boolean) as IField[];
  const customFields = fields.filter((field) =>
    field.name.startsWith('customField_')
  );
  const covered = new Set([
    ...orderedNames,
    ...customFields.map((field) => field.name)
  ]);
  const remaining = fields.filter((field) => !covered.has(field.name));
  return [...ordered, ...customFields, ...remaining];
}

export function buildFormSections(
  sectionDefs: Array<{
    title: string;
    subtitle?: string;
    icon?: FormSectionConfig['icon'];
    fieldNames: string[];
    collapsible?: boolean;
    defaultCollapsed?: boolean;
  }>,
  availableNames: Set<string>
): FormSectionConfig[] {
  return sectionDefs
    .map((section) => ({
      ...section,
      fieldNames: section.fieldNames.filter((name) => availableNames.has(name))
    }))
    .filter((section) => section.fieldNames.length > 0);
}
