import { useLiveQuery } from 'dexie-react-hooks';
import { getAllCategoriesWithStats } from '../services/categoryService.js';

const EMPTY_LIST = [];

export function useCategories() {
  const categories = useLiveQuery(() => getAllCategoriesWithStats(), []);

  return {
    categories: categories ?? EMPTY_LIST,
    loading: categories === undefined,
  };
}
