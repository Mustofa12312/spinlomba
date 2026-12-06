import { useLiveQuery } from 'dexie-react-hooks';
import { getAllCategoriesWithStats } from '../services/categoryService.js';

export function useCategories() {
  const categories = useLiveQuery(() => getAllCategoriesWithStats(), []);

  return {
    categories: categories || [],
    loading: categories === undefined,
  };
}
