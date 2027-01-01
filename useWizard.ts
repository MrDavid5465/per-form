import { useState } from 'react';
import type { Field, IValidationErrors, WizardDefinition } from './types';

type Fields = Record<string, Pick<Field, 'page'>>;

/** Whether a form is declared as a wizard rather than as plain fields. */
export const isWizard = (form: any): form is WizardDefinition<any> => Array.isArray(form?.pages) && !!form?.fields;

/** The part of a schema one page shows. A field that names no page is on all of them. */
export function fieldsOnPage<S extends Fields>(fields: S, page: string): S {
  return Object.fromEntries(
    Object.entries(fields).filter(([, field]) => field.page === undefined || [field.page].flat().includes(page)),
  ) as S;
}

interface UseWizardOptions {
  wizard: WizardDefinition<any>;
  errors: IValidationErrors;
  /** The name of the page to show. Set both to keep it yourself, e.g. to let something else turn the page too. */
  page?: string;
  onPageChange?: (page: string) => void;
}

/** Which page of a wizard is showing, and where Back and Next lead. The form's
 *  values stay in its one useForm, so turning a page loses nothing. */
export default function useWizard({ wizard, errors, page: controlled, onPageChange }: UseWizardOptions) {
  const { pages } = wizard;
  const fields = wizard.fields as Fields;
  for (const [field, { page }] of Object.entries(fields)) {
    // Such a field would never show, yet could keep the form from being valid.
    const unknown = [page ?? []].flat().find(name => !pages.some(p => p.name === name));
    if (unknown !== undefined) throw new Error(`Wizard field "${field}" is on page "${unknown}", which is not one of its pages.`);
  }
  const [own, setOwn] = useState(pages[0].name);
  const [visited, setVisited] = useState<string[]>([]);
  const index = Math.max(pages.findIndex(p => p.name === (controlled ?? own)), 0);
  const page = pages[index];
  const isLast = index === pages.length - 1;
  const isValid = (name: string) => Object.keys(fieldsOnPage(fields, name)).every(field => !errors[field]?.length);
  const goTo = (next: string) => {
    setVisited(v => (v.includes(page.name) ? v : [...v, page.name]));
    setOwn(next);
    onPageChange?.(next);
  };
  return {
    pages,
    page,
    index,
    isFirst: index === 0,
    isLast,
    /** Nothing on this page stands in the way of the next one. */
    pageValid: isValid(page.name),
    /** Pages to go back to: left with something missing or wrong, or, on the last page, never opened. */
    incomplete: pages.filter(p => p !== page && (isLast || visited.includes(p.name)) && !isValid(p.name)).map(p => p.name),
    goTo,
    back: () => index > 0 && goTo(pages[index - 1].name),
    next: () => !isLast && goTo(pages[index + 1].name),
  };
}
