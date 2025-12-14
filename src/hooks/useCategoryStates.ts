import { useState, useEffect } from "react";

const STORAGE_KEY = "sidebar_category_states";

interface CategoryStates {
  [key: string]: boolean;
}

export function useCategoryStates(defaultStates: CategoryStates) {
  const [states, setStates] = useState<CategoryStates>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...defaultStates, ...JSON.parse(saved) };
      }
    } catch (error) {
      console.error("Error loading category states:", error);
    }
    return defaultStates;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(states));
    } catch (error) {
      console.error("Error saving category states:", error);
    }
  }, [states]);

  const toggleCategory = (categoryName: string) => {
    setStates((prev) => ({
      ...prev,
      [categoryName]: !prev[categoryName],
    }));
  };

  const isOpen = (categoryName: string) => states[categoryName] ?? false;

  return { isOpen, toggleCategory };
}
