export const months = {
    'jan': 0, 'feb': 1, 'mar': 2, 'apr': 3, 'may': 4, 'jun': 5,
    'jul': 6, 'aug': 7, 'sep': 8, 'oct': 9, 'nov': 10, 'dec': 11
};

export const parseSheetDate = (dateStr) => {
    if (!dateStr) return null;

    const str = dateStr.trim();

    // Handle YYYY-MM-DD (ISO)
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        return new Date(str + 'T00:00:00'); // T00:00:00 to avoid timezone issues with pure YYYY-MM-DD
    }

    // Handle DD-MMM-YYYY (e.g., 04-Jan-2026)
    // Regex for DD-MMM-YYYY (case insensitive)
    const dmMmyMatch = str.match(/^(\d{1,2})-(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-(\d{4})$/i);
    if (dmMmyMatch) {
        const d = parseInt(dmMmyMatch[1], 10);
        const mStr = dmMmyMatch[2].toLowerCase();
        const y = parseInt(dmMmyMatch[3], 10);
        return new Date(y, months[mStr], d);
    }

    // Handle M/D/YYYY or D/M/YYYY (Google sheets sometimes exports this)
    // Assume D/M/YYYY for IN locale if ambiguous, but let's try standard parsing
    const date = new Date(str);
    if (!isNaN(date.getTime())) {
        return date;
    }

    return null;
};

// Returns YYYY-MM-DD string (for internal app state, HTML date inputs)
export const toISODate = (dateObj) => {
    if (!dateObj || isNaN(dateObj.getTime())) return '';
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

// Returns DD-MMM-YYYY string (for UI display)
export const toDisplayDate = (dateInput) => {
    // If input is string, parse it first
    let dateObj = dateInput;
    if (typeof dateInput === 'string') {
        // Try parsing assuming it's our internal ISO format or clean Sheet ISO
        // If it looks like YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
            dateObj = new Date(dateInput + 'T00:00:00');
        } else {
            // Try the parser
            dateObj = parseSheetDate(dateInput);
        }
    }

    if (!dateObj || isNaN(dateObj.getTime())) return 'Invalid-Date';

    const d = String(dateObj.getDate()).padStart(2, '0');
    const mStr = dateObj.toLocaleString('en-US', { month: 'short' });
    const y = dateObj.getFullYear();
    return `${d}-${mStr}-${y}`;
};
