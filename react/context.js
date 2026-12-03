import {createContext, useContext} from 'react';
export const TrackerContext = createContext(null);
export function useTracker() {
  const context = useContext(TrackerContext);
  if (!context) throw new Error('TrackerContext is missing its provider.');
  return context;
}
