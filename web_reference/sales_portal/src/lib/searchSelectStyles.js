/**
 * Theme-aware styles for react-select — uses ChargeX surface tokens.
 */

/** Match `.input` (px-4 py-3 text-sm rounded-xl) so form dropdowns align with text fields. */
const FORM_CONTROL_MIN_HEIGHT = '44px';
const FORM_CONTROL_RADIUS = '0.75rem';

export const SEARCH_SELECT_STYLES = {
    control: (base, state) => ({
        ...base,
        minHeight:           FORM_CONTROL_MIN_HEIGHT,
        height:              FORM_CONTROL_MIN_HEIGHT,
        flexWrap:            'nowrap',
        backgroundColor:     'rgb(var(--surface-750) / 0.9)',
        borderColor:         state.isFocused ? 'rgba(220, 38, 38, 0.55)' : 'rgb(var(--border-default) / 0.7)',
        boxShadow:           state.isFocused
            ? '0 0 0 3px rgba(220, 38, 38, 0.15)'
            : 'inset 0 2px 4px 0 rgb(15 23 42 / 0.04)',
        borderRadius:        FORM_CONTROL_RADIUS,
        cursor:              'pointer',
        color:               'rgb(var(--content))',
        fontSize:            '0.875rem',
        '&:hover':           { borderColor: state.isFocused ? 'rgba(220, 38, 38, 0.55)' : 'rgb(var(--border-strong) / 0.6)' },
    }),
    valueContainer: (base) => ({
        ...base,
        padding: '2px 16px',
        minHeight: FORM_CONTROL_MIN_HEIGHT,
        height: FORM_CONTROL_MIN_HEIGHT,
        flexWrap: 'nowrap',
        overflow: 'hidden',
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: FORM_CONTROL_MIN_HEIGHT,
    }),
    menu: (base) => ({
        ...base,
        backgroundColor: 'rgb(var(--surface-800))',
        border:          '1px solid rgba(220, 38, 38, 0.55)',
        borderRadius:    FORM_CONTROL_RADIUS,
        marginTop:       4,
        zIndex:          50,
        overflow:        'hidden',
        boxShadow:       'var(--shadow-card)',
    }),
    menuList: (base) => ({
        ...base,
        padding:    '4px',
        maxHeight:  '240px',
    }),
    option: (base, state) => ({
        ...base,
        fontSize:        '0.875rem',
        borderRadius:    '0.5rem',
        cursor:          'pointer',
        backgroundColor: state.isSelected
            ? 'rgba(220, 38, 38, 0.2)'
            : state.isFocused
                ? 'rgb(var(--surface-750) / 0.9)'
                : 'transparent',
        color: state.isSelected ? '#DC2626' : 'rgb(var(--content))',
        '&:active': { backgroundColor: 'rgba(220, 38, 38, 0.15)' },
    }),
    singleValue: (base) => ({
        ...base,
        color: 'rgb(var(--content))',
        fontSize: '0.875rem',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        maxWidth: '100%',
    }),
    input: (base) => ({
        ...base,
        color: 'rgb(var(--content))',
    }),
    placeholder: (base) => ({
        ...base,
        color: 'rgb(var(--content-subtle))',
        fontSize: '0.875rem',
        textTransform: 'capitalize',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        maxWidth: '100%',
    }),
    indicatorSeparator: () => ({ display: 'none' }),
    dropdownIndicator: (base) => ({
        ...base,
        color: 'rgb(var(--content-subtle))',
        padding: '8px 12px',
        '&:hover': { color: 'rgb(var(--content-muted))' },
    }),
    clearIndicator: (base) => ({
        ...base,
        color: 'rgb(var(--content-subtle))',
        padding: '8px',
        '&:hover': { color: 'rgb(var(--content-muted))' },
    }),
    noOptionsMessage: (base) => ({
        ...base,
        color: 'rgb(var(--content-subtle))',
        fontSize: '0.875rem',
    }),
    loadingMessage: (base) => ({
        ...base,
        color: 'rgb(var(--content-subtle))',
        fontSize: '0.875rem',
    }),
};

export const COMPACT_SELECT_STYLES = {
    ...SEARCH_SELECT_STYLES,
    control: (base, state) => ({
        ...SEARCH_SELECT_STYLES.control(base, state),
        minHeight:    '32px',
        height:       '32px',
        fontSize:     '0.75rem',
        borderRadius: '0.5rem',
        boxShadow:    state.isFocused ? '0 0 0 1px rgba(220, 38, 38, 0.25)' : 'none',
    }),
    valueContainer: (base) => ({
        ...base,
        padding:   '0 6px',
        minHeight: '32px',
        height:    '32px',
        flexWrap:  'nowrap',
        overflow:  'hidden',
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: '32px',
    }),
    dropdownIndicator: (base) => ({
        ...SEARCH_SELECT_STYLES.dropdownIndicator(base),
        padding: '4px',
    }),
    clearIndicator: (base) => ({
        ...SEARCH_SELECT_STYLES.clearIndicator(base),
        padding: '4px',
    }),
};
