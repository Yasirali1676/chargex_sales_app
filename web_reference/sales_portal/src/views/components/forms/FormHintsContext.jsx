import React, { createContext, useContext } from 'react';

const DEFAULT_HINTS = {
  helperAsIcon: false,
  showOptionalLabel: true,
};

const FormHintsContext = createContext(DEFAULT_HINTS);

/**
 * Scope form chrome for a tree of fields (e.g. register wizard):
 * - helperAsIcon: show helperText as a label-row info tooltip instead of below the control
 * - showOptionalLabel: show "(Optional)" next to labels (asterisk still marks required)
 */
export function FormHintsProvider({
  helperAsIcon = false,
  showOptionalLabel = true,
  children,
}) {
  const value = React.useMemo(
    () => ({ helperAsIcon, showOptionalLabel }),
    [helperAsIcon, showOptionalLabel],
  );

  return (
    <FormHintsContext.Provider value={value}>
      {children}
    </FormHintsContext.Provider>
  );
}

export function useFormHints() {
  return useContext(FormHintsContext);
}
